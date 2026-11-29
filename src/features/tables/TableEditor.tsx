import { useRef, useState } from 'react';
import { EditorForm, Field, writeError } from '@/src/components/forms/EditorForm';
import { PERMISSIONS } from '@/src/constants/permissions';
import { useRole } from '@/src/features/members/useRole';
import { createCafeTable, updateCafeTable } from './table.service';
import type { CafeTable } from './table.types';

export default function TableEditor({ table, onClose, onSaved }: { table: CafeTable | null; onClose: () => void; onSaved: () => void }) {
  const { businessId, hasPermission } = useRole();
  const [name, setName] = useState(table?.name ?? '');
  const [number, setNumber] = useState(table ? String(table.number) : '');
  const [capacity, setCapacity] = useState(table ? String(table.capacity) : '');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const [error, setError] = useState('');
  async function save() {
    if (busy.current || !businessId || !hasPermission(PERMISSIONS.MANAGE_TABLES)) return;
    busy.current = true; setSaving(true); setError('');
    try {
      const input = { businessId, name, number: Number(number.trim()), capacity: Number(capacity.trim()) };
      if (table) await updateCafeTable({ ...input, tableId: table.id });
      else await createCafeTable(input);
      onSaved();
    } catch (e) { setError(writeError(e)); }
    finally { busy.current = false; setSaving(false); }
  }
  return <EditorForm title={table ? 'Edit table' : 'Add table'} saving={saving} error={error} onClose={onClose} onSave={save}>
    <Field label="Table name" value={name} onChangeText={setName} maxLength={80} editable={!saving} placeholder="e.g. Garden table" />
    <Field label="Table number" value={number} onChangeText={setNumber} keyboardType="number-pad" editable={!saving} />
    <Field label="Seats" value={capacity} onChangeText={setCapacity} keyboardType="number-pad" editable={!saving} />
  </EditorForm>;
}
