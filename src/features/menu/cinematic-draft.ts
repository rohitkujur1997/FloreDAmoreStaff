import { defaultPresentation, hexColor, remoteMedia, type Ingredient, type Presentation } from "../cinematic/presentation";

export type IngredientDraft = { [Key in keyof Ingredient]: string };
export type CinematicDraft = Omit<Presentation, "productUrl" | "videoUrl" | "startColor" | "intensity" | "overlay" | "ingredients"> & {
  productUrl: string;
  videoUrl: string;
  startColor: string;
  intensity: string;
  overlay: string;
  ingredients: IngredientDraft[];
};

const percent = (value: number) => String(Number((value * 100).toFixed(3)));

export function makeDraft(config: Presentation = defaultPresentation): CinematicDraft {
  return {
    ...config, productUrl: config.productUrl ?? "", videoUrl: config.videoUrl ?? "",
    startColor: config.startColor ?? "", intensity: percent(config.intensity), overlay: percent(config.overlay),
    ingredients: config.ingredients.map(layer => ({
      url: layer.url, x: percent(layer.x), y: percent(layer.y), scale: percent(layer.scale),
      depth: percent(layer.depth), rotation: String(layer.rotation),
    })),
  };
}

export function newIngredient(index: number): IngredientDraft {
  return { url: "", x: index % 2 ? "76" : "24", y: String(25 + Math.floor(index / 2) * 24),
    scale: "100", depth: index % 2 ? "50" : "-40", rotation: index % 2 ? "12" : "-12" };
}

export function prepareCinematic(draft: CinematicDraft): Presentation {
  function number(text: string, label: string, min: number, max: number) {
    const value = Number(text);
    if (!text.trim() || !Number.isFinite(value) || value < min || value > max) throw new Error(`${label} must be between ${min} and ${max}.`);
    return value;
  }
  function media(value: string, label: string) {
    const url = remoteMedia(value.trim());
    if (value.trim() && !url) throw new Error(`Enter a public HTTPS ${label} URL without credentials.`);
    return url;
  }
  const startColor = hexColor(draft.startColor.trim());
  const endColor = hexColor(draft.endColor.trim());
  if ((draft.startColor.trim() && !startColor) || !endColor) throw new Error("Enter colours as #RRGGBB.");
  return {
    ...draft, startColor, endColor,
    productUrl: media(draft.productUrl, "product image"), videoUrl: media(draft.videoUrl, "background video"),
    overlay: number(draft.overlay, "Video overlay", 0, 100) / 100,
    intensity: number(draft.intensity, "Intensity", 0, 100) / 100,
    ingredients: draft.ingredients.flatMap(layer => {
      const url = media(layer.url, "ingredient image");
      return url ? [{
        url, x: number(layer.x, "Horizontal position", 0, 100) / 100,
        y: number(layer.y, "Vertical position", 0, 100) / 100,
        scale: number(layer.scale, "Scale", 25, 200) / 100,
        depth: number(layer.depth, "Depth", -100, 100) / 100,
        rotation: number(layer.rotation, "Rotation", -180, 180),
      }] : [];
    }),
  };
}
