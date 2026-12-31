import { PERMISSIONS } from "@/src/constants/permissions";

export const dashboardActions = [
  {
    title: "Scan coupon",
    description: "Verify a customer’s QR code",
    route: "/scanner",
    permission: PERMISSIONS.SCAN_COUPON,
  },
  {
    title: "Redemption history",
    description: "Find a redeemed coupon or linked bill",
    route: "/redemptions",
    permission: PERMISSIONS.VIEW_REDEMPTIONS,
  },
  {
    title: "Offers & coupons",
    description: "Manage offers across branches",
    route: "/campaigns",
    permission: PERMISSIONS.VIEW_CAMPAIGNS,
  },
  {
    title: "Generate coupons",
    description: "Issue a batch of coupon codes",
    route: "/generate-coupons",
    permission: PERMISSIONS.GENERATE_COUPONS,
  },
  {
    title: "Flyer PDF",
    description: "Place QR codes on printable artwork",
    route: "/flyers",
    permission: PERMISSIONS.GENERATE_FLYER,
  },
  {
    title: "Team members",
    description: "Manage staff access and invitations",
    route: "/members",
    permission: PERMISSIONS.VIEW_MEMBERS,
  },
] as const;
