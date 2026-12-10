// Emails a bill's GST invoice PDF to the customer, straight from the shop's
// Gmail (smtp.gmail.com, port 465, with a Google App Password; no mail
// service in between). The app makes the PDF (src/api/emailInvoice.ts); this
// function checks the caller is signed in, reads the bill from the database
// itself, sends the mail and saves the address on the customer for next time.
//
// Secrets (npx supabase secrets set NAME=value):
//   GMAIL_USER          billingstreetsoforigin@gmail.com
//   GMAIL_APP_PASSWORD  the 16-letter App Password of that account
//
// Deploy: npx supabase functions deploy send-invoice --no-verify-jwt
// (the sign-in is checked below, which works with the new API keys too).
import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6';
import { Buffer } from 'node:buffer';
import { invoiceEmail } from './email.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply(405, { error: 'POST only.' });

  const gmailUser = Deno.env.get('GMAIL_USER');
  const gmailPass = Deno.env.get('GMAIL_APP_PASSWORD')?.replace(/\s/g, '');
  if (!gmailUser || !gmailPass) return reply(503, { error: 'Email is not set up yet.' });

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
  const to = String(form?.get('to') ?? '').trim();
  const pdf = form?.get('pdf');
  if (typeof billId !== 'string' || !(pdf instanceof File)) return reply(400, { error: 'Bill or PDF missing.' });
  if (!EMAIL_RE.test(to)) return reply(400, { error: 'Check the email address.' });

  const { data: bill, error } = await sb
    .from('pos_bills')
    .select('bill_number, grand_total, status, created_at, pos_customer_id, pos_customers(name, email)')
    .eq('id', billId)
    .maybeSingle();
  if (error) return reply(500, { error: error.message });
  if (!bill) return reply(404, { error: 'Bill not found.' });
  if (bill.status === 'VOID') return reply(400, { error: 'This bill is cancelled.' });
  // deno-lint-ignore no-explicit-any
  const customer = bill.pos_customers as any;

  // Shop details and the email's subject/message (Settings -> Bill details).
  const { data: shop } = await sb.from('settings').select('value').eq('key', 'invoice').maybeSingle();
  const s = shop?.value ?? {};
  const shopName: string = s.company_name || 'Origin Streets';
  const { subject, text, html } = invoiceEmail(s.email_subject, s.email_body, {
    name: customer?.name ?? '',
    bill: bill.bill_number,
    date: new Date(bill.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }),
    total: '₹' + Number(bill.grand_total).toLocaleString('en-IN', { maximumFractionDigits: 2 }),
    shopName,
    address: [s.address_line1, s.address_line2, s.city].filter(Boolean).join(', '),
    phone: s.phone ?? '',
  });

  try {
    const mailer = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: gmailUser, pass: gmailPass } });
    await mailer.sendMail({
      from: `"${shopName}" <${gmailUser}>`,
      to,
      subject,
      text,
      html,
      attachments: [{
        filename: `Invoice-${bill.bill_number}.pdf`,
        content: Buffer.from(await pdf.arrayBuffer()),
        contentType: 'application/pdf',
      }],
    });
  } catch (err) {
    return reply(502, { error: err instanceof Error ? err.message : 'Gmail did not accept the mail.' });
  }

  // Remember the address on the customer, so it is filled in next time.
  if (bill.pos_customer_id && customer?.email !== to) {
    await sb.from('pos_customers').update({ email: to }).eq('id', bill.pos_customer_id);
  }
  return reply(200, { ok: true });
});
