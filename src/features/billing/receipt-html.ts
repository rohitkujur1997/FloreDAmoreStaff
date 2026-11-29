import type { PrintableBill } from './bill.types';
import type { PrinterPaperWidth } from '../printers/printer.types';
import { cleanReceiptText } from './receipt-text.service';

export const escapeReceiptHtml = (value: string) => cleanReceiptText(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]!));

/** Self-contained receipt: no remote fonts/images, scripts, or customer HTML. */
export function buildReceiptHtml(bill: PrintableBill, paperWidth: PrinterPaperWidth): string {
  const safe = escapeReceiptHtml;
  const money = (value: number) => value.toFixed(2);
  const row = (label: string, value: string, strong = false) => `<div class="row${strong ? ' total' : ''}"><span>${safe(label)}</span><span>${safe(value)}</span></div>`;
  const customer = bill.customer;
  const customerName = [customer?.firstName, customer?.lastName].filter(Boolean).join(' ');
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Receipt ${bill.invoiceNumber}</title><style>
  @page { size: ${paperWidth}mm auto; margin: 0; }
  * { box-sizing: border-box; } body { margin: 0; color: #111; background: white; font: 11px Arial, sans-serif; }
  main { width: ${paperWidth}mm; max-width: 100%; margin: 0 auto; padding: 3mm; overflow-wrap: anywhere; }
  header { text-align: center; } h1 { font: bold 18px Georgia,serif; margin: 0 0 6px; } h2 { font-size: 12px; letter-spacing: 1px; margin: 12px 0 8px; }
  p { margin: 3px 0; line-height: 1.4; } .rule { border-top: 1px dashed #555; margin: 9px 0; }
  .row { display: flex; justify-content: space-between; gap: 10px; margin: 5px 0; } .row span:last-child { text-align: right; flex-shrink: 0; }
  table { border-collapse: collapse; width: 100%; table-layout: fixed; font-size: 10px; } th { border-bottom: 1px solid #555; padding: 6px 2px; text-align: left; }
  td { padding: 6px 2px; vertical-align: top; border-bottom: 1px dashed #ccc; } th:first-child { width: 39%; } th:nth-child(2) { width: 12%; }
  .num { text-align: right; } tr { break-inside: avoid; } thead { display: table-header-group; }
  .total { border-top: 2px solid #111; border-bottom: 2px solid #111; padding: 9px 0; font-size: 15px; font-weight: bold; }
  .note { font-size: 9px; line-height: 1.5; } footer { text-align: center; margin-top: 16px; } .tax { margin-top: 10px; }
  </style></head><body><main>
  <header><h1>${safe(bill.business.name)}</h1>${bill.branchName ? `<p>${safe(bill.branchName)}</p>` : ''}
  ${bill.business.addressLines.map(line => `<p>${safe(line)}</p>`).join('')}
  <p>${safe(bill.business.state)} (${safe(bill.business.stateCode)})</p>
  ${bill.business.phone ? `<p>Phone: ${safe(bill.business.phone)}</p>` : ''}
  ${bill.business.gstin ? `<p>GSTIN: ${safe(bill.business.gstin)}</p>` : ''}
  ${bill.business.fssai ? `<p>FSSAI: ${safe(bill.business.fssai)}</p>` : ''}
  <h2>${bill.business.gstin ? 'TAX INVOICE' : 'RECEIPT'}</h2></header><div class="rule"></div>
  ${row('Invoice', String(bill.invoiceNumber))}${row('Paid', bill.paidAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }))}
  ${row('Payment', bill.paymentMethod.toUpperCase())}${bill.tableName ? row('Table', bill.tableName) : ''}
  ${row('Place of supply', bill.placeOfSupply)}
  ${customerName ? `<p>Customer: ${safe(customerName)}</p>` : ''}${customer?.email ? `<p>Email: ${safe(customer.email)}</p>` : ''}
  <div class="rule"></div><table><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead><tbody>
  ${bill.items.map(item => `<tr><td>${safe(item.name)}</td><td class="num">${item.quantity}</td><td class="num">${money(item.unitPrice)}</td><td class="num">${money(item.lineTotal)}</td></tr>`).join('')}
  </tbody></table><div class="tax">${row('Menu subtotal', money(bill.subtotal))}${bill.discountTotal > 0 ? row('Discount', '-' + money(bill.discountTotal)) : ''}
  ${row('Amount without GST', money(bill.taxableAmount))}
  ${bill.taxSummary.length ? bill.taxSummary.map(tax => row(tax.taxLabel, money(tax.taxAmount))).join('') : row('CGST', '0.00') + row('SGST', '0.00')}
  ${row('Total GST', money(bill.taxTotal))}${row('TOTAL · INR', money(bill.grandTotal), true)}</div>
  <p class="note">Rate uses the saved menu price. Included GST is separated above.</p>
  ${bill.taxNote ? `<p class="note">${safe(bill.taxNote)}</p>` : ''}${bill.couponCode ? row('Coupon', bill.couponCode) : ''}
  <footer><p><strong>Grazie! Thank you for visiting.</strong></p><p>Flore D’Amore · Brewing Coffee &amp; Love</p></footer></main></body></html>`;
}
