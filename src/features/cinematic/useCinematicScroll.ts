import { useState } from "react";
import { type LayoutChangeEvent } from "react-native";
import {
  Extrapolation, interpolate, useAnimatedReaction, useAnimatedScrollHandler, useDerivedValue, useSharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

export function useCinematicScroll(runway: number) {
  const offset = useSharedValue(0);
  const viewport = useSharedValue(0);
  const frame = useSharedValue({ top: 0, height: 0 });
  const mediaHeight = useSharedValue(0);
  const [visible, setVisible] = useState(false);
  const onScroll = useAnimatedScrollHandler(event => {
    offset.value = event.contentOffset.y;
    viewport.value = event.layoutMeasurement.height;
  });
  const progress = useDerivedValue(() => runway > 0 && frame.value.height > 0
    ? interpolate(offset.value - frame.value.top, [0, runway], [0, 1], Extrapolation.CLAMP) : 0);
  useAnimatedReaction(() => {
    const top = frame.value.top + progress.value * runway - offset.value;
    return progress.value > 0.14 && top < viewport.value - 24 && top + mediaHeight.value > 24;
  }, (next, previous) => {
    if (next !== previous) scheduleOnRN(setVisible, next);
  });
  function onSceneLayout(event: LayoutChangeEvent) {
    const { y, height } = event.nativeEvent.layout;
    frame.set({ top: y, height: height - runway });
  }

  function onMediaLayout(event: LayoutChangeEvent) {
    mediaHeight.set(event.nativeEvent.layout.height);
  }

  return { onScroll, onSceneLayout, onMediaLayout, progress, visible, runway };
}

export type CinematicScroll = ReturnType<typeof useCinematicScroll>;
