import type { CafeOrder, OrderItem } from '../orders/order.types';

export const money = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
export const hasTaxSnapshot = (item: OrderItem) =>
  (item.taxMode === 'inclusive' || item.taxMode === 'exclusive') &&
  typeof item.taxRate === 'number' && Number.isFinite(item.taxRate) && item.taxRate >= 0 && item.taxRate <= 100;

/** Coupon discounts are distributed proportionally across the menu-price subtotal. */
export function discountedAddedTax(tax: number, subtotal: number, discount: number) {
  return subtotal > 0 ? money(tax * Math.max(0, subtotal - discount) / subtotal) : 0;
}

export function addedOrderTax(items: OrderItem[]) {
  return money(items.reduce((sum, item) => sum + (hasTaxSnapshot(item) && item.taxMode === 'exclusive'
    ? money(item.lineTotal * item.taxRate! / 100) : 0), 0));
}

export function undiscountedOrderTax(order: Pick<CafeOrder, "coupon" | "items" | "taxTotal">) {
  if (!order.coupon) return order.taxTotal;
  return order.coupon.originalTaxTotal ??
    (order.items.every(hasTaxSnapshot) ? addedOrderTax(order.items) : order.taxTotal);
}

export function receiptTaxDetails(items: OrderItem[], subtotal: number, discount: number, addedTax: number, total: number) {
  const factor = subtotal > 0 ? Math.max(0, subtotal - discount) / subtotal : 0;
  const groups = new Map<number, { taxableAmount: number; taxAmount: number }>();
  let includedTax = 0;
  let unknown = false;
  for (const item of items) {
    if (!hasTaxSnapshot(item)) { unknown = true; continue; }
    const gross = item.lineTotal * factor;
    const rate = item.taxRate!;
    const base = item.taxMode === 'inclusive' ? gross / (1 + rate / 100) : gross;
    const tax = item.taxMode === 'inclusive' ? gross - base : base * rate / 100;
    if (item.taxMode === 'inclusive') includedTax += tax;
    const group = groups.get(rate) ?? { taxableAmount: 0, taxAmount: 0 };
    group.taxableAmount += base; group.taxAmount += tax; groups.set(rate, group);
  }
  const taxTotal = money(addedTax + money(includedTax));
  const taxableAmount = money(Math.max(0, total - taxTotal));
  // Never manufacture rates for historical receipts without saved tax metadata.
  const taxSummary: { taxLabel: string; taxRate: number | null; taxableAmount: number; taxAmount: number }[] = [];
  const knownTotal = money([...groups.values()].reduce((sum, group) => sum + group.taxAmount, 0));
  const complete = !unknown && Math.abs(knownTotal - taxTotal) <= 0.02 && Math.abs(total - (subtotal - discount + addedTax)) <= 0.02;
  if (complete) {
    const taxableGroups = [...groups.entries()].filter(([rate]) => rate > 0);
    const totalPennies = Math.round(taxTotal * 100);
    const weight = taxableGroups.reduce((sum, [, group]) => sum + group.taxAmount, 0);
    const shares = taxableGroups.map(([, group], index) => {
      const exact = weight > 0 ? totalPennies * group.taxAmount / weight : 0;
      return { index, pennies: Math.floor(exact), remainder: exact - Math.floor(exact) };
    });
    let remaining = totalPennies - shares.reduce((sum, share) => sum + share.pennies, 0);
    for (const share of [...shares].sort((a, b) => b.remainder - a.remainder)) {
      if (remaining-- > 0) share.pennies++;
    }
    taxableGroups.forEach(([rate, group], index) => {
      const tax = shares[index].pennies / 100;
      const cgst = money(tax / 2);
      taxSummary.push({ taxLabel: `CGST ${rate / 2}%`, taxRate: rate / 2, taxableAmount: money(group.taxableAmount), taxAmount: cgst });
      taxSummary.push({ taxLabel: `SGST ${rate / 2}%`, taxRate: rate / 2, taxableAmount: money(group.taxableAmount), taxAmount: money(tax - cgst) });
    });
  } else if (taxTotal > 0) {
    const cgst = money(taxTotal / 2);
    taxSummary.push({ taxLabel: 'CGST', taxRate: null, taxableAmount, taxAmount: cgst });
    taxSummary.push({ taxLabel: 'SGST', taxRate: null, taxableAmount, taxAmount: money(taxTotal - cgst) });
  }
  return { taxableAmount, taxTotal, taxSummary, taxNote: complete ? null : unknown ? 'Historical tax rates were not recorded. Saved totals are preserved.' : 'Saved tax totals differ from item details. Rates are omitted; the paid total is unchanged.' };
}
