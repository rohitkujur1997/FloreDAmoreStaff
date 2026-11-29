import type { MenuCategory, MenuItem } from "./menu.types";

function normalize(text: string) {
  return text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "");
}

export function filterMenuItems(
  items: MenuItem[],
  categories: MenuCategory[],
  categoryId: string | null,
  search: string,
): MenuItem[] {
  const words = normalize(search).trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return categoryId === null ? items : items.filter((item) => item.categoryId === categoryId);
  }

  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  return items.filter((item) => {
    const searchable = normalize([item.name, categoryNames.get(item.categoryId), item.description].join(" "));
    return words.every((word) => searchable.includes(word));
  });
}
