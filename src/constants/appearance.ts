import { Platform } from "react-native";

// White service surfaces, café green actions and warm cream highlights.
// Camera overlays keep a separate high-contrast pair over live footage.
export const appearance = {
  background: "#FFFFFF",
  surface: "#F4F6F4",
  surfaceRaised: "#DFEDE5",
  border: "#D9E2DC",
  fieldBorder: "#829188",
  text: "#10271C",
  accent: "#12573D",
  onAccent: "#FFFFFF",
  cream: "#FBF2E2",
  gold: "#E8C979",
  muted: "#52645A",
  olive: "#43502C",
  error: "#A02A23",
  errorSurface: "#FFF0EC",
  success: "#17673D",
  danger: "#923E35",
  warningSurface: "#FFF5DA",
  paper: "#FFFEFA",
  ink: "#18251E",
  qrPaper: "#FFFFFF",
  qrInk: "#000000",
  selection: "rgba(245,233,212,0.75)",
  scrim: "rgba(7,28,18,0.48)",
  cameraPanel: "rgba(7,28,18,0.9)",
  cameraShade: "rgba(7,28,18,0.36)",
  cameraFrame: "rgba(7,28,18,0.10)",
  displayFont: Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, serif" }),
};

// A shared scale for the register, management screens and forms.
export const fontSize = {
  caption: 13,
  detail: 14,
  body: 16,
  item: 18,
  section: 22,
  title: 30,
  display: 36,
} as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, gutter: 20, xl: 24, section: 32 } as const;
export const radius = { small: 8, control: 12, panel: 16, sheet: 24 } as const;
export const layout = { page: 760, form: 480, target: 48, button: 52, tablet: 660, art: 168 } as const;
export const textStyles = {
  title: {
    color: appearance.text,
    fontFamily: appearance.displayFont,
    fontSize: fontSize.title,
    fontWeight: "400",
  },
  section: {
    color: appearance.text,
    fontFamily: appearance.displayFont,
    fontSize: fontSize.section,
    fontWeight: "400",
  },
  body: { color: appearance.text, fontSize: fontSize.body, lineHeight: 24 },
  detail: { color: appearance.muted, fontSize: fontSize.detail, lineHeight: 20 },
  amount: {
    color: appearance.accent,
    fontSize: fontSize.body,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
} satisfies Record<string, import("react-native").TextStyle>;
export const controls = {
  field: {
    color: appearance.text,
    backgroundColor: appearance.surface,
    borderWidth: 1,
    borderColor: appearance.fieldBorder,
    borderRadius: radius.control,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    fontSize: fontSize.body,
    minHeight: layout.button,
  },
  primary: {
    backgroundColor: appearance.accent,
    borderRadius: radius.control,
    minHeight: layout.button,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: {
    color: appearance.onAccent,
    fontSize: fontSize.body,
    fontWeight: "700",
    textAlign: "center",
  },
  page: {
    width: "100%",
    maxWidth: layout.page,
    alignSelf: "center",
    flex: 1,
    backgroundColor: appearance.background,
  },
  divider: { borderBottomWidth: 1, borderBottomColor: appearance.border },
  pressed: { opacity: 0.65 },
} as const;
