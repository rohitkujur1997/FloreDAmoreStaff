import type {
  UserRole,
} from "./roles";

export const PERMISSIONS = {
  VIEW_CUSTOMER_ANALYTICS: "view_customer_analytics",
  /*
   * =====================================================
   * EXISTING FEATURES
   * =====================================================
   */

  SCAN_COUPON:
    "scan_coupon",

  REDEEM_COUPON:
    "redeem_coupon",

  VIEW_REDEMPTIONS:
    "view_redemptions",

  VIEW_CAMPAIGNS:
    "view_campaigns",

  CREATE_CAMPAIGN:
    "create_campaign",

  EDIT_CAMPAIGN:
    "edit_campaign",

  GENERATE_COUPONS:
    "generate_coupons",

  GENERATE_FLYER:
    "generate_flyer",

  SHARE_PDF:
    "share_pdf",

  VIEW_MEMBERS:
    "view_members",

  MANAGE_MEMBERS:
    "manage_members",

  VIEW_ATTENDANCE: "view_attendance",
  CHECK_IN: "check_in",
  USE_BRANCH_CHAT: "use_branch_chat",

  /*
   * =====================================================
   * POS - TABLES
   * =====================================================
   */

  VIEW_TABLES:
    "view_tables",

  MANAGE_TABLES:
    "manage_tables",

  /*
   * =====================================================
   * POS - ORDERS
   * =====================================================
   */

  VIEW_ORDERS:
    "view_orders",

  CREATE_ORDER:
    "create_order",

  UPDATE_ORDER:
    "update_order",

  CANCEL_ORDER:
    "cancel_order",

  REOPEN_ORDER:
    "reopen_order",

  /*
   * =====================================================
   * BILLING
   * =====================================================
   */

  VIEW_BILLS:
    "view_bills",

  CREATE_BILL:
    "create_bill",

  VOID_BILL:
    "void_bill",

  APPLY_DISCOUNT:
    "apply_discount",

  /*
   * =====================================================
   * PAYMENTS
   * =====================================================
   */

  COLLECT_PAYMENT:
    "collect_payment",

  REFUND_PAYMENT:
    "refund_payment",

  /*
   * =====================================================
   * MENU
   * =====================================================
   */

  VIEW_MENU:
    "view_menu",

  MANAGE_MENU:
    "manage_menu",

  /*
   * =====================================================
   * REPORTS
   * =====================================================
   */

  VIEW_REPORTS:
    "view_reports",

  VIEW_FINANCIAL_REPORTS:
    "view_financial_reports",

  /*
   * =====================================================
   * PRINTERS
   * =====================================================
   */

  MANAGE_PRINTERS:
    "manage_printers",
} as const;


export type Permission =
  (typeof PERMISSIONS)[keyof typeof PERMISSIONS];


export const ROLE_PERMISSIONS: Record<
  UserRole,
  readonly Permission[]
