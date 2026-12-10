import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '../lib/supabaseClient';
import { CommerceSettings, Order } from '../types';

// The invoice email's text until it is changed in Settings -> Bill details.
// Keep in step with supabase/functions/send-invoice/email.ts, which also adds
// the logo, the bill box (number, date, total) and the shop footer.
export const EMAIL_SUBJECT_DEFAULT = 'Your Origin Streets invoice {bill}';
export const EMAIL_BODY_DEFAULT = 'Hi {name},\n\nThank you for shopping at Origin Streets. Your invoice is attached to this email.';

// Emails a bill's GST invoice PDF to the customer. The PDF is made here; the
// send-invoice function (supabase/functions/send-invoice) checks the sign-in,
// reads the bill itself and sends the mail from the shop's Gmail.
export async function emailBill(bill: Order, settings: CommerceSettings, to: string): Promise<void> {
  // Loaded only when sending, so the billing screens stay light.
  const { invoicePdf } = await import('../utils/invoicePdf');
  const pdf = await invoicePdf(bill, settings);

  const body = new FormData();
  body.append('billId', bill.id);
  body.append('to', to);
  body.append('pdf', pdf, `Invoice-${bill.orderNumber}.pdf`);
  const { error } = await supabase.functions.invoke('send-invoice', { body });
  if (!error) return;

  let message = error.message;
  if (error instanceof FunctionsHttpError) {
    const reply = await error.context.json().catch(() => null);
    if (reply?.error) message = reply.error;
  }
  throw new Error(message);
}
