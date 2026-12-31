import { appearance, textStyles, fontSize } from '@/src/constants/appearance';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from "react-native";

interface LoadingScreenProps {
  message?: string;
}

export default function LoadingScreen({
  message = "Opening the café…",
}: LoadingScreenProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.brand}>Flore D’Amore</Text>

      <ActivityIndicator
        size="large"
        color={appearance.accent}
        style={styles.loader}
      />

      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: appearance.background,
    padding: 24,
  },

  brand: textStyles.title,

  loader: {
    marginTop: 28,
  },

  message: {
    color: appearance.muted,
    fontSize: fontSize.detail,
    marginTop: 16,
    textAlign: "center",
  },
});