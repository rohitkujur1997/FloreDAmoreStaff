import { appearance } from "@/src/constants/appearance";
import Svg, { Path, Circle, Rect } from "react-native-svg";
export type IconName =
  | "check"
  | "warning"
  | "back"
  | "next"
  | "refresh"
  | "add"
  | "remove"
  | "close"
  | "home"
  | "checkout"
  | "menu"
  | "scan"
  | "orders"
  | "profile"
  | "settings"
  | "switch-branch";
export function StaffIcon({
  name,
  color = appearance.accent,
  size = 26,
}: {
  name: IconName;
  color?: string;
  size?: number;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === "check" && <Path d="m4 12 5 5L20 6" />}
      {name === "warning" && <Path d="M12 5v9m0 4v1" />}
      {name === "back" && <Path d="m15 5-7 7 7 7" />}
      {name === "next" && <Path d="m9 5 7 7-7 7" />}
      {name === "refresh" && <Path d="M20 10a8 8 0 1 0 0 5M20 4v6h-6" />}
      {name === "add" && <Path d="M5 12h14M12 5v14" />}
      {name === "remove" && <Path d="M5 12h14" />}
      {name === "close" && <Path d="M6 6l12 12M18 6 6 18" />}
      {name === "home" && <Path d="M3 10 12 2l9 8M5 8v13h5v-7h4v7h5V8" />}
      {name === "scan" && (
        <>
          <Path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M3 12h18" />
          <Rect x="8" y="7" width="8" height="10" rx="1" />
        </>
      )}
      {name === "orders" && (
        <>
          <Path d="M5 3l2 1 2-1 3 1 3-1 2 1 2-1v18l-2-1-2 1-3-1-3 1-2-1-2 1V3Z" />
          <Path d="M9 8h6m-6 4h6m-6 4h4" />
        </>
      )}
      {name === "menu" && (
        <Path d="M3 5h6a3 3 0 0 1 3 3v12a4 4 0 0 0-4-3H3V5Zm18 0h-6a3 3 0 0 0-3 3v12a4 4 0 0 1 4-3h5V5Z" />
      )}
      {name === "checkout" && (
        <>
          <Rect x="3" y="5" width="18" height="14" rx="3" />
          <Path d="M3 10h18m-14 5h4" />
        </>
      )}
      {name === "profile" && (
        <>
          <Circle cx="12" cy="7" r="4" />
          <Path d="M3 22v-2a9 9 0 0 1 18 0v2Z" />
        </>
      )}
      {name === "switch-branch" && <Path d="M4 8h15m-4-4 4 4-4 4m5 4H5m4-4-4 4 4 4" />}
      {name === "settings" && (
        <>
          <Path d="m9 3 1-1h4l1 3 3 1 3 1v4l-2 2v3l-2 3h-3l-2 3-3-2-3-1-1-3-3-2 1-4 3-1 1-3Z" />
          <Circle cx="12" cy="12" r="3" />
        </>
      )}
    </Svg>
  );
}
