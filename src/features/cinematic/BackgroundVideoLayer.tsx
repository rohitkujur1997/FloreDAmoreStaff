import { useEvent } from "expo";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { interpolate, type SharedValue, useAnimatedStyle } from "react-native-reanimated";
import { useVideoPlayer, VideoView } from "expo-video";

export default function BackgroundVideoLayer({ uri, overlay, progress }: {
  uri: string; overlay: number; progress: SharedValue<number>;
}) {
  const [firstFrame, setFirstFrame] = useState(false);
  const player = useVideoPlayer(uri, player => {
    player.muted = true;
    player.loop = true;
    player.play();
  });
  const { status } = useEvent(player, "statusChange", { status: player.status });
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    if (firstFrame) return;
    const timer = setTimeout(() => setTimedOut(true), 12000);
    return () => clearTimeout(timer);
  }, [firstFrame]);
  useEffect(() => {
    if (timedOut || status === "error") player.pause();
  }, [player, status, timedOut]);
  const fade = useAnimatedStyle(() => ({
    opacity: firstFrame && !timedOut && status !== "error" ? interpolate(progress.value, [0.14, 0.5, 1], [0, 1, 1]) : 0,
  }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fade]}>
    <VideoView player={player} style={StyleSheet.absoluteFill} surfaceType="textureView" contentFit="cover"
      nativeControls={false} onFirstFrameRender={() => setFirstFrame(true)} />
    <View style={[StyleSheet.absoluteFill, { backgroundColor: "#000", opacity: overlay }]} />
  </Animated.View>;
}
