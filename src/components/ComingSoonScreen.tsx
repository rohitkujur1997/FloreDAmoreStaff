import { appearance } from '@/src/constants/appearance';
import { router } from "expo-router";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  SafeAreaView,
} from "react-native-safe-area-context";

interface ComingSoonScreenProps {
  title: string;
  description: string;
}

export default function ComingSoonScreen({
  title,
  description,
}: ComingSoonScreenProps) {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.container}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>

        <View style={styles.card}>
          <Text style={styles.label}>
            FLORE D’AMORE
          </Text>

          <Text style={styles.title}>{title}</Text>

          <Text style={styles.description}>
            {description}
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: appearance.background,
  },

  container: {
    flex: 1,
    padding: 22,
  },

  backButton: {
    alignSelf: "flex-start",
    paddingVertical: 12,
  },

  backText: {
    color: appearance.accent,
    fontSize: 16,
    fontWeight: "700",
  },

  card: {
    flex: 1,
    justifyContent: "center",
  },

  label: {
    color: appearance.accent,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2.3,
  },

  title: {
      fontFamily: appearance.displayFont,
    color: appearance.text,
    fontSize: 30,
    fontWeight: '400',
    marginTop: 10,
  },

  description: {
    color: appearance.muted,
    fontSize: 15,
    lineHeight: 23,
    marginTop: 12,
  },
});