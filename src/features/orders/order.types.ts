import type {
    Timestamp,
} from "firebase/firestore";

import type {
    AppliedOrderCoupon,
} from "@/src/features/coupons/pos-coupon.types";


/*
 * =====================================================
 * ORDER TYPE
 * =====================================================
 */

export type OrderType =
  | "dine_in"
  | "takeaway";


/*
 * =====================================================
 * ORDER STATUS
 * =====================================================
 */

export type OrderStatus =
  | "open"
  | "kot_sent"
  | "preparing"
  | "ready"
  | "served"
  | "billing"
  | "paid"
  | "cancelled";


/*
 * =====================================================
 * ORDER ITEM
 * =====================================================
 */

export interface OrderItem {
  /** Tax settings captured when the dish is added; absent on legacy orders. */
  taxMode?: "inclusive" | "exclusive";
  taxRate?: number;
  taxName?: string;
  id: string;

  menuItemId: string;

  name: string;

  unitPrice: number;

  quantity: number;


  notes: string | null;

  lineTotal: number;
}


/*
 * =====================================================
 * CAFE ORDER
 * =====================================================
 */

export interface CafeOrder {
  /** Resolve current details from customers/{customerId}; never snapshot a name. */
  customerId?: string | null;
  customerDisplayFields?: import("@/src/features/customers/customer.types").CustomerBillField[];

  id: string;

  businessId: string;

  orderNumber: number;

  type: OrderType;

  tableId: string | null;

  tableName: string | null;

  status: OrderStatus;

  items: OrderItem[];

  subtotal: number;

  discountTotal: number;

  taxTotal: number;

  grandTotal: number;

  coupon:
    | AppliedOrderCoupon
    | null;

  createdBy: string;

  createdAt:
    Timestamp | null;

  updatedAt:
    Timestamp | null;

  paymentId?:
    | string
    | null;

  paymentMethod?:
    | "cash"
    | "upi"
    | "card"
    | null;

  paidAt:
    Timestamp | null;
}
