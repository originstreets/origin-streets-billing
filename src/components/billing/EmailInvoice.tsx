import React, { useState } from 'react';
import { Mail } from 'lucide-react';
import { Button } from '../ui/Button';
import { store } from '../../services/store';
import { emailBill } from '../../api/emailInvoice';
import { CommerceSettings, Order } from '../../types';
import { useT } from '../../i18n';

// Email box + "Email invoice": the bill's GST invoice PDF to the customer.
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
    </form>
  );
};
