import { appearance, radius, fontSize } from "@/src/constants/appearance";
import { requireOptionalNativeModule } from "expo";
import { Image } from "expo-image";
import { type ReactNode, useEffect, useState } from "react";
import { AppState, Platform, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { interpolate, interpolateColor, type SharedValue, useAnimatedStyle } from "react-native-reanimated";
import { backgroundVideo, type Ingredient, type Presentation } from "./presentation";
import type { CinematicScroll } from "./useCinematicScroll";

const Video = Platform.OS === "web" || requireOptionalNativeModule("ExpoVideo")
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- Allow the photo scene on older native development clients.
  ? (require("./BackgroundVideoLayer") as typeof import("./BackgroundVideoLayer")).default : null;

export function useCinematicRunway() {
  const { height } = useWindowDimensions();
  return Math.round(Math.min(600, height * 0.62));
}

export function CinematicProductScroll({ scroll, config, normalPhoto, dishVideo, themeColor, active, name, description, suspended = false }: {
  scroll: CinematicScroll;
  config: Presentation;
  normalPhoto: ReactNode;
  dishVideo: string | null;
  themeColor: string;
  active: boolean;
  name: string;
  description: string;
  suspended?: boolean;
}) {
  const { progress, runway, visible, onSceneLayout, onMediaLayout } = scroll;
  const { height: windowHeight } = useWindowDimensions();
  const [running, setRunning] = useState(AppState.currentState !== "background" && AppState.currentState !== "inactive");
  const [loadedCutout, setLoadedCutout] = useState<string>();
  const [failedCutout, setFailedCutout] = useState<string>();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const cutout = config.productUrl && config.productUrl !== failedCutout ? config.productUrl : null;
  const ready = !!cutout && cutout === loadedCutout;
  const uri = backgroundVideo(config, dishVideo);
  const intensity = config.intensity * (config.preset === "gentle" ? 0.5 : 1);
  const spread = config.preset === "spread" ? 1.25 : 1;

  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => setRunning(state === "active"));
    return () => subscription.remove();
  }, []);
  const pin = useAnimatedStyle(() => ({ transform: [{ translateY: progress.value * runway }] }));
  const background = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 0.18, 0.85], [themeColor, config.startColor ?? themeColor, config.endColor]),
  }));
  const poster = useAnimatedStyle(() => {
    const p = suspended ? 0 : progress.value;
    return {
      opacity: ready ? interpolate(p, [0.08, 0.62, 1], [1, 0, 0]) : 1,
      transform: [
        { translateY: p * -size.height * 0.06 * intensity },
        { scale: 1 - p * intensity * (ready ? 0.08 : 0.28) },
        { rotate: `${p * intensity * -3}deg` },
      ],
    };
  });
  const product = useAnimatedStyle(() => ({
    opacity: ready ? interpolate(progress.value, [0.12, 0.68, 1], [0, 1, 1]) : 0,
    transform: [
      { translateX: progress.value * size.width * 0.025 * intensity },
      { translateY: progress.value * size.height * -0.05 * intensity },
      { scale: interpolate(progress.value, [0, 0.75, 1], [0.9, 1 + 0.06 * intensity, 1]) },
      { rotate: `${progress.value * intensity * -8}deg` },
    ],
  }));

  return <View onLayout={onSceneLayout} style={{ paddingBottom: runway }}>
    <Animated.View style={[styles.scene, { minHeight: windowHeight * 0.9 }, background, pin]}>
      <View onLayout={event => {
        onMediaLayout(event);
        const { width, height } = event.nativeEvent.layout;
        setSize(current => current.width === width && current.height === height ? current : { width, height });
      }} style={styles.scene}>
        {!suspended && uri && Video && active && running && visible && <Video key={uri} uri={uri} overlay={config.overlay} progress={progress} />}
        {!suspended && config.ingredients.map((ingredient, index) => ingredient.depth < 0 &&
          <AnimatedIngredientLayer key={index} {...{ ingredient, progress, intensity, spread, size }} />)}
        <Animated.View style={poster}>{normalPhoto}</Animated.View>
        {!suspended && cutout && <Animated.View pointerEvents="none" style={[styles.cutout, product]}>
          <Image source={cutout} recyclingKey={cutout} cachePolicy="memory-disk" style={StyleSheet.absoluteFill} contentFit="contain"
            onLoad={() => setLoadedCutout(cutout)} onError={() => setFailedCutout(cutout)} />
        </Animated.View>}
        {!suspended && config.ingredients.map((ingredient, index) => ingredient.depth >= 0 &&
          <AnimatedIngredientLayer key={index} {...{ ingredient, progress, intensity, spread, size }} />)}
      </View>
      <SceneCaption name={name} description={description} progress={progress} />
    </Animated.View>
  </View>;
}

