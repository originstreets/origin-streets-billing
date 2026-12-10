import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '../lib/supabaseClient';
import { CommerceSettings, Order } from '../types';

// Sends a bill's GST invoice PDF to the customer's WhatsApp. The PDF is made
// here; the send-invoice function (supabase/functions/send-invoice) checks
// the sign-in, reads the customer's number from the bill itself and sends it
// through Meta's WhatsApp Cloud API.
export async function sendBillOnWhatsApp(bill: Order, settings: CommerceSettings): Promise<void> {
  // Loaded only when sending, so the billing screens stay light.
  const { invoicePdf } = await import('../utils/invoicePdf');
  const pdf = await invoicePdf(bill, settings);

  const body = new FormData();
  body.append('billId', bill.id);
  body.append('pdf', pdf, `${bill.orderNumber}.pdf`);
  const { error } = await supabase.functions.invoke('send-invoice', { body });
  if (!error) return;

  let message = error.message;
  if (error instanceof FunctionsHttpError) {
    const reply = await error.context.json().catch(() => null);
    if (reply?.error) message = reply.error;
  }
  throw new Error(message);
}
