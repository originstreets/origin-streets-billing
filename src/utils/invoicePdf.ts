import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { CommerceSettings, Order } from '../types';
import { receiptDataFor } from './printBill';
import { taxInvoiceHtml } from './receiptPrinter';

// The bill's GST invoice as an A4 PDF: the same page "Print GST invoice (A4)"
// prints, drawn in a hidden frame and saved as a picture, so the PDF always
// matches the printed invoice.
export async function invoicePdf(bill: Order, settings: CommerceSettings): Promise<Blob> {
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;left:-10000px;top:0;width:880px;height:1200px;border:0';
  document.body.appendChild(iframe);
  try {
    const doc = iframe.contentDocument;
    if (!doc) throw new Error('Could not make the PDF.');
    doc.open();
    doc.write(taxInvoiceHtml(receiptDataFor(bill, settings)));
    doc.close();
    // The page margins printing adds (@page), drawn as padding instead.
    doc.body.style.padding = '40px';

    // Wait for the logo (at most 3 s), like printing does.
    const images = Array.from(doc.images).map((img) =>
      img.complete ? Promise.resolve() : new Promise<void>((done) => { img.onload = img.onerror = () => done(); })
    );
    await Promise.race([Promise.all(images), new Promise((done) => setTimeout(done, 3000))]);

    // Frame as tall as the bill, so a long bill is drawn whole.
    const height = doc.documentElement.scrollHeight;
    iframe.style.height = `${height}px`;
    const canvas = await html2canvas(doc.body, { scale: 2, backgroundColor: '#ffffff', windowWidth: 880, windowHeight: height });
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const pageW = 210;
    const pageH = 297;
    const imgH = (canvas.height * pageW) / canvas.width;
    const img = canvas.toDataURL('image/jpeg', 0.85);
    // A long bill runs onto more pages: the same picture, moved up a page each time.
    for (let y = 0; y < imgH - 1; y += pageH) {
      if (y > 0) pdf.addPage();
      pdf.addImage(img, 'JPEG', 0, -y, pageW, imgH);
    }
    return pdf.output('blob');
  } finally {
    iframe.remove();
  }
}
