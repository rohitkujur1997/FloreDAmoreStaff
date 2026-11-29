import type { PrintableBill } from './bill.types';
import type { PrinterPaperWidth } from '../printers/printer.types';

export function cleanReceiptText(value: string): string {
  return value.replace(/[\x00-\x1f\x7f-\x9f]/g, ' ').trim();
}

/** 32 columns for 58 mm, 48 for 80 mm; preserve the legacy default for callers. */
export function buildReceiptText(bill: PrintableBill, paperWidth?: PrinterPaperWidth): string {
  const width = paperWidth === 58 ? 32 : paperWidth === 80 ? 48 : 42;
  const lines: string[] = [];
  const divider = (character = '-') => lines.push(character.repeat(width));
  const wrap = (value: string) => {
    const safe = cleanReceiptText(value);
    return safe.match(new RegExp(`.{1,${width}}`, 'gu')) ?? [''];
  };
  const text = (value: string, center = false) => wrap(value).forEach(line => lines.push(center ? ' '.repeat(Math.max(0, Math.floor((width - line.length) / 2))) + line : line));
  const row = (label: string, value: string) => {
    const safe = cleanReceiptText(value);
    if (safe.length >= width || label.length + safe.length + 1 > width) {
      text(label); wrap(safe).forEach(line => lines.push(line.padStart(width)));
    } else lines.push(label + ' '.repeat(width - label.length - safe.length) + safe);
  };
  const amount = (value: number) => value.toFixed(2);
  text(bill.business.name.toUpperCase(), true);
  if (bill.branchName) text(`Branch: ${bill.branchName}`, true);
  bill.business.addressLines.forEach(line => text(line, true));
  text(`State: ${bill.business.state} (${bill.business.stateCode})`, true);
  if (bill.business.phone) text(`Phone: ${bill.business.phone}`, true);
  if (bill.business.gstin) text(`GSTIN: ${bill.business.gstin}`, true);
  if (bill.business.fssai) text(`FSSAI: ${bill.business.fssai}`, true);
  lines.push(''); text(bill.business.gstin ? 'TAX INVOICE' : 'RECEIPT', true); divider();
  row('Invoice', String(bill.invoiceNumber));
  row('Date', bill.paidAt.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }));
  row('Time', bill.paidAt.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }));
  row('Payment', bill.paymentMethod.toUpperCase());
  if (bill.tableName) row('Table', bill.tableName);
  row('Place of supply', bill.placeOfSupply);
  if (bill.customer) {
    const name = [bill.customer.firstName, bill.customer.lastName].filter(Boolean).join(' ');
    if (name) text(`Customer: ${name}`);
    if (bill.customer.email) text(`Email: ${bill.customer.email}`);
  }
  divider(); text('ITEM'); row('QTY x RATE', 'AMOUNT'); divider();
  bill.items.forEach(item => { text(item.name); row(`${item.quantity} x ${amount(item.unitPrice)}`, amount(item.lineTotal)); });
  divider(); row('Menu subtotal', amount(bill.subtotal));
  if (bill.discountTotal > 0) row('Discount', `-${amount(bill.discountTotal)}`);
  row('Amount without GST', amount(bill.taxableAmount));
  if (bill.taxSummary.length) bill.taxSummary.forEach(tax => row(tax.taxLabel, amount(tax.taxAmount)));
  else { row('CGST', '0.00'); row('SGST', '0.00'); }
  row('Total GST', amount(bill.taxTotal));
  divider('='); row('TOTAL (INR)', amount(bill.grandTotal)); divider('=');
  text('Rate uses the saved menu price. Included GST is separated above.');
  if (bill.taxNote) text(bill.taxNote);
  if (bill.couponCode) row('Coupon', bill.couponCode);
  lines.push(''); text('Grazie! Thank you for visiting.', true); text('Flore D’Amore', true);
  lines.push('', '', '');
  return lines.join('\n');
}