function SceneCaption({ name, description, progress }: {
  name: string; description: string; progress: SharedValue<number>;
}) {
  const cue = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.24, 1], [1, 0, 0]) }));
  const copy = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.18, 0.58, 1], [0, 1, 1]),
    transform: [{ translateY: (1 - progress.value) * 16 }],
  }));
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.caption}>
    <Animated.Text style={[styles.cue, cue]}>Scroll to explore ↓</Animated.Text>
    <Animated.View style={[styles.copy, copy]}>
      <Text style={styles.title} numberOfLines={2}>{name}</Text>
      {!!description && <Text style={styles.description} numberOfLines={3}>{description}</Text>}
    </Animated.View>
  </View>;
}

function AnimatedIngredientLayer({ ingredient, progress, intensity, spread, size }: {
  ingredient: Ingredient; progress: SharedValue<number>; intensity: number; spread: number;
  size: { width: number; height: number };
}) {
  const delay = 0.28 + (ingredient.depth + 1) * 0.1;
  const style = useAnimatedStyle(() => {
    const reveal = interpolate(progress.value, [delay, delay + 0.32, 1], [0, 1, 1]);
    const travel = (1 - reveal) * intensity * spread;
    return {
      opacity: reveal,
      transform: [
        { translateX: (0.5 - ingredient.x) * size.width * travel },
        { translateY: (0.5 - ingredient.y) * size.height * travel + progress.value * ingredient.depth * size.height * -0.1 * intensity },
        { scale: ingredient.scale * (1 - travel * 0.4) },
        { rotate: `${ingredient.rotation * reveal + ingredient.depth * travel * 45}deg` },
      ],
    };
  });
  return <Animated.View pointerEvents="none" style={[styles.ingredient, {
    left: `${ingredient.x * 100 - 10}%`, top: `${ingredient.y * 100 - 10}%`,
  }, style]}>
    <Image source={ingredient.url} cachePolicy="memory-disk" style={StyleSheet.absoluteFill} contentFit="contain" />
  </Animated.View>;
}

export function ScrollAnimatedTypography({ scroll, children }: { scroll: CinematicScroll; children: ReactNode }) {
  const { progress, runway } = scroll;
  const style = useAnimatedStyle(() => ({
    opacity: runway ? interpolate(progress.value, [0.55, 0.98, 1], [0.8, 1, 1]) : 1,
    transform: [{ translateY: runway ? (1 - progress.value) * 24 : 0 }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  scene: { borderRadius: 24, overflow: "hidden" },
  caption: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 36 },
  cue: { color: appearance.onAccent, backgroundColor: appearance.cameraPanel, padding: 8, borderRadius: radius.small, position: "absolute", top: 28, left: 20, right: 20 },
  copy: { alignSelf: "flex-start", backgroundColor: appearance.background, borderRadius: radius.panel, padding: 16, gap: 8 },
  title: { color: appearance.text, fontSize: fontSize.title, fontFamily: appearance.displayFont },
  description: { color: appearance.text, fontSize: fontSize.body, lineHeight: 23 },
  cutout: { position: "absolute", inset: "6%" },
  ingredient: { position: "absolute", width: "20%", height: "20%" },
});
