import React, { useState } from 'react';
import { Mail, MessageCircle } from 'lucide-react';
import { Button } from '../ui/Button';
import { store } from '../../services/store';
import { emailBill } from '../../api/emailInvoice';
import { CommerceSettings, Order } from '../../types';
import { billPageUrl } from '../../utils/billQr';
import { formatINR } from '../../utils/formatters';
import { useT } from '../../i18n';

// WhatsApp chat with the customer's number and the message typed in; the
// cashier only presses send. A web page can't attach a file to a WhatsApp
// chat, so the message links to this bill's A4 invoice page instead.
// No phone on the bill: WhatsApp asks whom to send it to.
function whatsAppLink(bill: Order): string {
  const digits = (bill.customerPhone || '').replace(/\D/g, '').replace(/^0+/, '');
  const to = digits.length === 10 ? `91${digits}` : digits;
  const hello = bill.customerPhone ? `Hi ${bill.customerName}` : 'Hi';
  const text = `${hello}, thank you for shopping at Origin Streets. Your invoice ${bill.orderNumber} for ${formatINR(bill.grandTotal)}: ${billPageUrl(bill.id, 'a4')}`;
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
}

// Email box + "Email invoice" (the bill's GST invoice PDF to the customer)
// and the green WhatsApp button next to it.
// Filled in when the customer has an email; an address typed here is saved
// on the customer for next time. Not shown for a cancelled bill.
export const EmailInvoice: React.FC<{ bill: Order; settings: CommerceSettings }> = ({ bill, settings }) => {
  const t = useT();
  const [email, setEmail] = useState(bill.customerEmail || '');
  const [sending, setSending] = useState(false);
  if (bill.billStatus === 'VOID') return null;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const to = email.trim();
    setSending(true);
    try {
      await emailBill(bill, settings, to);
      store.addToast(t('Invoice emailed'), to, 'success');
    } catch (err) {
      store.addToast(t('Could not email the invoice'), err instanceof Error ? err.message : t('Please try again.'), 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={(e) => void send(e)} className="flex gap-2 w-full sm:w-auto">
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder={t('Customer email')}
        aria-label={t('Customer email')}
        className="field h-11 flex-1 min-w-0 sm:w-64"
      />
      <Button type="submit" variant="secondary" icon={<Mail size={18} />} disabled={sending}>
        {sending ? t('Sending…') : t('Email invoice')}
      </Button>
      <a
        href={whatsAppLink(bill)}
        target="_blank"
        rel="noopener noreferrer"
        title={t('Share on WhatsApp')}
        aria-label={t('Share on WhatsApp')}
        className="h-11 w-11 shrink-0 flex items-center justify-center bg-[#25D366] hover:bg-[#1DA851] text-white"
      >
        <MessageCircle size={20} />
      </a>
    </form>
  );
};
