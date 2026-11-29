export const CUSTOMER_BILL_FIELDS = ["firstName", "lastName", "email"] as const;
export type CustomerBillField = (typeof CUSTOMER_BILL_FIELDS)[number];

export interface BillCustomer {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

export function readBillCustomer(id: string, data: Record<string, unknown>): BillCustomer {
  const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
  return { id, firstName: text(data.firstName), lastName: text(data.lastName), email: text(data.email) };
}
