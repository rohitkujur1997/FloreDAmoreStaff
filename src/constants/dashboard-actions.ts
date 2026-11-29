import { PERMISSIONS, type Permission } from "@/src/constants/permissions";
interface DashboardAction {
  title: string;
  description: string;
  route: string;
  permission: Permission;
}

export const dashboardActions: DashboardAction[] = [
  /*
   * =====================================================
   * CAFE POS
   * =====================================================
   */

  {
    title: "Orders",
    description:
      "Create and manage café orders",

    route:
      "/(pos)/orders",

    permission:
      PERMISSIONS.VIEW_ORDERS,
  },

  {
    title: "Checkout",
    description:
      "Review bills and collect payments",

    route:
      "/(pos)/billing",

    permission:
      PERMISSIONS.VIEW_BILLS,
  },

  {
    title: "Menu",
    description:
      "View café menu and item availability",

    route:
      "/(pos)/menu",

    permission:
      PERMISSIONS.VIEW_MENU,
  },

  /*
   * =====================================================
   * COUPON OPERATIONS
   * =====================================================
   */

  {
    title: "Scan Coupon",
    description:
      "Scan and verify a customer coupon",

    route:
      "/scanner",

    permission:
      PERMISSIONS.SCAN_COUPON,
  },

  {
    title:
      "Redemption History",

    description:
      "Review recently redeemed coupons",

    route:
      "/redemptions",

    permission:
      PERMISSIONS.VIEW_REDEMPTIONS,
  },

  /*
   * =====================================================
   * MANAGEMENT
   * =====================================================
   */

  {
    title:
      "Offers & Coupons",

    description:
      "Create and manage promotional offers",

    route:
      "/campaigns",

    permission:
      PERMISSIONS.VIEW_CAMPAIGNS,
  },

  {
    title:
      "Generate Coupons",

    description:
      "Generate coupons in bulk",

    route:
      "/generate-coupons",

    permission:
      PERMISSIONS.GENERATE_COUPONS,
  },

  {
    title:
      "Flyer PDF",

    description:
      "Place QR codes and generate printable PDF",

    route:
      "/flyers",

    permission:
      PERMISSIONS.GENERATE_FLYER,
  },

  {
    title:
      "Team Members",

    description:
      "View and manage café employees",

    route:
      "/members",

    permission:
      PERMISSIONS.VIEW_MEMBERS,
  },
];
