import CinematicEditor from "./CinematicEditor";
import { makeDraft, prepareCinematic, type CinematicDraft } from "./cinematic-draft";
import { appearance, radius, space, fontSize } from '@/src/constants/appearance';
import { useRef, useState } from 'react';
import { Linking, Pressable, Switch, Text, View } from 'react-native';
import { EditorForm, Field, writeError } from '@/src/components/forms/EditorForm';
import { PERMISSIONS } from '@/src/constants/permissions';
import { useRole } from '@/src/features/members/useRole';
import { Image } from 'expo-image';
import { normalizeMenuMediaUrl } from './menu.validation';
import { createMenuItem, updateMenuItem } from './menu.service';
import type { MenuCategory, MenuItem, MenuItemTaxMode } from './menu.types';

export default function MenuItemEditor({ item, categories, initialCategoryId, nextSortOrder, onClose, onSaved }: {
  item: MenuItem | null; categories: MenuCategory[]; initialCategoryId: string | null; nextSortOrder: number; onClose: () => void; onSaved: (categoryId: string) => void;
}) {
  const { businessId, hasPermission } = useRole();
  const [cinematicDraft, setCinematicDraft] = useState<CinematicDraft>();
  const [name, setName] = useState(item?.name ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [imageUrl, setImageUrl] = useState(item?.imageUrl ?? '');
  const [videoUrl, setVideoUrl] = useState(item?.videoUrl ?? '');
  const [gifUrl, setGifUrl] = useState(item?.gifUrl ?? '');
  const [popular, setPopular] = useState(item?.popular ?? false);
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const [failedGif, setFailedGif] = useState<string | null>(null);
  let previewPhoto: string | null = null;
  let previewVideo: string | null = null;
  let previewGif: string | null = null;
  try { previewPhoto = normalizeMenuMediaUrl(imageUrl, 'Photo URL'); } catch { /* Validate on save. */ }
  try { previewVideo = normalizeMenuMediaUrl(videoUrl, 'Video URL'); } catch { /* Validate on save. */ }
  try { previewGif = normalizeMenuMediaUrl(gifUrl, 'GIF URL'); } catch { /* Validate on save. */ }
  const [price, setPrice] = useState(item ? String(item.price) : '');
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? initialCategoryId ?? categories[0]?.id ?? '');
  const [taxMode, setTaxMode] = useState<MenuItemTaxMode>(item?.taxMode ?? 'inclusive');
  const [taxRate, setTaxRate] = useState(String(item?.taxRate ?? 5));
  const [taxName, setTaxName] = useState(item?.taxName ?? 'GST');
  const [trackStock, setTrackStock] = useState(item?.trackStock ?? false);
  const [stock, setStock] = useState(item?.stockQuantity == null ? '' : String(item.stockQuantity));
  const [available, setAvailable] = useState(item?.available ?? true);
  const [favourite, setFavourite] = useState(item?.favourite ?? false);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const [error, setError] = useState('');
  async function save() {
    if (busy.current || !businessId || !hasPermission(PERMISSIONS.MANAGE_MENU)) return;
    busy.current = true; setSaving(true); setError('');
    try {
      if (!categories.some(category => category.id === categoryId)) throw new Error('Choose an active category.');
      if (!price.trim() || !taxRate.trim()) throw new Error('Enter a price and tax rate.');
      const input = { businessId, categoryId, name, description, imageUrl, videoUrl,
        cinematic: cinematicDraft ? prepareCinematic(cinematicDraft) : undefined,
        gifUrl: gifUrl === (item?.gifUrl ?? '') ? undefined : gifUrl,
        popular: popular === (item?.popular ?? false) ? undefined : popular,
        price: Number(price), taxMode, taxRate: Number(taxRate), taxName,
        trackStock, stockQuantity: trackStock && stock.trim() ? Number(stock) : null, favourite, sortOrder: item?.sortOrder ?? nextSortOrder };
      if (item) await updateMenuItem({ ...input, itemId: item.id, active: item.active, available });
      else await createMenuItem(input);
      onSaved(categoryId);
    } catch (e) { setError(writeError(e)); }
    finally { busy.current = false; setSaving(false); }
  }
  return <EditorForm title={item ? 'Edit dish' : 'Add dish'} saving={saving} error={error} onClose={onClose} onSave={save}>
    <Field label="Dish name" value={name} onChangeText={setName} maxLength={120} editable={!saving} />
    <Text style={{ color: appearance.text, fontWeight: '600' }}>Category</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {categories.map(category => <Pressable key={category.id} accessibilityRole="radio" accessibilityState={{ checked: categoryId === category.id }} disabled={saving} onPress={() => setCategoryId(category.id)} style={{ padding: 12, borderRadius: radius.panel, backgroundColor: categoryId === category.id ? appearance.accent : appearance.surfaceRaised }}><Text style={{ color: categoryId === category.id ? appearance.onAccent : appearance.text }}>{category.name}</Text></Pressable>)}
    </View>
    <Field label="Price (₹)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" editable={!saving} />
    <Field label="Description (optional)" value={description} onChangeText={setDescription} multiline maxLength={1000} editable={!saving} />
    <View style={{ gap: space.lg }}>
      <Text style={{ color: appearance.accent, fontSize: fontSize.body, fontWeight: '700' }}>Customer menu highlights</Text>
      <Text style={{ color: appearance.muted, lineHeight: 20 }}>Use direct HTTPS links customers can open. The photo stays the main image.</Text>
      <Toggle label="Popular dish" value={popular} onChange={setPopular} disabled={saving} />
      <Field label="Photo URL (optional)" value={imageUrl} onChangeText={setImageUrl} keyboardType="url" autoCapitalize="none" autoCorrect={false} maxLength={2048} editable={!saving} placeholder="https://…/dish.jpg" />
      {previewPhoto && failedPhoto !== previewPhoto && <Image accessibilityLabel={`Preview of ${name || 'dish'}`} source={{ uri: previewPhoto }} recyclingKey={previewPhoto} contentFit="cover" style={{ width: '100%', aspectRatio: 1.6, borderRadius: radius.control }} onError={() => setFailedPhoto(previewPhoto)} />}
      {previewPhoto && failedPhoto === previewPhoto && <Text style={{ color: appearance.error }}>The photo could not load. Check that the link opens an image and is accessible to customers.</Text>}
      <Field label="GIF URL (optional)" value={gifUrl} onChangeText={setGifUrl} keyboardType="url" autoCapitalize="none" autoCorrect={false} maxLength={2048} editable={!saving} placeholder="https://…/dish.gif" />
      {previewGif && failedGif !== previewGif && <Image accessibilityLabel={`GIF preview of ${name || 'dish'}`} source={{ uri: previewGif }} recyclingKey={previewGif} contentFit="cover" style={{ width: '100%', aspectRatio: 3 / 2, borderRadius: radius.control }} onError={() => setFailedGif(previewGif)} />}
      {previewGif && failedGif === previewGif && <Text style={{ color: appearance.error }}>The GIF could not load.</Text>}
      <Field label="Video URL (optional)" value={videoUrl} onChangeText={setVideoUrl} keyboardType="url" autoCapitalize="none" autoCorrect={false} maxLength={2048} editable={!saving} placeholder="https://…/dish.mp4" />
      {previewVideo && <Pressable accessibilityRole="button" disabled={saving} onPress={() => { void Linking.openURL(previewVideo!).catch(() => setError('Unable to open this video. Check the URL and try again.')); }} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: appearance.accent, fontWeight: '700' }}>Preview video in browser</Text></Pressable>}
    </View>
    {__DEV__ && hasPermission(PERMISSIONS.MANAGE_MENU) && <CinematicEditor
      draft={cinematicDraft ?? makeDraft(item?.cinematic)} onChange={setCinematicDraft}
      name={name} description={description} photo={previewPhoto} video={previewVideo} saving={saving} />}
    <Toggle label="Price includes tax" value={taxMode === 'inclusive'} onChange={value => setTaxMode(value ? 'inclusive' : 'exclusive')} disabled={saving} />
    <Field label="Tax rate (%)" value={taxRate} onChangeText={setTaxRate} keyboardType="decimal-pad" editable={!saving} />
    <Field label="Tax name" value={taxName} onChangeText={setTaxName} maxLength={40} editable={!saving} />
    <Toggle label="Track stock" value={trackStock} onChange={setTrackStock} disabled={saving} />
    {trackStock && <Field label="Stock quantity" value={stock} onChangeText={setStock} keyboardType="number-pad" editable={!saving} />}
    <Toggle label="Favourite" value={favourite} onChange={setFavourite} disabled={saving} />
    {item ? <Toggle label="Available to order" value={available} onChange={setAvailable} disabled={saving} /> : <Text style={{ color: appearance.muted }}>New dishes are available to order. You can change availability after saving.</Text>}
  </EditorForm>;
}
function Toggle({ label, value, onChange, disabled }: { label: string; value: boolean; onChange: (value: boolean) => void; disabled: boolean }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}><Text style={{ color: appearance.text, flex: 1 }}>{label}</Text><Switch accessibilityLabel={label} value={value} onValueChange={onChange} disabled={disabled} trackColor={{ true: appearance.accent, false: appearance.border }} /></View>;
}
