import { appearance } from '@/src/constants/appearance';
import Svg, { Circle, Path } from 'react-native-svg';

export function CafeMark({ size = 72, color = appearance.accent }: { size?: number; color?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 80 80" fill="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Circle cx="40" cy="40" r="37" stroke={color} strokeWidth="0.8" />
    <Circle cx="40" cy="40" r="32" stroke={color} strokeWidth="0.5" opacity="0.4" />
    <Path d="M23 35h29v10c0 9-6 15-14.5 15S23 54 23 45V35Zm29 3h4a7 7 0 0 1 0 14h-6M20 63h38M32 28c-6-6 5-7 0-13m11 13c-6-6 5-7 0-13" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}
