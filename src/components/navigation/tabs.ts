import { PERMISSIONS } from "@/src/constants/permissions";

export const tabs = [
  { name: "dashboard", label: "Home", icon: "home", sf: "house", md: "home", permission: null },
  { name: "menu", label: "Menu", icon: "menu", sf: "menucard", md: "restaurant_menu", permission: PERMISSIONS.VIEW_MENU },
  { name: "billing", label: "Checkout", icon: "checkout", sf: "creditcard", md: "credit_card", permission: PERMISSIONS.VIEW_BILLS },
  { name: "orders", label: "Orders", icon: "orders", sf: "list.clipboard", md: "receipt_long", permission: PERMISSIONS.VIEW_ORDERS },
  { name: "profile", label: "Profile", icon: "profile", sf: "person.crop.circle", md: "person", permission: null },
] as const;
