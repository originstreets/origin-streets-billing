import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { Button } from '../ui/Button';
import { store } from '../../services/store';
import { sendBillOnWhatsApp } from '../../api/whatsapp';
import { CommerceSettings, Order } from '../../types';
import { useT } from '../../i18n';

// "Send on WhatsApp": the bill's GST invoice PDF to the customer's number.
// Not shown for a bill with no customer phone or a cancelled bill.
export const WhatsAppSendButton: React.FC<{ bill: Order; settings: CommerceSettings; fullWidth?: boolean }> = ({
  bill,
  settings,
  fullWidth,
}) => {
  const t = useT();
  const [sending, setSending] = useState(false);
  if (!bill.customerPhone || bill.billStatus === 'VOID') return null;

  const send = async () => {
    setSending(true);
    try {
      await sendBillOnWhatsApp(bill, settings);
      store.addToast(t('Sent on WhatsApp'), bill.customerPhone, 'success');
    } catch (err) {
      store.addToast(t('Could not send on WhatsApp'), err instanceof Error ? err.message : t('Please try again.'), 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <Button variant="secondary" icon={<Send size={18} />} onClick={() => void send()} disabled={sending} fullWidth={fullWidth}>
      {sending ? t('Sending…') : t('Send on WhatsApp')}
    </Button>
  );
};
