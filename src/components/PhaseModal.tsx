import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, ChevronUp, ChevronDown, Check, AlertTriangle } from 'lucide-react';
import type { Phase } from '../lib/database.types';
import { supabase } from '../lib/supabase';

interface Props {
  projectId: string;
  phases: Phase[];
  onClose: () => void;
  onPhasesChanged: () => void;
}

const PALETTE = [
  '#8B1A1A', '#3B7A57', '#1A5C8B', '#8B6914', '#8B3A8B',
  '#2E7D7D', '#7D4E2E', '#4A5568', '#D63A3A', '#38A169',
  '#3182CE', '#D69E2E', '#805AD5', '#319795', '#E53E3E',
];

interface EditingPhase {
  id: string | null;
  name: string;
  color: string;
}

export default function PhaseModal({ projectId, phases, onClose, onPhasesChanged }: Props) {
  const [list, setList] = useState<Phase[]>([]);
  const [editing, setEditing] = useState<EditingPhase | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [taskCounts, setTaskCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setList([...phases].sort((a, b) => a.sort_order - b.sort_order));
  }, [phases]);

  useEffect(() => {
    if (phases.length === 0) return;
    supabase
      .from('tasks')
      .select('phase_id')
      .eq('project_id', projectId)
      .in('phase_id', phases.map(p => p.id))
      .then(({ data }) => {
        if (!data) return;
        const counts: Record<string, number> = {};
        for (const t of data) {
          if (t.phase_id) counts[t.phase_id] = (counts[t.phase_id] ?? 0) + 1;
        }
        setTaskCounts(counts);
      });
  }, [phases, projectId]);

  const startAdd = () => {
    setEditing({ id: null, name: '', color: PALETTE[list.length % PALETTE.length] });
    setError(null);
  };

  const startEdit = (phase: Phase) => {
    setEditing({ id: phase.id, name: phase.name, color: phase.color });
    setError(null);
  };

  const cancelEdit = () => { setEditing(null); setError(null); };

  const saveEdit = async () => {
    if (!editing) return;
    if (!editing.name.trim()) { setError('Phase name is required.'); return; }
    setSaving(true);
    setError(null);
    try {
      if (editing.id) {
        const { error: err } = await supabase
          .from('phases')
          .update({ name: editing.name.trim(), color: editing.color })
          .eq('id', editing.id);
        if (err) throw err;
      } else {
        const maxOrder = list.length > 0 ? Math.max(...list.map(p => p.sort_order)) + 1 : 0;
        const { error: err } = await supabase
          .from('phases')
          .insert({ project_id: projectId, name: editing.name.trim(), color: editing.color, sort_order: maxOrder });
        if (err) throw err;
      }
      setEditing(null);
      onPhasesChanged();
    } catch (e: any) {
      setError(e.message ?? 'Failed to save phase.');
    } finally {
      setSaving(false);
    }
  };

  const deletePhase = async (phaseId: string) => {
    setSaving(true);
    setError(null);
    try {
      const { error: err } = await supabase.from('phases').delete().eq('id', phaseId);
      if (err) throw err;
      setDeleteConfirm(null);
      onPhasesChanged();
    } catch (e: any) {
      setError(e.message ?? 'Failed to delete phase.');
    } finally {
      setSaving(false);
    }
  };

  const movePhase = async (phaseId: string, direction: 'up' | 'down') => {
    const idx = list.findIndex(p => p.id === phaseId);
    if (idx < 0) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= list.length) return;

    const a = list[idx];
    const b = list[swapIdx];
    const newList = [...list];
    newList[idx] = { ...a, sort_order: b.sort_order };
    newList[swapIdx] = { ...b, sort_order: a.sort_order };
    setList(newList.sort((x, y) => x.sort_order - y.sort_order));

    await Promise.all([
      supabase.from('phases').update({ sort_order: b.sort_order }).eq('id', a.id),
      supabase.from('phases').update({ sort_order: a.sort_order }).eq('id', b.id),
    ]);
    onPhasesChanged();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />

      {/* Panel */}
      <div className="relative z-10 w-full max-w-md h-full bg-[#080808] border-l border-[rgba(180,180,180,0.10)] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-[rgba(180,180,180,0.08)]">
          <div>
            <div className="text-[9px] tracking-extreme text-[#8B1A1A] uppercase font-mono mb-1">Manage</div>
            <h2 className="text-[#ECF0F2] font-light text-lg tracking-[0.06em]">Phases</h2>
          </div>
          <button onClick={onClose} className="text-[#9AA0AD]/40 hover:text-[#ECF0F2] transition-colors p-1">
            <X size={16} />
          </button>
        </div>

        {/* Phase list */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-px">
          {list.length === 0 && !editing && (
            <div className="py-8 text-center">
              <p className="text-[#9AA0AD]/30 text-[10px] font-mono tracking-[0.12em] uppercase">No phases yet</p>
            </div>
          )}

          {list.map((phase, idx) => {
            const isEditing = editing?.id === phase.id;
            const count = taskCounts[phase.id] ?? 0;
            const confirmingDelete = deleteConfirm === phase.id;

            if (isEditing && editing) {
              return (
                <EditRow
                  key={phase.id}
                  editing={editing}
                  onChange={setEditing}
                  onSave={saveEdit}
                  onCancel={cancelEdit}
                  saving={saving}
                  error={error}
                />
              );
            }

            return (
              <div
                key={phase.id}
                className="group flex items-center gap-3 px-3 py-2.5 border border-[rgba(180,180,180,0.06)] hover:border-[rgba(180,180,180,0.12)] hover:bg-[rgba(255,255,255,0.02)] transition-all"
                style={{ borderLeft: `2px solid ${phase.color}` }}
              >
                {/* Color swatch */}
                <div
                  className="w-3 h-3 flex-shrink-0 cursor-pointer"
                  style={{ backgroundColor: phase.color }}
                  onClick={() => startEdit(phase)}
                  title="Edit phase"
                />

                {/* Name */}
                <span
                  className="flex-1 text-[11px] text-[#C8CDD6] font-light tracking-[0.06em] truncate cursor-pointer"
                  onClick={() => startEdit(phase)}
                >
                  {phase.name}
                </span>

                {/* Task count */}
                {count > 0 && (
                  <span className="text-[8px] font-mono text-[#9AA0AD]/30 flex-shrink-0">{count} task{count !== 1 ? 's' : ''}</span>
                )}

                {/* Controls — always visible on mobile, hover on desktop */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                  <button
                    onClick={() => movePhase(phase.id, 'up')}
                    disabled={idx === 0}
                    className="p-0.5 text-[#9AA0AD]/40 hover:text-[#C8CDD6] disabled:opacity-20 transition-colors"
                  >
                    <ChevronUp size={12} />
                  </button>
                  <button
                    onClick={() => movePhase(phase.id, 'down')}
                    disabled={idx === list.length - 1}
                    className="p-0.5 text-[#9AA0AD]/40 hover:text-[#C8CDD6] disabled:opacity-20 transition-colors"
                  >
                    <ChevronDown size={12} />
                  </button>

                  {confirmingDelete ? (
                    <>
                      <span className="text-[8px] text-[#FF003C]/70 font-mono mr-1">
                        {count > 0 ? `${count} tasks unassigned` : 'Confirm?'}
                      </span>
                      <button
                        onClick={() => deletePhase(phase.id)}
                        disabled={saving}
                        className="p-0.5 text-[#FF003C]/80 hover:text-[#FF003C] transition-colors"
                      >
                        <Check size={12} />
                      </button>
                      <button
                        onClick={() => setDeleteConfirm(null)}
                        className="p-0.5 text-[#9AA0AD]/40 hover:text-[#C8CDD6] transition-colors"
                      >
                        <X size={12} />
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => setDeleteConfirm(phase.id)}
                      className="p-0.5 text-[#9AA0AD]/30 hover:text-[#FF003C]/70 transition-colors"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* Add row inline editor */}
          {editing && editing.id === null && (
            <EditRow
              editing={editing}
              onChange={setEditing}
              onSave={saveEdit}
              onCancel={cancelEdit}
              saving={saving}
              error={error}
            />
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[rgba(180,180,180,0.08)]">
          {!editing && (
            <button
              onClick={startAdd}
              className="w-full flex items-center justify-center gap-2 py-2.5 border border-dashed border-[rgba(139,26,26,0.3)] text-[#9AA0AD]/60 text-[9px] font-mono tracking-military uppercase hover:border-[#8B1A1A] hover:text-[#C8CDD6] hover:bg-[rgba(139,26,26,0.05)] transition-all"
            >
              <Plus size={11} /> Add Phase
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface EditRowProps {
  editing: { id: string | null; name: string; color: string };
  onChange: (e: { id: string | null; name: string; color: string }) => void;
  onSave: () => void;
  onCancel: () => void;
  saving: boolean;
  error: string | null;
}

function EditRow({ editing, onChange, onSave, onCancel, saving, error }: EditRowProps) {
  return (
    <div className="border border-[rgba(139,26,26,0.3)] bg-[rgba(139,26,26,0.04)] p-3 space-y-3">
      {/* Name input */}
      <input
        autoFocus
        type="text"
        value={editing.name}
        onChange={e => onChange({ ...editing, name: e.target.value })}
        onKeyDown={e => { if (e.key === 'Enter') onSave(); if (e.key === 'Escape') onCancel(); }}
        placeholder="Phase name..."
        className="w-full bg-transparent border-b border-[rgba(180,180,180,0.15)] text-[#ECF0F2] text-[11px] font-light tracking-[0.06em] pb-1.5 outline-none focus:border-[rgba(139,26,26,0.5)] placeholder:text-[#9AA0AD]/30 transition-colors"
      />

      {/* Color palette */}
      <div className="flex flex-wrap gap-1.5">
        {PALETTE.map(c => (
          <button
            key={c}
            onClick={() => onChange({ ...editing, color: c })}
            className="w-5 h-5 flex-shrink-0 transition-all"
            style={{
              backgroundColor: c,
              outline: editing.color === c ? `2px solid ${c}` : '2px solid transparent',
              outlineOffset: 2,
            }}
          />
        ))}
      </div>

      {error && (
        <div className="flex items-center gap-2 text-[#FF003C]/80 text-[9px] font-mono">
          <AlertTriangle size={10} /> {error}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-1">
        <button
          onClick={onSave}
          disabled={saving}
          className="flex items-center gap-1.5 px-4 py-1.5 bg-[rgba(139,26,26,0.15)] border border-[rgba(139,26,26,0.4)] text-[#ECF0F2] text-[9px] font-mono tracking-military uppercase hover:bg-[rgba(139,26,26,0.25)] transition-all disabled:opacity-40"
        >
          <Check size={10} /> {saving ? 'Saving...' : 'Save'}
        </button>
        <button
          onClick={onCancel}
          className="px-3 py-1.5 text-[#9AA0AD]/50 text-[9px] font-mono tracking-military uppercase hover:text-[#C8CDD6] transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
