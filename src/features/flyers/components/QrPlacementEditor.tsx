import { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { StaffIcon } from "@/src/components/navigation/StaffNavigation";
import { appearance, controls, layout, radius, space, textStyles } from "@/src/constants/appearance";
import type { FlyerTemplate, QrPlacement } from "../flyer-template.types";
import { moveQr, resizeQr } from "../placement";

interface Props {
  template: FlyerTemplate;
  placement: QrPlacement;
  onChange: (placement: QrPlacement) => void;
}

const step = 0.025;
const handle = 24;
const directions = { left: [-step, 0], right: [step, 0], up: [0, -step], down: [0, step] } as const;

export default function QrPlacementEditor({ template, placement, onChange }: Props) {
  const [width, setWidth] = useState(0);
  const aspect = template.imageWidth / template.imageHeight;
  const current = useSharedValue(placement);
  const start = useSharedValue(placement);
  useEffect(() => {
    current.set(placement);
  }, [placement, current]);

  // Commit only after release. The form and PDF preview stay off the drag path.
  const pan = Gesture.Pan()
    .minDistance(1)
    .onBegin(() => {
      start.set(current.get());
    })
    .onUpdate(({ translationX, translationY }) => {
      current.set(moveQr(start.get(), translationX / width, (translationY * aspect) / width, aspect));
    })
    .onEnd((_, success) => {
      if (success) scheduleOnRN(onChange, current.get());
      else current.set(start.get());
    });
  const resize = Gesture.Pan()
    .minDistance(1)
    .onBegin(() => {
      start.set(current.get());
    })
    .onUpdate(({ translationX, translationY }) => {
      const delta = Math.abs(translationX) > Math.abs(translationY) ? translationX : translationY;
      current.set(resizeQr(start.get(), delta / width, aspect));
    })
    .onEnd((_, success) => {
      if (success) scheduleOnRN(onChange, current.get());
      else current.set(start.get());
    });

  const frame = useAnimatedStyle(() => {
    const { x, y, size } = current.get();
    return {
      width: size * width,
      height: size * width,
      transform: [{ translateX: x * width }, { translateY: (y * width) / aspect }],
    };
  });
  const corner = useAnimatedStyle(() => {
    const { x, y, size } = current.get();
    return {
      transform: [
        { translateX: Math.min(width - handle, (x + size) * width - handle / 2) },
        { translateY: Math.min(width / aspect - handle, (y / aspect + size) * width - handle / 2) },
      ],
    };
  });

  return (
    <View style={styles.group}>
      <Text style={textStyles.detail}>
        Drag the square to place the QR code. Drag the gold corner to resize it.
      </Text>
      <View
        style={[styles.editor, { aspectRatio: aspect }]}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      >
        <Image source={{ uri: template.imageUri }} resizeMode="stretch" style={StyleSheet.absoluteFill} />
        {width > 0 && (
          <>
            <GestureDetector gesture={pan}>
              <Animated.View
                style={[styles.selection, frame]}
                accessible
                accessibilityLabel="QR code position"
                accessibilityActions={Object.keys(directions).map((name) => ({
                  name,
                  label: `Move ${name}`,
                }))}
                onAccessibilityAction={({ nativeEvent }) => {
                  const direction = directions[nativeEvent.actionName as keyof typeof directions];
                  if (direction) onChange(moveQr(placement, direction[0], direction[1], aspect));
                }}
              />
            </GestureDetector>
            <GestureDetector gesture={resize}>
              <Animated.View style={[styles.handle, corner]} hitSlop={space.xs} />
            </GestureDetector>
          </>
        )}
      </View>
      <View style={styles.row}>
        <Text style={textStyles.body}>QR size</Text>
        <View style={styles.buttons}>
          {([-1, 1] as const).map((sign) => {
            const next = resizeQr(placement, step * sign, aspect);
            const disabled = next.size === placement.size;
            return (
              <View key={sign} style={styles.buttons}>
                {sign > 0 && <Text style={textStyles.amount}>{Math.round(placement.size * 100)}%</Text>}
                <Pressable
                  accessibilityRole="button"
                  disabled={disabled}
                  accessibilityState={{ disabled }}
                  accessibilityLabel={sign > 0 ? "Enlarge QR code" : "Shrink QR code"}
                  style={({ pressed }) => [styles.button, (disabled || pressed) && controls.pressed]}
                  onPress={() => onChange(next)}
                >
                  <StaffIcon name={sign > 0 ? "add" : "remove"} size={20} />
                </Pressable>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.md },
  editor: { width: "100%", backgroundColor: appearance.background, overflow: "hidden" },
  selection: {
    position: "absolute",
    left: 0,
    top: 0,
    borderWidth: 2,
    borderColor: appearance.accent,
    backgroundColor: appearance.selection,
  },
  handle: {
    position: "absolute",
    left: 0,
    top: 0,
    width: handle,
    height: handle,
    borderRadius: radius.control,
    backgroundColor: appearance.accent,
    borderWidth: 2,
    borderColor: appearance.background,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: space.sm,
  },
  buttons: { flexDirection: "row", alignItems: "center", gap: space.md },
  button: {
    width: layout.target,
    height: layout.target,
    borderRadius: radius.control,
    backgroundColor: appearance.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
  },
});
