import { appearance } from '@/src/constants/appearance';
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
  message = "Preparing staff application...",
}: LoadingScreenProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.brand}>FLORE D’AMORE</Text>

      <ActivityIndicator
        size="large"
        color="#C99A43"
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

  brand: {
    color: appearance.cream,
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: 3,
  },

  loader: {
    marginTop: 28,
  },

  message: {
    color: "#CBBFAE",
    fontSize: 14,
    marginTop: 16,
    textAlign: "center",
  },
});