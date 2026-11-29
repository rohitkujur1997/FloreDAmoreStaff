export function validateTableDetails(input: { name: string; number: number; capacity: number }) {
  if (!input.name.trim() || input.name.trim().length > 80) throw new Error('Enter a table name of 1–80 characters.');
  if (!Number.isSafeInteger(input.number) || input.number < 1) throw new Error('Enter a positive whole table number.');
  if (!Number.isSafeInteger(input.capacity) || input.capacity < 1) throw new Error('Enter a positive whole number of seats.');
}
