import { Image } from "expo-image";
import { auth } from "@/src/config/firebase";
import { staffReadCache } from "@/src/cache/read-cache";
import { cachedRead } from "@/src/features/offline/local-data";
import { shouldUseLocalData } from "@/src/features/offline/connectivity";
import { getMenuCategories as fetchCategories, getMenuItems as fetchItems } from "./menu.service";
import type { MenuItem } from "./menu.types";

function key(branch: string, type: string) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Sign in to browse the menu.");
  return `${uid}/${branch}/${type}`;
}

export const getFreshMenuCategories = (branch: string) =>
  cachedRead(`menu/${branch}/categories`, () => fetchCategories(branch));

export const getFreshMenuItems = (branch: string) =>
  cachedRead(`menu/${branch}/items`, async () => {
    const items = await fetchItems(branch);
    void prefetchPhotos(items).catch(() => {});
    return items;
  });

export const getMenuCategories = (branch: string) =>
  staffReadCache.get(key(branch, "categories"), () => getFreshMenuCategories(branch));

export const getMenuItems = (branch: string) =>
  staffReadCache.get(key(branch, "items"), () => getFreshMenuItems(branch));

async function prefetchPhotos(items: MenuItem[]) {
  const urls = [...new Set(items.flatMap(item => [item.imageUrl, item.gifUrl])
    .filter((url): url is string => Boolean(url && /^https?:\/\//i.test(url))))];
  for (let offset = 0; offset < urls.length && !shouldUseLocalData(); offset += 6) {
    await Image.prefetch(urls.slice(offset, offset + 6), "disk");
  }
}
