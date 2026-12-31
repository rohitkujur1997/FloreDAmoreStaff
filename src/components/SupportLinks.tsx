import { appearance, fontSize } from '@/src/constants/appearance';
import { Alert, Linking, Pressable, Text, View } from 'react-native';

const privacyUrl = process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL;
const supportEmail = process.env.EXPO_PUBLIC_SUPPORT_EMAIL || 'kujur.rohitgadget95@gmail.com';

export function SupportLinks() {
  async function open(url: string) {
    try { await Linking.openURL(url); }
    catch { Alert.alert('Unable to open link', 'Please try again when your browser or email app is available.'); }
  }
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16, marginTop: 16 }}>
    {privacyUrl?.startsWith('https://') && <Pressable accessibilityRole="link" onPress={() => void open(privacyUrl)} style={{ minHeight: 48, justifyContent: 'center' }}><Text style={{ color: appearance.accent, fontSize: fontSize.detail }}>Privacy policy</Text></Pressable>}
    {supportEmail && <Pressable accessibilityRole="link" onPress={() => void open(`mailto:${supportEmail}`)} style={{ minHeight: 48, justifyContent: 'center' }}><Text style={{ color: appearance.accent, fontSize: fontSize.detail }}>Contact support</Text></Pressable>}
  </View>;
}
