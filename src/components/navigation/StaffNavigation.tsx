import { appearance } from '@/src/constants/appearance';
import { router, usePathname, type Href } from 'expo-router';
import type { PropsWithChildren } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { useEffect, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { PERMISSIONS, type Permission } from '@/src/constants/permissions';
import { useRole } from '@/src/features/members/useRole';

export type IconName = 'home' | 'checkout' | 'menu' | 'scan' | 'orders' | 'profile' | 'settings' | 'switch-branch';
export function StaffIcon({ name, color = appearance.gold, size = 26 }: { name: IconName; color?: string; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
    {name === 'home' && <Path d="M3 10 12 2l9 8M5 8v13h5v-7h4v7h5V8" />}
    {name === 'scan' && <><Path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M3 12h18" /><Rect x="8" y="7" width="8" height="10" rx="1" /></>}
    {name === 'orders' && <><Path d="M5 3l2 1 2-1 3 1 3-1 2 1 2-1v18l-2-1-2 1-3-1-3 1-2-1-2 1V3Z" /><Path d="M9 8h6m-6 4h6m-6 4h4" /></>}
    {name === 'menu' && <Path d="M3 5h6a3 3 0 0 1 3 3v12a4 4 0 0 0-4-3H3V5Zm18 0h-6a3 3 0 0 0-3 3v12a4 4 0 0 1 4-3h5V5Z" />}
    {name === 'checkout' && <><Rect x="3" y="5" width="18" height="14" rx="3" /><Path d="M3 10h18m-14 5h4" /></>}
    {name === 'profile' && <><Circle cx="12" cy="7" r="4" /><Path d="M3 22v-2a9 9 0 0 1 18 0v2Z" /></>}
    {name === 'switch-branch' && <Path d="M4 8h15m-4-4 4 4-4 4m5 4H5m4-4-4 4 4 4" />}
    {name === 'settings' && <><Path d="m9 3 1-1h4l1 3 3 1 3 1v4l-2 2v3l-2 3h-3l-2 3-3-2-3-1-1-3-3-2 1-4 3-1 1-3Z" /><Circle cx="12" cy="12" r="3" /></>}
  </Svg>;
}
const tabs: { label: string; path: string; href: Href; icon: IconName; permission?: Permission }[] = [
  { label: 'Home', path: '/dashboard', href: '/(dashboard)/dashboard', icon: 'home' },
  { label: 'Menu', path: '/menu', href: '/(pos)/menu', icon: 'menu', permission: PERMISSIONS.VIEW_MENU },
  { label: 'Checkout', path: '/billing', href: '/(pos)/billing', icon: 'checkout', permission: PERMISSIONS.VIEW_BILLS },
  { label: 'Orders', path: '/orders', href: '/(pos)/orders', icon: 'orders', permission: PERMISSIONS.VIEW_ORDERS },
  { label: 'Profile', path: '/profile', href: '/(dashboard)/profile', icon: 'profile' },
];
export default function StaffNavigation({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { hasPermission } = useRole();
  const [keyboardVisible, setKeyboardVisible] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return <View style={styles.shell}>
    <View style={styles.content}>{children}</View>
    {!keyboardVisible && <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10), paddingLeft: insets.left, paddingRight: insets.right }]}>
      <View style={styles.tabRow}>
      {tabs.filter(tab => !tab.permission || hasPermission(tab.permission)).map(tab => {
        const active = pathname === tab.path || pathname.startsWith(`${tab.path}/`) || (tab.icon === 'profile' && pathname === '/settings');
        const color = active ? appearance.gold : appearance.muted;
        return <Pressable key={tab.path} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected: active }}
          onPress={() => {
            if (pathname === tab.path) return;
            if (active) router.dismissTo(tab.href);
            else router.navigate(tab.href);
          }}
          style={({ pressed }) => [styles.tab, pressed && { opacity: 0.6 }]}>
          <View style={[styles.iconWrap, active && styles.activeIcon]}><StaffIcon name={tab.icon} color={color} size={23} /></View><Text style={[styles.label, { color }]}>{tab.label}</Text>
        </Pressable>;
      })}
      </View>
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  shell: { flex: 1, backgroundColor: appearance.background }, content: { flex: 1 },
  bar: { alignItems: 'center', backgroundColor: appearance.surface, borderTopWidth: 1, borderTopColor: appearance.border, paddingTop: 5 },
  tabRow: { flexDirection: 'row', width: '100%', maxWidth: 760 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 52, gap: 5 },
  iconWrap: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12 },
  activeIcon: { backgroundColor: appearance.surfaceRaised },
  label: { fontSize: 11, fontWeight: '600', letterSpacing: 0.3 },
});
