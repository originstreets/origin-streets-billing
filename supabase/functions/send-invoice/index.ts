// Sends a bill's GST invoice PDF to the customer's WhatsApp through Meta's
// WhatsApp Cloud API. The app makes the PDF (src/api/whatsapp.ts); this
// function checks the caller is signed in, reads the bill number, total and
// customer phone from the database itself, uploads the PDF to WhatsApp and
// sends the approved invoice template with it attached. Nothing is stored.
//
// Secrets (npx supabase secrets set NAME=value):
//   WHATSAPP_TOKEN            permanent System User access token
//   WHATSAPP_PHONE_NUMBER_ID  id of the sending number (WhatsApp Manager -> API Setup)
//   WHATSAPP_TEMPLATE         template name, default invoice_pdf
//   WHATSAPP_TEMPLATE_LANG    template language code, default en
//
// Deploy: npx supabase functions deploy send-invoice --no-verify-jwt
// (the sign-in is checked below, which works with the new API keys too).
import { createClient } from 'npm:@supabase/supabase-js@2';

const GRAPH = 'https://graph.facebook.com/v24.0';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

// The number as WhatsApp wants it: country code + number, digits only.
// A 10-digit Indian mobile gets 91 in front.
function waNumber(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (phone.trim().startsWith('+')) return /^\d{8,15}$/.test(digits) ? digits : null;
  const local = digits.replace(/^0+/, '');
  if (/^[6-9]\d{9}$/.test(local)) return '91' + local;
  if (/^91[6-9]\d{9}$/.test(local)) return local;
  return null;
}

async function graph(path: string, token: string, body: FormData | string) {
  const res = await fetch(`${GRAPH}/${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, ...(typeof body === 'string' ? { 'Content-Type': 'application/json' } : {}) },
    body,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error?.error_data?.details || json?.error?.message || `WhatsApp error ${res.status}`);
  return json;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply(405, { error: 'POST only.' });

  const token = Deno.env.get('WHATSAPP_TOKEN');
  const phoneId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');
  if (!token || !phoneId) return reply(503, { error: 'WhatsApp is not set up yet.' });

  // Act as the signed-in caller, so the database's own rules decide which
  // bills they may read.
  const auth = req.headers.get('Authorization') ?? '';
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });
  const { data: who } = await sb.auth.getUser(auth.replace(/^Bearer /, ''));
  if (!who.user) return reply(401, { error: 'Please sign in again.' });

  const form = await req.formData().catch(() => null);
  const billId = form?.get('billId');
  const pdf = form?.get('pdf');
  if (typeof billId !== 'string' || !(pdf instanceof File)) return reply(400, { error: 'Bill or PDF missing.' });

  const { data: bill, error } = await sb
    .from('pos_bills')
    .select('bill_number, grand_total, status, pos_customers(phone)')
    .eq('id', billId)
    .maybeSingle();
  if (error) return reply(500, { error: error.message });
  if (!bill) return reply(404, { error: 'Bill not found.' });
  if (bill.status === 'VOID') return reply(400, { error: 'This bill is cancelled.' });
  // deno-lint-ignore no-explicit-any
  const to = waNumber((bill.pos_customers as any)?.phone ?? '');
  if (!to) return reply(400, { error: "The customer's phone number is missing or not valid." });

  const filename = `${bill.bill_number}.pdf`;
  const amount = Number(bill.grand_total).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  try {
    const upload = new FormData();
    upload.append('messaging_product', 'whatsapp');
    upload.append('type', 'application/pdf');
    upload.append('file', new File([pdf], filename, { type: 'application/pdf' }));
    const media = await graph(`${phoneId}/media`, token, upload);

    const sent = await graph(`${phoneId}/messages`, token, JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'template',
      template: {
        name: Deno.env.get('WHATSAPP_TEMPLATE') ?? 'invoice_pdf',
        language: { code: Deno.env.get('WHATSAPP_TEMPLATE_LANG') ?? 'en' },
        components: [
          { type: 'header', parameters: [{ type: 'document', document: { id: media.id, filename } }] },
          { type: 'body', parameters: [{ type: 'text', text: bill.bill_number }, { type: 'text', text: amount }] },
        ],
      },
    }));
    return reply(200, { ok: true, messageId: sent?.messages?.[0]?.id });
  } catch (err) {
    return reply(502, { error: err instanceof Error ? err.message : 'WhatsApp did not accept the message.' });
  }
});
