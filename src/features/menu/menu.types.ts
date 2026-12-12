import type { Presentation } from "../cinematic/presentation";
import type {
    Timestamp,
} from "firebase/firestore";


/*
 * =====================================================
 * TAX
 * =====================================================
 */

export type MenuItemTaxMode =
  | "inclusive"
  | "exclusive";


/*
 * =====================================================
 * MENU CATEGORY
 * =====================================================
 */

export interface MenuCategory {
  id: string;

  businessId: string;

  name: string;

  sortOrder: number;

  active: boolean;

  createdAt:
    Timestamp | null;

  updatedAt:
    Timestamp | null;
}


/*
 * =====================================================
 * MENU ITEM
 * =====================================================
 */

export interface MenuItem {
  id: string;

  businessId: string;

  categoryId: string;

  name: string;

  description:
    | string
    | null;

  imageUrl:
    | string
    | null;


  videoUrl?: string | null;
  gifUrl?: string | null;
  popular?: boolean;
  cinematic?: Presentation;

  /*
   * ===================================================
   * PRICE
   * ===================================================
   *
   * This is the sale price entered in menu management.
   *
   * Example:
   *
   * ₹120 with GST included
   *
   * OR
   *
   * ₹120 + GST
   */

  price: number;


  /*
   * ===================================================
   * TAX
   * ===================================================
   */

  taxMode:
    MenuItemTaxMode;

  taxRate: number;

  taxName: string;


  /*
   * ===================================================
   * STOCK
   * ===================================================
   */

  trackStock: boolean;

  stockQuantity:
    | number
    | null;


  /*
   * ===================================================
   * POS FLAGS
   * ===================================================
   */

  favourite: boolean;

  active: boolean;

  available: boolean;

  sortOrder: number;


  /*
   * ===================================================
   * TIMESTAMPS
   * ===================================================
   */

  createdAt:
    Timestamp | null;

  updatedAt:
    Timestamp | null;
}