import type {
    PaymentMethod,
} from "./billing.types";

import type {
    CafeOrder,
} from "@/src/features/orders/order.types";


export interface PrintableBillBusiness {
  name: string;

  addressLines: string[];

  state: string;

  stateCode: string;

  phone?: string | null;

  gstin?: string | null;

  fssai?: string | null;
}


export interface PrintableBillTaxSummary {
  taxLabel: string;

  taxRate: number | null;

  taxableAmount: number;

  taxAmount: number;
}


export interface PrintableBill {
  taxNote?: string | null;
  branchName?: string;
  customer?: Partial<Pick<import("@/src/features/customers/customer.types").BillCustomer, "firstName" | "lastName" | "email">> | null;

  business:
    PrintableBillBusiness;

  orderId: string;

  orderNumber: number;

  invoiceNumber: number;

  orderType:
    CafeOrder["type"];

  tableName:
    | string
    | null;

  placeOfSupply: string;

  items: {
    name: string;

    quantity: number;

    unitPrice: number;

    lineTotal: number;
  }[];

  subtotal: number;

  discountTotal: number;

  taxableAmount: number;

  taxTotal: number;

  grandTotal: number;

  taxSummary:
    PrintableBillTaxSummary[];

  couponCode:
    | string
    | null;

  paymentMethod:
    PaymentMethod;

  paidAt:
    Date;
}