> = {
  /*
   * =====================================================
   * OWNER
   * =====================================================
   */

  owner: [
    PERMISSIONS.VIEW_CUSTOMER_ANALYTICS,
    /*
     * Existing
     */

    PERMISSIONS.SCAN_COUPON,
    PERMISSIONS.REDEEM_COUPON,
    PERMISSIONS.VIEW_REDEMPTIONS,

    PERMISSIONS.VIEW_CAMPAIGNS,
    PERMISSIONS.CREATE_CAMPAIGN,
    PERMISSIONS.EDIT_CAMPAIGN,

    PERMISSIONS.GENERATE_COUPONS,
    PERMISSIONS.GENERATE_FLYER,
    PERMISSIONS.SHARE_PDF,

    PERMISSIONS.VIEW_MEMBERS,
    PERMISSIONS.MANAGE_MEMBERS,
    PERMISSIONS.VIEW_ATTENDANCE,
    PERMISSIONS.CHECK_IN,
    PERMISSIONS.USE_BRANCH_CHAT,

    /*
     * POS
     */

    PERMISSIONS.VIEW_TABLES,
    PERMISSIONS.MANAGE_TABLES,

    PERMISSIONS.VIEW_ORDERS,
    PERMISSIONS.CREATE_ORDER,
    PERMISSIONS.UPDATE_ORDER,
    PERMISSIONS.CANCEL_ORDER,
    PERMISSIONS.REOPEN_ORDER,

    /*
     * Billing
     */

    PERMISSIONS.VIEW_BILLS,
    PERMISSIONS.CREATE_BILL,
    PERMISSIONS.VOID_BILL,

    PERMISSIONS.APPLY_DISCOUNT,

    /*
     * Payment
     */

    PERMISSIONS.COLLECT_PAYMENT,
    PERMISSIONS.REFUND_PAYMENT,

    /*
     * Menu
     */

    PERMISSIONS.VIEW_MENU,
    PERMISSIONS.MANAGE_MENU,

    /*
     * Reports
     */

    PERMISSIONS.VIEW_REPORTS,
    PERMISSIONS.VIEW_FINANCIAL_REPORTS,

    /*
     * Printers
     */

    PERMISSIONS.MANAGE_PRINTERS,
  ],


  /*
   * =====================================================
   * MANAGER
   * =====================================================
   */

  manager: [
    /*
     * Existing
     */

    PERMISSIONS.SCAN_COUPON,
    PERMISSIONS.REDEEM_COUPON,
    PERMISSIONS.VIEW_REDEMPTIONS,

    PERMISSIONS.VIEW_CAMPAIGNS,
    PERMISSIONS.CREATE_CAMPAIGN,
    PERMISSIONS.EDIT_CAMPAIGN,

    PERMISSIONS.GENERATE_COUPONS,
    PERMISSIONS.GENERATE_FLYER,
    PERMISSIONS.SHARE_PDF,

    PERMISSIONS.VIEW_MEMBERS,
    PERMISSIONS.VIEW_ATTENDANCE,
    PERMISSIONS.CHECK_IN,
    PERMISSIONS.USE_BRANCH_CHAT,

    /*
     * POS
     */

    PERMISSIONS.VIEW_TABLES,
    PERMISSIONS.MANAGE_TABLES,

    PERMISSIONS.VIEW_ORDERS,
    PERMISSIONS.CREATE_ORDER,
    PERMISSIONS.UPDATE_ORDER,
    PERMISSIONS.CANCEL_ORDER,

    /*
     * Billing
     */

    PERMISSIONS.VIEW_BILLS,
    PERMISSIONS.CREATE_BILL,

    PERMISSIONS.APPLY_DISCOUNT,

    /*
     * Payments
     */

    PERMISSIONS.COLLECT_PAYMENT,

    /*
     * Menu
     */

    PERMISSIONS.VIEW_MENU,
    PERMISSIONS.MANAGE_MENU,

    /*
     * Reports
     */

    PERMISSIONS.VIEW_REPORTS,
    PERMISSIONS.VIEW_FINANCIAL_REPORTS,

    /*
     * Printers
     */

    PERMISSIONS.MANAGE_PRINTERS,
  ],


  /*
   * =====================================================
   * STAFF
   * =====================================================
   */

  staff: [
    /*
     * Existing
     */

    PERMISSIONS.SCAN_COUPON,
    PERMISSIONS.REDEEM_COUPON,
    PERMISSIONS.VIEW_REDEMPTIONS,
    PERMISSIONS.CHECK_IN,
    PERMISSIONS.USE_BRANCH_CHAT,

    /*
     * POS
     */

    PERMISSIONS.VIEW_TABLES,

    PERMISSIONS.VIEW_ORDERS,
    PERMISSIONS.CREATE_ORDER,
    PERMISSIONS.UPDATE_ORDER,

    /*
     * Billing
     */

    PERMISSIONS.VIEW_BILLS,
    PERMISSIONS.CREATE_BILL,

    /*
     * Payment
     */

    PERMISSIONS.COLLECT_PAYMENT,

    /*
     * Menu
     */

    PERMISSIONS.VIEW_MENU,
  ],
};
