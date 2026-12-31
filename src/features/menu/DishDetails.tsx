import { useReducedMotion } from "react-native-reanimated";
import { Image } from "expo-image";
import { useState } from "react";
import { Alert, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { CafeMark } from "@/src/components/CafeMark";
import { WorkspaceHeader } from "@/src/components/WorkspaceHeader";
import { appearance, controls, radius, space, textStyles, fontSize } from "@/src/constants/appearance";
import type { OrderItem } from "@/src/features/orders/order.types";
import type { MenuItem } from "./menu.types";
import { normalizeMenuMediaUrl } from "./menu.validation";

export function DishPhoto({ item, style, decorative = false }: {
  item: Pick<MenuItem, "name" | "imageUrl">; style?: StyleProp<ViewStyle>; decorative?: boolean;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const photo = item.imageUrl?.trim();
  return (
    <View style={[styles.photoFrame, style]}>
      {photo && photo !== failedUrl ? (
        <Image
          source={photo}
          cachePolicy="disk"
          recyclingKey={photo}
          contentFit="cover"
          accessibilityLabel={decorative ? undefined : `Photo of ${item.name}`}
          accessible={!decorative}
          style={StyleSheet.absoluteFill}
          onError={() => setFailedUrl(photo)}
        />
      ) : <CafeMark size={42} />}
    </View>
  );
}

export function DishAvailability({ available }: { available: boolean }) {
  return (
    <View style={styles.availability}>
      <Text style={[styles.availabilityLabel, !available && styles.unavailableLabel]}>
        {available ? "Available" : "Unavailable"}
      </Text>
    </View>
  );
}

type DishDetailsItem = Pick<MenuItem, "name" | "price" | "imageUrl" | "description" | "videoUrl"> & {
  available?: boolean;
  popular?: boolean;
  gifUrl?: string | null;
};

export function DishDetails({ item, category, orderLine, descriptionFallback, onClose }: {
  item: DishDetailsItem;
  category?: string;
  orderLine?: Pick<OrderItem, "quantity" | "lineTotal" | "notes">;
  descriptionFallback?: string;
  onClose: () => void;
}) {
  const reduced = useReducedMotion();
  const [showGif, setShowGif] = useState(false);
  let videoUrl: string | null = null;
  try {
    videoUrl = normalizeMenuMediaUrl(item.videoUrl, "Video URL");
  } catch {
    // Legacy invalid URLs do not produce a playback link.
  }

  return (
    <Modal animationType={reduced ? "fade" : "slide"} presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaProvider style={styles.screen}>
        <SafeAreaView style={[styles.screen, styles.safeContent]}>
          <View style={styles.page}>
            <WorkspaceHeader title="Dish details" onBack={onClose} />
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
              {(showGif ? item.gifUrl?.trim() : item.imageUrl?.trim()) ? (
                <DishPhoto item={{ name: item.name, imageUrl: showGif ? item.gifUrl ?? null : item.imageUrl }} style={styles.hero} />
              ) : null}
              <View style={styles.summary}>
                {category ? <Text style={styles.category}>{category}</Text> : null}
                {item.popular && <Text style={styles.category}>Popular</Text>}
                <Text accessibilityRole="header" style={styles.title}>{item.name}</Text>
                <View style={styles.meta}>
                  <Text style={styles.price}>₹{item.price.toFixed(2)}{orderLine ? " each" : ""}</Text>
                  {typeof item.available === "boolean" && <DishAvailability available={item.available} />}
                </View>
                {orderLine && (
                  <View style={styles.orderLine}>
                    <Text style={styles.category}>Quantity {orderLine.quantity}</Text>
                    <Text style={styles.price}>₹{orderLine.lineTotal.toFixed(2)} total</Text>
                  </View>
                )}
              </View>
              {orderLine?.notes && (
                <View style={styles.descriptionPanel}>
                  <Text accessibilityRole="header" style={styles.sectionTitle}>Order notes</Text>
                  <Text style={styles.description} selectable>{orderLine.notes}</Text>
                </View>
              )}
              <View style={styles.descriptionPanel}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>
                  {orderLine ? "Current menu description" : "About this dish"}
                </Text>
                <Text style={styles.description} selectable>
                  {item.description?.trim() || descriptionFallback || "No description has been added yet."}
                </Text>
                {item.gifUrl ? (
                  <Pressable accessibilityRole="button" accessibilityState={{ selected: showGif }}
                    onPress={() => setShowGif(visible => !visible)} style={styles.video}>
                    <Text style={styles.videoText}>{showGif ? "Hide animation" : "See animation"}</Text>
                  </Pressable>
                ) : null}
                {videoUrl ? (
                  <Pressable
                    accessibilityRole="link"
                    onPress={() => void Linking.openURL(videoUrl).catch(() => Alert.alert("Unable to open dish video"))}
                    style={styles.video}
                  >
                    <Text style={styles.videoText}>Watch dish video</Text>
                  </Pressable>
                ) : null}
              </View>
            </ScrollView>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: appearance.background },
  safeContent: { paddingTop: 8 },
  page: { flex: 1, width: "100%", maxWidth: 760, paddingHorizontal: 20, alignSelf: "center" },
  scroll: { gap: 14, paddingBottom: 20 },
  photoFrame: { alignItems: "center", justifyContent: "center", backgroundColor: appearance.surfaceRaised, overflow: "hidden" },
  hero: { width: "100%", maxWidth: 510, aspectRatio: 3 / 2, alignSelf: "center", borderRadius: radius.panel },
  summary: { gap: space.sm, paddingVertical: space.sm },
  category: { color: appearance.muted, fontSize: fontSize.caption, fontWeight: "700" },
  title: textStyles.title,
  meta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10, marginTop: 4 },
  orderLine: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "space-between", gap: 8, paddingTop: 8 },
  price: { color: appearance.accent, fontSize: fontSize.item, fontWeight: "700", fontVariant: ["tabular-nums"] },
  availability: { alignSelf: "center" },
  availabilityLabel: { color: appearance.success, fontSize: fontSize.caption, fontWeight: "600" },
  unavailableLabel: { color: appearance.error },
  descriptionPanel: { ...controls.divider, paddingVertical: space.md, gap: space.sm },
  sectionTitle: { color: appearance.text, fontSize: fontSize.body, fontWeight: "700" },
  description: { color: appearance.muted, fontSize: fontSize.detail, lineHeight: 23 },
  video: { justifyContent: "center", minHeight: 44, alignSelf: "flex-start" },
  videoText: { color: appearance.accent, fontSize: fontSize.detail, fontWeight: "700" },
});
