import { Image } from "expo-image";
import { useState } from "react";
import { Modal, Pressable, Switch, Text, View } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Field, FormButton, writeError } from "@/src/components/forms/EditorForm";
import { appearance, radius, fontSize } from "@/src/constants/appearance";
import { CinematicProductScroll, ScrollAnimatedTypography, useCinematicRunway } from "../cinematic/CinematicProductScroll";
import { ingredientLimit, presets, type Presentation } from "../cinematic/presentation";
import { useCinematicScroll } from "../cinematic/useCinematicScroll";
import { newIngredient, prepareCinematic, type CinematicDraft, type IngredientDraft } from "./cinematic-draft";

const layerFields = [
  ["x", "Horizontal position (0–100%)"],
  ["y", "Vertical position (0–100%)"],
  ["scale", "Size (25–200%)"],
  ["depth", "Depth (−100 behind, +100 in front)"],
  ["rotation", "Rotation (−180–180°)"],
] as const;

export default function CinematicEditor({ draft, onChange, name, description, photo, video, saving }: {
  draft: CinematicDraft;
  onChange: (draft: CinematicDraft) => void;
  name: string;
  description: string;
  photo: string | null;
  video: string | null;
  saving: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<Presentation>();
  const [error, setError] = useState("");
  const update = (patch: Partial<CinematicDraft>) => {
    setError("");
    onChange({ ...draft, ...patch });
  };
  const updateIngredient = (index: number, key: keyof IngredientDraft, value: string) =>
    update({ ingredients: draft.ingredients.map((layer, i) => i === index ? { ...layer, [key]: value } : layer) });
  const urlProps = { keyboardType: "url" as const, autoCapitalize: "none" as const, autoCorrect: false, maxLength: 2048, editable: !saving };

  return <View style={{ padding: 16, borderRadius: radius.panel, gap: 12, backgroundColor: appearance.surface }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(value => !value)} style={{ minHeight: 44, justifyContent: "center" }}>
      <Text style={{ color: appearance.accent, fontSize: fontSize.body, fontWeight: "700" }}>Cinematic Presentation</Text>
    </Pressable>
    {open && <>
      <Toggle label="Enable cinematic scrolling" value={draft.enabled} onChange={enabled => update({ enabled })} disabled={saving} />
      <Text style={{ color: appearance.muted }}>The preview starts with the Photo URL entered above. Scroll to see the product and ingredients move.</Text>
      <Field label="Transparent product image URL" value={draft.productUrl} onChangeText={productUrl => update({ productUrl })} {...urlProps} />
      <Field label="Background video URL override" value={draft.videoUrl} onChangeText={videoUrl => update({ videoUrl })} {...urlProps} />
      <Toggle label="Use the existing dish video as a background when there’s no override" value={draft.useDishVideo}
        onChange={useDishVideo => update({ useDishVideo })} disabled={saving} />
      <Field label="Video overlay (0–100%)" value={draft.overlay} onChangeText={overlay => update({ overlay })} keyboardType="decimal-pad" editable={!saving} />
      <Field label="Start colour (#RRGGBB, optional)" value={draft.startColor} onChangeText={startColor => update({ startColor })} maxLength={7} editable={!saving} />
      <Field label="End colour (#RRGGBB)" value={draft.endColor} onChangeText={endColor => update({ endColor })} maxLength={7} editable={!saving} />
      <Text style={{ color: appearance.text }}>Motion preset</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {presets.map(preset => <Pressable key={preset} accessibilityRole="radio" accessibilityState={{ checked: draft.preset === preset }}
          disabled={saving} onPress={() => update({ preset })}
          style={{ padding: 12, minHeight: 44, borderRadius: radius.control, backgroundColor: draft.preset === preset ? appearance.accent : appearance.surfaceRaised }}>
          <Text style={{ color: draft.preset === preset ? appearance.onAccent : appearance.text, textTransform: "capitalize" }}>{preset}</Text>
        </Pressable>)}
      </View>
      <Field label="Animation intensity (0–100%)" value={draft.intensity} onChangeText={intensity => update({ intensity })} keyboardType="decimal-pad" editable={!saving} />
      {draft.ingredients.map((layer, index) => <View key={index} style={{ gap: 10, padding: 12, borderRadius: radius.control, backgroundColor: appearance.surfaceRaised }}>
        <Field label={`Ingredient ${index + 1} image URL`} value={layer.url} onChangeText={value => updateIngredient(index, "url", value)} {...urlProps} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {layerFields.map(([field, label]) => <View key={field} style={{ flexGrow: 1, width: "44%" }}>
            <Field label={label} value={layer[field]} onChangeText={value => updateIngredient(index, field, value)} editable={!saving} />
          </View>)}
        </View>
        <FormButton secondary label={`Remove ingredient ${index + 1}`} disabled={saving}
          onPress={() => update({ ingredients: draft.ingredients.filter((_, i) => i !== index) })} />
      </View>)}
      {draft.ingredients.length < ingredientLimit && <FormButton secondary label="Add ingredient" disabled={saving}
        onPress={() => update({ ingredients: [...draft.ingredients, newIngredient(draft.ingredients.length)] })} />}
      {!!error && <Text accessibilityRole="alert" style={{ color: appearance.error }}>{error}</Text>}
      <FormButton secondary label="Open scroll preview" disabled={saving} onPress={() => {
        try {
          setPreview(prepareCinematic(draft));
          setError("");
        } catch (error) {
          setError(writeError(error));
        }
      }} />
    </>}
    {preview && <ScrollPreview config={preview} name={name} description={description} photo={photo} video={video} onClose={() => setPreview(undefined)} />}
  </View>;
}

function ScrollPreview({ config, name, description, photo, video, onClose }: {
  config: Presentation; name: string; description: string; photo: string | null; video: string | null; onClose: () => void;
}) {
  const reduced = useReducedMotion();
  const runway = useCinematicRunway();
  const animate = config.enabled && !reduced;
  const scroll = useCinematicScroll(animate ? runway : 0);
  const [photoFailed, setPhotoFailed] = useState(false);
  const poster = <View style={{ width: "100%", aspectRatio: 1.6, alignItems: "center", justifyContent: "center", backgroundColor: appearance.surface }}>
    {photo && !photoFailed ? <Image source={photo} style={{ width: "100%", height: "100%" }} cachePolicy="memory-disk" contentFit="cover"
      accessibilityLabel={name} onError={() => setPhotoFailed(true)} /> : <Text style={{ color: appearance.text }}>Photo unavailable</Text>}
  </View>;
  const text = <View style={{ gap: 8, paddingVertical: 18 }}>
    <Text accessibilityRole="header" style={{ color: appearance.text, fontSize: fontSize.title }}>{name || "Dish preview"}</Text>
    {!!description && <Text style={{ color: appearance.muted }}>{description}</Text>}
  </View>;
  return <Modal animationType={reduced ? "fade" : "slide"} onRequestClose={onClose}>
    <SafeAreaView style={{ flex: 1, backgroundColor: appearance.background, padding: 20, gap: 12 }}>
      <FormButton secondary label="Close preview" onPress={onClose} />
      <Animated.ScrollView onScroll={scroll.onScroll} scrollEventThrottle={16} contentContainerStyle={{ gap: 16, paddingBottom: 40 }}>
        <Text style={{ color: appearance.accent }}>Scroll down, then back up to reverse the scene.</Text>
        {animate ? <CinematicProductScroll scroll={scroll} config={config} normalPhoto={poster} name={name} description={description} dishVideo={video}
          themeColor={appearance.background} active /> : poster}
        <ScrollAnimatedTypography scroll={scroll}>{text}</ScrollAnimatedTypography>
      </Animated.ScrollView>
    </SafeAreaView>
  </Modal>;
}

function Toggle({ label, value, onChange, disabled }: {
  label: string; value: boolean; onChange: (value: boolean) => void; disabled: boolean;
}) {
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
    <Text style={{ color: appearance.text, flex: 1 }}>{label}</Text>
    <Switch accessibilityLabel={label} value={value} onValueChange={onChange} disabled={disabled} />
  </View>;
}
