export function validateMenuDetails(input: { name: string; categoryId: string; price: number; taxRate: number; trackStock: boolean; stockQuantity: number | null }) {
  if (!input.name.trim() || input.name.trim().length > 120) throw new Error('Enter a dish name of 1–120 characters.');
  if (!input.categoryId.trim()) throw new Error('Choose a category for this dish.');
  if (!Number.isFinite(input.price) || input.price < 0) throw new Error('Enter a valid price of zero or more.');
  if (!Number.isFinite(input.taxRate) || input.taxRate < 0 || input.taxRate > 100) throw new Error('Enter a tax rate between 0 and 100.');
  if (input.trackStock && (input.stockQuantity === null || !Number.isSafeInteger(input.stockQuantity) || input.stockQuantity < 0)) throw new Error('Enter a whole stock quantity of zero or more.');
}


export function normalizeMenuMediaUrl(value: string | null | undefined, label: string): string | null {
  const text = value?.trim() ?? '';
  if (!text) return null;
  if (text.length > 2048) throw new Error(`${label} must be no longer than 2048 characters.`);
  try {
    const url = new URL(text);
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Invalid media URL');
    return url.href;
  } catch {
    throw new Error(`Enter a valid HTTPS ${label.toLowerCase()} without a username or password, or leave it empty.`);
  }
}
