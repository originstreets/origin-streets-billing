// The invoice email: the subject and message from Settings -> Bill details,
// with the [bracketed] words filled in, inside Origin's black-and-white
// layout (logo bar, bill box, footer), plus a plain-text copy. Also used by
// the app for the Email preview in Settings (src/pages/settings).
export const EMAIL_FIELDS = ['Customer name', 'Bill number', 'Date', 'Total', 'Shop phone'] as const;
export const SUBJECT_DEFAULT = 'Your Origin Streets invoice [Bill number]';
export const BODY_DEFAULT = 'Hi [Customer name],\n\nThank you for shopping at Origin Streets. Your invoice is attached to this email.';

const LOGO = 'https://ors-billing.vercel.app/brand/origin-wordmark-white.png';
const INSTAGRAM = 'https://www.instagram.com/streetsoforigin/';

export interface InvoiceFacts {
  name: string;
  bill: string;
  date: string;
  total: string;
  shopName: string;
  address: string;
  phone: string;
}

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

export function invoiceEmail(subjectText: string | undefined, bodyText: string | undefined, f: InvoiceFacts) {
  const vars: Record<string, string> = {
    'customer name': f.name || 'there',
    'bill number': f.bill,
    date: f.date,
    total: f.total,
    'shop phone': f.phone,
  };
  const fill = (s: string) =>
    s.replace(/\[(customer name|bill number|date|total|shop phone)\]/gi, (_, k: string) => vars[k.toLowerCase()]);
  const subject = fill(subjectText || SUBJECT_DEFAULT).replace(/\s+/g, ' ').trim();
  const message = fill(bodyText || BODY_DEFAULT).trim();
  const contact = [f.address, f.phone].filter(Boolean).join(' · ');

  const text = [message, '', `Invoice: ${f.bill}`, `Date: ${f.date}`, `Total: ${f.total}`, '', f.shopName, contact, `Instagram: ${INSTAGRAM}`]
    .join('\n');

  const messageHtml = esc(message)
    .replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" style="color:#000000">${u}</a>`)
    .replace(/\n/g, '<br>');
  const row = (label: string, value: string, pad: string, total = false) => `<tr>
<td style="padding:${pad};${total ? 'border-top:1px solid #D9D9D9;' : ''}font-size:14px;color:#595959">${label}</td>
<td align="right" style="padding:${pad};${total ? 'border-top:1px solid #D9D9D9;font-size:24px;font-weight:900' : 'font-size:15px;font-weight:700'};color:#000000">${esc(value)}</td>
</tr>`;

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#F3F3F3">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F3F3"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border:1px solid #D9D9D9;font-family:Arial,Helvetica,sans-serif;color:#000000">
<tr><td align="center" style="background:#000000;padding:26px 24px">
<img src="${LOGO}" width="150" alt="${esc(f.shopName)}" style="display:block;border:0;width:150px;height:auto">
</td></tr>
<tr><td style="padding:30px 28px 10px;font-size:16px;line-height:1.6">${messageHtml}</td></tr>
<tr><td style="padding:14px 28px 6px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F3F3;border-left:4px solid #000000">
${row('Invoice', f.bill, '14px 18px 4px')}
${row('Date', f.date, '4px 18px 14px')}
${row('Total', f.total, '14px 18px 16px', true)}
</table>
</td></tr>
<tr><td style="padding:12px 28px 30px;font-size:13px;color:#595959">Attached: Invoice-${esc(f.bill)}.pdf</td></tr>
<tr><td style="background:#000000;color:#FFFFFF;padding:20px 28px;font-size:13px;line-height:1.7">
<b style="font-size:14px">${esc(f.shopName)}</b><br>
${contact ? `${esc(contact)}<br>` : ''}
<a href="${INSTAGRAM}" style="color:#FFFFFF;font-weight:700">Follow us on Instagram @streetsoforigin</a>
</td></tr>
</table>
</td></tr></table>
</body></html>`;

  return { subject, text, html };
}
