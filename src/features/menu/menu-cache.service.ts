import { auth } from "@/src/config/firebase";
import { staffReadCache } from "@/src/cache/read-cache";
import { getMenuCategories as fetchCategories, getMenuItems as fetchItems } from "./menu.service";
function key(branch: string, type: string) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Sign in to browse the menu.");
  return `${uid}/${branch}/${type}`;
}
export const getMenuCategories = (branch: string) => staffReadCache.get(key(branch, "categories"), () => fetchCategories(branch));
export const getMenuItems = (branch: string) => staffReadCache.get(key(branch, "items"), () => fetchItems(branch));
