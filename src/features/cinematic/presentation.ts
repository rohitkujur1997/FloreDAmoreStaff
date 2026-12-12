export const presets = ["gentle", "lift", "spread"] as const;
export const ingredientLimit = 3;
export type Preset = typeof presets[number];

export interface Ingredient {
  url: string;
  x: number;
  y: number;
  scale: number;
  depth: number;
  rotation: number;
}

export interface Presentation {
  version: 2;
  enabled: boolean;
  preset: Preset;
  productUrl: string | null;
  videoUrl: string | null;
  useDishVideo: boolean;
  overlay: number;
  startColor: string | null;
  endColor: string;
  intensity: number;
  ingredients: Ingredient[];
}

export function remoteMedia(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && url.href.length <= 2048 ? url.href : null;
  } catch {
    return null;
  }
}

export const defaultPresentation: Presentation = {
  version: 2, enabled: false, preset: "lift", productUrl: null,
  videoUrl: null, useDishVideo: false, overlay: 0.45, startColor: null,
  endColor: "#33211B", intensity: 0.65, ingredients: [],
};

export function hexColor(value: unknown): string | null {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : null;
}

function range(value: unknown, min: number, max: number, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? value : fallback;
}

export function readPresentation(value: unknown): Presentation | undefined {
  if (!value || typeof value !== "object" || !("version" in value) || value.version !== 2) return undefined;
  const data = value as Record<string, unknown>;
  const ingredients = Array.isArray(data.ingredients) ? data.ingredients.slice(0, ingredientLimit).flatMap(entry => {
    const url = remoteMedia(entry?.url);
    return url ? [{
      url, x: range(entry.x, 0, 1, 0.5), y: range(entry.y, 0, 1, 0.5),
      scale: range(entry.scale, 0.25, 2, 1), depth: range(entry.depth, -1, 1, 0),
      rotation: range(entry.rotation, -180, 180, 0),
    }] : [];
  }) : [];
  return {
    version: 2, enabled: data.enabled === true,
    preset: presets.find(preset => preset === data.preset) ?? defaultPresentation.preset,
    productUrl: remoteMedia(data.productUrl), videoUrl: remoteMedia(data.videoUrl),
    useDishVideo: data.useDishVideo === true,
    startColor: hexColor(data.startColor), endColor: hexColor(data.endColor) ?? defaultPresentation.endColor,
    intensity: range(data.intensity, 0, 1, defaultPresentation.intensity),
    overlay: range(data.overlay, 0, 1, defaultPresentation.overlay), ingredients,
  };
}

export function backgroundVideo(config: Presentation, dishVideo: string | null) {
  return config.videoUrl ?? (config.useDishVideo ? remoteMedia(dishVideo) : null);
}
