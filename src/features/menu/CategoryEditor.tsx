import { useRef, useState } from 'react';
import { EditorForm, Field, writeError } from '@/src/components/forms/EditorForm';
import { PERMISSIONS } from '@/src/constants/permissions';
import { useRole } from '@/src/features/members/useRole';
import { createMenuCategory } from './menu.service';

export default function CategoryEditor({ nextSortOrder, onClose, onSaved }: { nextSortOrder: number; onClose: () => void; onSaved: (id: string) => void }) {
  const { businessId, hasPermission } = useRole();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const [error, setError] = useState('');
  async function save() {
    if (busy.current || !businessId || !hasPermission(PERMISSIONS.MANAGE_MENU)) return;
    busy.current = true; setSaving(true); setError('');
    try { const id = await createMenuCategory({ businessId, name, sortOrder: nextSortOrder }); onSaved(id); }
    catch (e) { setError(writeError(e)); }
    finally { busy.current = false; setSaving(false); }
  }
  return <EditorForm title="Add category" saving={saving} error={error} onClose={onClose} onSave={save}>
    <Field label="Category name" value={name} onChangeText={setName} placeholder="e.g. Coffee, Breakfast, Desserts" maxLength={80} editable={!saving} />
  </EditorForm>;
}
