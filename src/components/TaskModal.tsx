import React, { useState, useEffect, useRef } from 'react';
import { X, ArrowRight, AlertCircle, Plus, Trash2, GitBranch, Check } from 'lucide-react';
import type { Task, Phase, TaskDependency } from '../lib/database.types';
import { supabase } from '../lib/supabase';
import { daysBetween, addDays, formatDate } from '../lib/dateUtils';

interface Props {
  task: Task | null;
  projectId: string;
  phases: Phase[];
  allTasks: Task[];
  allDependencies: TaskDependency[];
  defaultPhaseId?: string;
  onClose: () => void;
  onSaved: () => void;
}

const STEPS = ['Basic Info', 'Technical Metadata', 'Dependencies', 'Record'];

export default function TaskModal({ task, projectId, phases, allTasks, allDependencies, defaultPhaseId, onClose, onSaved }: Props) {
  const isEdit = !!task;

  const [step, setStep] = useState(0);
  const [name, setName] = useState(task?.name ?? '');
  const [assignee, setAssignee] = useState(task?.assignee ?? '');
  const [startDate, setStartDate] = useState(task?.start_date ?? formatDate(new Date()));
  const [endDate, setEndDate] = useState(task?.end_date ?? formatDate(new Date(Date.now() + 7 * 86400000)));
  const [duration, setDuration] = useState(task ? daysBetween(task.start_date, task.end_date) + 1 : 8);
  const [status, setStatus] = useState(task?.status ?? 'todo');
  const [progress, setProgress] = useState(task?.progress ?? 0);
  const [phaseId, setPhaseId] = useState<string>(task?.phase_id ?? defaultPhaseId ?? '');
  const [technicalObjective, setTechnicalObjective] = useState(task?.technical_objective ?? '');
  const [riskNote, setRiskNote] = useState(task?.risk_note ?? '');
  const [resourceIntent, setResourceIntent] = useState(task?.resource_intent ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Dependency tab state — changes take effect immediately (no "save" needed)
  const [deps, setDeps] = useState<TaskDependency[]>([]);
  const [selectedPredId, setSelectedPredId] = useState('');
  const [lagDays, setLagDays] = useState(0);
  const [depSaving, setDepSaving] = useState(false);
  const [depError, setDepError] = useState('');

  // Inline lag editing state
  const [editingLagId, setEditingLagId] = useState<string | null>(null);
  const [editingLagValue, setEditingLagValue] = useState(0);
  const [lagSavingId, setLagSavingId] = useState<string | null>(null);
  const lagInputRef = useRef<HTMLInputElement>(null);

  // Load dependencies for this task when entering edit mode
  useEffect(() => {
    if (!isEdit || !task) return;
    setDeps(allDependencies.filter(d => d.predecessor_id === task.id || d.successor_id === task.id));
  }, [isEdit, task, allDependencies]);

  useEffect(() => {
    setEndDate(addDays(startDate, duration - 1));
  }, [startDate, duration]);

  useEffect(() => {
    setDuration(daysBetween(startDate, endDate) + 1);
  }, [endDate]);

  useEffect(() => {
    if (editingLagId && lagInputRef.current) {
      lagInputRef.current.focus();
      lagInputRef.current.select();
    }
  }, [editingLagId]);

  // Cycle detection for the dep picker
  function wouldCreateCycle(predId: string, succId: string): boolean {
    if (predId === succId) return true;
    const successorsOf = new Map<string, string[]>();
    allTasks.forEach(t => successorsOf.set(t.id, []));
    allDependencies.forEach(d => successorsOf.get(d.predecessor_id)?.push(d.successor_id));
    const queue = [succId];
    const visited = new Set<string>();
    while (queue.length > 0) {
      const id = queue.shift()!;
      if (id === predId) return true;
      if (visited.has(id)) continue;
      visited.add(id);
      for (const s of successorsOf.get(id) ?? []) queue.push(s);
    }
    return false;
  }

  const predecessors = isEdit
    ? deps.filter(d => d.successor_id === task!.id)
    : [];
  const successors = isEdit
    ? deps.filter(d => d.predecessor_id === task!.id)
    : [];

  // Tasks that can be added as predecessors: not this task, not already a predecessor, wouldn't create cycle
  const candidatePredecessors = isEdit
    ? allTasks.filter(t =>
        t.id !== task!.id &&
        !predecessors.some(d => d.predecessor_id === t.id) &&
        !wouldCreateCycle(t.id, task!.id)
      )
    : [];

  const handleAddPredecessor = async () => {
    if (!selectedPredId || !isEdit || !task) return;
    setDepError('');
    setDepSaving(true);
    const { data, error: err } = await supabase
      .from('task_dependencies')
      .insert({ project_id: projectId, predecessor_id: selectedPredId, successor_id: task.id, lag_days: lagDays })
      .select()
      .maybeSingle();
    setDepSaving(false);
    if (err || !data) { setDepError(err?.message ?? 'Failed to add dependency'); return; }
    setDeps(prev => [...prev, data as TaskDependency]);
    setSelectedPredId('');
    setLagDays(0);
    onSaved();
  };

  const handleRemoveDep = async (depId: string) => {
    await supabase.from('task_dependencies').delete().eq('id', depId);
    setDeps(prev => prev.filter(d => d.id !== depId));
    onSaved();
  };

  const handleStartEditLag = (dep: TaskDependency) => {
    setEditingLagId(dep.id);
    setEditingLagValue(dep.lag_days ?? 0);
  };

  const handleSaveLag = async (depId: string) => {
    if (editingLagId !== depId) return;
    setEditingLagId(null);
    const newLag = Math.max(0, editingLagValue);
    const current = deps.find(d => d.id === depId);
    if (!current || current.lag_days === newLag) return;
    setLagSavingId(depId);
    await supabase.from('task_dependencies').update({ lag_days: newLag }).eq('id', depId);
    setDeps(prev => prev.map(d => d.id === depId ? { ...d, lag_days: newLag } : d));
    setLagSavingId(null);
    onSaved();
  };

  const handleSave = async () => {
    if (!name.trim()) { setError('Task name is required'); return; }
    setError('');
    setSaving(true);
    const payload = {
      project_id: projectId,
      phase_id: phaseId || null,
      name: name.trim(),
      assignee: assignee.trim(),
      start_date: startDate,
      end_date: endDate,
      status,
      progress,
      technical_objective: technicalObjective.trim(),
      risk_note: riskNote.trim(),
      resource_intent: resourceIntent.trim(),
    };
    const { error: err } = isEdit
      ? await supabase.from('tasks').update(payload).eq('id', task!.id)
      : await supabase.from('tasks').insert(payload);
    setSaving(false);
    if (err) { setError(err.message); return; }
    onSaved();
    onClose();
  };

  const inputClass = 'w-full bg-transparent border-b px-0 py-2.5 text-[11px] font-light focus:outline-none transition-colors';
  const labelClass = 'block text-[8px] tracking-extreme uppercase mb-2 font-mono';
  const textareaClass = `${inputClass} resize-none leading-relaxed`;

  const inputStyle = { borderColor: 'var(--accent-border)', color: 'var(--text-heading)' };
  const labelStyle = { color: 'var(--text-muted)' };

  const STATUS_OPTIONS = [
    { value: 'todo',        label: 'TODO' },
    { value: 'in_progress', label: 'IN PROGRESS' },
    { value: 'blocked',     label: 'BLOCKED' },
    { value: 'done',        label: 'DONE' },
  ];

  function TaskChip({ dep, taskId, isRemovable }: { dep: TaskDependency; taskId: string; isRemovable: boolean }) {
    const t = allTasks.find(x => x.id === taskId);
    if (!t) return null;
    const isSavingLag = lagSavingId === dep.id;
    const isEditingThisLag = editingLagId === dep.id;
    const lagVal = dep.lag_days ?? 0;

    return (
      <div
        className="flex items-center gap-2 px-3 py-2 border group"
        style={{ borderColor: 'var(--accent-border)', background: 'rgba(var(--accent-glow-rgb),0.03)' }}
      >
        <div className="w-1 h-1 flex-shrink-0" style={{
          background: t.status === 'done' ? 'var(--status-done)'
            : t.status === 'in_progress' ? 'var(--status-progress)'
            : t.status === 'blocked' ? 'var(--status-blocked)'
            : 'var(--status-todo)',
        }} />
        <span className="text-[10px] font-mono flex-1 truncate" style={{ color: 'var(--text-body)' }}>
          {t.name}
        </span>
        <span className="text-[8px] font-mono tracking-extreme uppercase flex-shrink-0" style={{ color: 'var(--text-muted)' }}>
          {t.assignee || '—'}
        </span>

        {/* Lag days — editable on predecessors */}
        {isRemovable && (
          <div className="flex items-center gap-1 flex-shrink-0">
            {isSavingLag ? (
              <div className="w-2.5 h-2.5 border border-t-transparent rounded-full animate-spin" style={{ borderColor: 'var(--accent-glow)' }} />
            ) : isEditingThisLag ? (
              <>
                <span className="text-[8px] font-mono" style={{ color: 'var(--text-muted)' }}>FS +</span>
                <input
                  ref={lagInputRef}
                  type="number"
                  value={editingLagValue}
                  onChange={e => setEditingLagValue(Math.max(0, parseInt(e.target.value) || 0))}
                  onBlur={() => handleSaveLag(dep.id)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') handleSaveLag(dep.id);
                    if (e.key === 'Escape') setEditingLagId(null);
                  }}
                  className="w-10 bg-transparent border-b text-[9px] font-mono text-center focus:outline-none"
                  style={{ borderColor: 'var(--accent-glow)', color: 'var(--accent-glow)' }}
                  min={0}
                />
                <span className="text-[8px] font-mono" style={{ color: 'var(--text-muted)' }}>d</span>
                <button
                  onMouseDown={e => { e.preventDefault(); handleSaveLag(dep.id); }}
                  className="ml-0.5"
                  style={{ color: 'var(--accent-glow)' }}
                >
                  <Check size={9} />
                </button>
              </>
            ) : (
              <button
                onClick={() => handleStartEditLag(dep)}
                className="text-[8px] font-mono px-1.5 py-0.5 border transition-all"
                style={{ borderColor: 'var(--accent-border)', color: 'var(--text-muted)' }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-glow)';
                  (e.currentTarget as HTMLElement).style.color = 'var(--accent-glow)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-border)';
                  (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)';
                }}
                title="Edit lag days"
              >
                FS +{lagVal}d
              </button>
            )}
          </div>
        )}

        {/* Lag badge (read-only) on successors */}
        {!isRemovable && (
          <span className="text-[8px] font-mono px-1.5 py-0.5 flex-shrink-0" style={{ color: 'var(--text-muted)', opacity: 0.5 }}>
            FS +{lagVal}d
          </span>
        )}

        {isRemovable && (
          <button
            onClick={() => handleRemoveDep(dep.id)}
            className="opacity-0 group-hover:opacity-100 transition-opacity ml-1 flex-shrink-0"
            style={{ color: 'var(--status-blocked)' }}
            title="Remove dependency"
          >
            <Trash2 size={10} />
          </button>
        )}
        {!isRemovable && (
          <button
            onClick={() => handleRemoveDep(dep.id)}
            className="opacity-0 group-hover:opacity-100 transition-opacity ml-1 flex-shrink-0"
            style={{ color: 'var(--status-blocked)' }}
            title="Remove dependency"
          >
            <Trash2 size={10} />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-6"
      onClick={onClose}>
      <div
        className="w-full max-w-xl max-h-[88vh] flex flex-col relative border"
        style={{ background: 'var(--bg-primary)', borderColor: 'var(--accent-border)' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Corner accents */}
        <div className="absolute top-0 left-0 w-8 h-px" style={{ background: 'var(--accent-glow)' }} />
        <div className="absolute top-0 left-0 w-px h-8" style={{ background: 'var(--accent-glow)' }} />
        <div className="absolute bottom-0 right-0 w-8 h-px opacity-30" style={{ background: 'var(--accent-glow)' }} />
        <div className="absolute bottom-0 right-0 w-px h-8 opacity-30" style={{ background: 'var(--accent-glow)' }} />

        {/* Header */}
        <div className="flex items-start justify-between px-7 pt-6 pb-5 border-b" style={{ borderColor: 'var(--accent-border)' }}>
          <div>
            <p className="text-[8px] tracking-extreme font-mono uppercase mb-1" style={{ color: 'var(--accent-glow)' }}>
              {isEdit ? 'Edit Record' : 'New Task'}
            </p>
            <h2 className="font-light text-base tracking-[0.06em]" style={{ color: 'var(--text-heading)' }}>
              {isEdit ? task!.name : 'Define Task Parameters'}
            </h2>
          </div>
          <button onClick={onClose} className="transition-colors mt-0.5" style={{ color: 'var(--text-muted)' }}
            onMouseEnter={e => (e.currentTarget.style.color = 'var(--text-heading)')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}>
            <X size={14} />
          </button>
        </div>

        {/* Step tabs */}
        <div className="flex border-b" style={{ borderColor: 'var(--accent-border)' }}>
          {STEPS.map((s, i) => {
            const isActive = step === i;
            return (
              <button key={i} onClick={() => setStep(i)}
                className="flex-1 py-2.5 text-[8px] tracking-military uppercase font-mono flex items-center justify-center gap-2 transition-all"
                style={{
                  color: isActive ? 'var(--text-heading)' : 'var(--text-muted)',
                  borderBottom: isActive ? `1px solid var(--accent-glow)` : '1px solid transparent',
                  opacity: isActive ? 1 : 0.5,
                }}>
                <span
                  className="w-3.5 h-3.5 text-[8px] flex items-center justify-center border font-mono"
                  style={{
                    borderColor: isActive ? 'var(--accent-glow)' : 'var(--accent-border)',
                    color: isActive ? 'var(--accent-glow)' : 'var(--text-muted)',
                  }}
                >{i + 1}</span>
                {s}
                {i === 2 && isEdit && (predecessors.length + successors.length) > 0 && (
                  <span className="text-[7px] px-1 font-mono" style={{ background: 'var(--accent-glow)', color: 'var(--bg-primary)' }}>
                    {predecessors.length + successors.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-7 py-6">
          {/* ── Step 0: Basic Info ── */}
          {step === 0 && (
            <div className="space-y-6">
              <div>
                <label className={labelClass} style={labelStyle}>Task Name *</label>
                <input type="text" value={name} onChange={e => setName(e.target.value)}
                  className={inputClass} style={inputStyle}
                  onFocus={e => (e.target.style.borderColor = 'var(--accent-glow)')}
                  onBlur={e => (e.target.style.borderColor = 'var(--accent-border)')}
                  placeholder="e.g., MV Cable Trenching & Conduit Installation" />
              </div>
              <div>
                <label className={labelClass} style={labelStyle}>Phase</label>
                <select value={phaseId} onChange={e => setPhaseId(e.target.value)}
                  className={`${inputClass} cursor-pointer`} style={inputStyle}>
                  <option value="">No Phase</option>
                  {phases.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label className={labelClass} style={labelStyle}>Assignee</label>
                <input type="text" value={assignee} onChange={e => setAssignee(e.target.value)}
                  className={inputClass} style={inputStyle}
                  onFocus={e => (e.target.style.borderColor = 'var(--accent-glow)')}
                  onBlur={e => (e.target.style.borderColor = 'var(--accent-border)')}
                  placeholder="Team member or contractor" />
              </div>
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className={labelClass} style={labelStyle}>Start Date</label>
                  <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)}
                    className={inputClass} style={inputStyle}
                    onFocus={e => (e.target.style.borderColor = 'var(--accent-glow)')}
                    onBlur={e => (e.target.style.borderColor = 'var(--accent-border)')} />
                </div>
                <div>
                  <label className={labelClass} style={labelStyle}>Duration (days)</label>
                  <input type="number" value={duration}
                    onChange={e => setDuration(Math.max(1, parseInt(e.target.value) || 1))}
                    className={inputClass} style={inputStyle}
                    onFocus={e => (e.target.style.borderColor = 'var(--accent-glow)')}
                    onBlur={e => (e.target.style.borderColor = 'var(--accent-border)')}
                    min={1} />
                </div>
              </div>
              <div>
                <label className={labelClass} style={labelStyle}>End Date (auto-computed)</label>
                <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)}
                  className={inputClass}
                  style={{ ...inputStyle, color: 'var(--accent-glow)' }}
                  onFocus={e => (e.target.style.borderColor = 'var(--accent-glow)')}
                  onBlur={e => (e.target.style.borderColor = 'var(--accent-border)')} />
              </div>
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className={labelClass} style={labelStyle}>Status</label>
                  <select value={status} onChange={e => setStatus(e.target.value)}
                    className={`${inputClass} cursor-pointer`} style={inputStyle}>
                    {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelClass} style={labelStyle}>Progress — {progress}%</label>
                  <input type="range" value={progress} onChange={e => setProgress(parseInt(e.target.value))}
                    min={0} max={100} step={5} className="w-full mt-3" />
                </div>
              </div>
            </div>
          )}

          {/* ── Step 1: Technical Metadata ── */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="border-l-2 pl-4 py-1 mb-2" style={{ borderColor: 'var(--accent-glow)', opacity: 0.5 }}>
                <p className="text-[11px] font-light leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Strategic metadata powers the AI Brief Generator. These fields produce the highest-fidelity executive summaries.
                </p>
              </div>
              <div>
                <label className={labelClass} style={labelStyle}>Technical Objective</label>
                <p className="text-[9px] font-mono mb-2 tracking-[0.06em]" style={{ color: 'var(--text-muted)', opacity: 0.5 }}>
                  What R&D milestone or engineering constraint does this address?
                </p>
                <textarea value={technicalObjective} onChange={e => setTechnicalObjective(e.target.value)}
                  className={textareaClass} style={inputStyle} rows={4}
                  onFocus={e => (e.target.style.borderColor = 'var(--accent-glow)')}
                  onBlur={e => (e.target.style.borderColor = 'var(--accent-border)')}
                  placeholder="e.g., Achieve CAISO interconnect approval at 34.5kV/230kV per LGIP tariff..." />
              </div>
              <div>
                <label className={labelClass} style={labelStyle}>Risk Factor / Dependency Note</label>
                <p className="text-[9px] font-mono mb-2 tracking-[0.06em]" style={{ color: 'var(--text-muted)', opacity: 0.5 }}>
                  What technical bottlenecks or dependencies threaten this timeline?
                </p>
                <textarea value={riskNote} onChange={e => setRiskNote(e.target.value)}
                  className={textareaClass} style={inputStyle} rows={3}
                  onFocus={e => (e.target.style.borderColor = 'var(--accent-glow)')}
                  onBlur={e => (e.target.style.borderColor = 'var(--accent-border)')}
                  placeholder="e.g., Supplier lead time 14 weeks; grid operator review backlog..." />
              </div>
              <div>
                <label className={labelClass} style={labelStyle}>Resource Intent</label>
                <p className="text-[9px] font-mono mb-2 tracking-[0.06em]" style={{ color: 'var(--text-muted)', opacity: 0.5 }}>
                  Why is this duration allocated this way?
                </p>
                <textarea value={resourceIntent} onChange={e => setResourceIntent(e.target.value)}
                  className={textareaClass} style={inputStyle} rows={3}
                  onFocus={e => (e.target.style.borderColor = 'var(--accent-glow)')}
                  onBlur={e => (e.target.style.borderColor = 'var(--accent-border)')}
                  placeholder="e.g., 30 days reflects sequential equipment milestones with 20% weather contingency..." />
              </div>
            </div>
          )}

          {/* ── Step 2: Dependencies ── */}
          {step === 2 && (
            <div className="space-y-6">
              {!isEdit ? (
                <div className="text-center py-10">
                  <GitBranch size={24} className="mx-auto mb-3" style={{ color: 'var(--text-muted)', opacity: 0.3 }} />
                  <p className="text-[10px] font-mono tracking-technical uppercase" style={{ color: 'var(--text-muted)' }}>
                    Save task first to manage dependencies
                  </p>
                </div>
              ) : (
                <>
                  {/* Predecessors section */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-px h-3" style={{ background: 'var(--accent-glow)' }} />
                      <span className="text-[8px] tracking-extreme font-mono uppercase" style={{ color: 'var(--text-muted)' }}>
                        Predecessors ({predecessors.length})
                      </span>
                      <div className="flex-1 h-px" style={{ background: 'var(--accent-border)' }} />
                    </div>
                    <p className="text-[9px] font-light mb-3 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      Tasks that must finish before this task can start. Click the lag badge to edit the delay.
                    </p>
                    <div className="space-y-1.5 mb-4">
                      {predecessors.length === 0 ? (
                        <p className="text-[9px] font-mono py-2" style={{ color: 'var(--text-muted)', opacity: 0.4 }}>
                          No predecessors
                        </p>
                      ) : (
                        predecessors.map(d => (
                          <TaskChip key={d.id} dep={d} taskId={d.predecessor_id} isRemovable={true} />
                        ))
                      )}
                    </div>

                    {/* Add predecessor */}
                    {candidatePredecessors.length > 0 && (
                      <div className="border p-3 space-y-3" style={{ borderColor: 'var(--accent-border)', background: 'rgba(var(--accent-glow-rgb),0.02)' }}>
                        <label className={labelClass} style={labelStyle}>Add Predecessor</label>
                        <select
                          value={selectedPredId}
                          onChange={e => setSelectedPredId(e.target.value)}
                          className={`${inputClass} cursor-pointer`}
                          style={inputStyle}
                        >
                          <option value="">— Select task —</option>
                          {candidatePredecessors.map(t => (
                            <option key={t.id} value={t.id}>{t.name}</option>
                          ))}
                        </select>
                        <div className="flex items-center gap-3">
                          <div className="flex-1">
                            <label className={labelClass} style={labelStyle}>Lag Days</label>
                            <input
                              type="number"
                              value={lagDays}
                              onChange={e => setLagDays(Math.max(0, parseInt(e.target.value) || 0))}
                              className={inputClass} style={inputStyle}
                              onFocus={e => (e.target.style.borderColor = 'var(--accent-glow)')}
                              onBlur={e => (e.target.style.borderColor = 'var(--accent-border)')}
                              min={0}
                            />
                          </div>
                          <button
                            onClick={handleAddPredecessor}
                            disabled={!selectedPredId || depSaving}
                            className="flex items-center gap-1.5 px-3 py-2 border text-[9px] font-mono tracking-military uppercase transition-all disabled:opacity-30 flex-shrink-0 mt-5"
                            style={{ borderColor: 'var(--accent-glow)', color: 'var(--accent-glow)', background: 'rgba(var(--accent-glow-rgb),0.06)' }}
                          >
                            {depSaving
                              ? <div className="w-3 h-3 border border-t-transparent rounded-full animate-spin" style={{ borderColor: 'var(--accent-glow)' }} />
                              : <Plus size={10} />}
                            Add
                          </button>
                        </div>
                        {depError && (
                          <p className="text-[9px] font-mono" style={{ color: 'var(--status-blocked)' }}>{depError}</p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Successors section */}
                  {successors.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-px h-3" style={{ background: 'var(--text-muted)', opacity: 0.4 }} />
                        <span className="text-[8px] tracking-extreme font-mono uppercase" style={{ color: 'var(--text-muted)' }}>
                          This task blocks ({successors.length})
                        </span>
                        <div className="flex-1 h-px" style={{ background: 'var(--accent-border)' }} />
                      </div>
                      <p className="text-[9px] font-light mb-3 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                        Tasks that cannot start until this task finishes. Remove links here or edit them from the successor task.
                      </p>
                      <div className="space-y-1.5">
                        {successors.map(d => (
                          <TaskChip key={d.id} dep={d} taskId={d.successor_id} isRemovable={false} />
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ── Step 3: Record ── */}
          {step === 3 && (
            <div className="space-y-5">
              {isEdit ? (
                <div className="space-y-4">
                  {[
                    { label: 'Task ID',      value: task!.id },
                    { label: 'Created',      value: new Date(task!.created_at).toLocaleString() },
                    { label: 'Last Updated', value: new Date(task!.updated_at).toLocaleString() },
                  ].map(({ label, value }) => (
                    <div key={label}>
                      <label className={labelClass} style={labelStyle}>{label}</label>
                      <div className="text-[10px] font-mono py-1.5 border-b" style={{ color: 'var(--text-muted)', borderColor: 'var(--accent-border)' }}>
                        {value}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[10px] font-mono text-center py-10 tracking-technical uppercase" style={{ color: 'var(--text-muted)', opacity: 0.3 }}>
                  Save task first to view record
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-7 py-4 border-t flex items-center justify-between" style={{ borderColor: 'var(--accent-border)' }}>
          <div>
            {error && (
              <div className="flex items-center gap-2 text-[10px] border-l-2 pl-2 font-light"
                style={{ color: 'var(--status-blocked)', borderColor: 'var(--status-blocked)' }}>
                <AlertCircle size={11} className="flex-shrink-0" />{error}
              </div>
            )}
          </div>
          <div className="flex items-center gap-3">
            {step > 0 && (
              <button onClick={() => setStep(s => s - 1)}
                className="px-4 py-2 text-[9px] font-mono tracking-military uppercase border transition-all"
                style={{ borderColor: 'var(--accent-border)', color: 'var(--text-muted)' }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-glow)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-heading)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-border)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}>
                Back
              </button>
            )}
            {step < STEPS.length - 1 ? (
              <button onClick={() => setStep(s => s + 1)}
                className="flex items-center gap-2 px-5 py-2 border text-[9px] font-mono tracking-military uppercase transition-all accent-btn"
                style={{ color: 'var(--text-heading)' }}>
                Next <ArrowRight size={11} />
              </button>
            ) : (
              <button onClick={handleSave} disabled={saving}
                className="flex items-center gap-2 px-6 py-2 border text-[9px] font-mono tracking-military uppercase transition-all disabled:opacity-30 accent-btn"
                style={{ color: 'var(--text-heading)' }}>
                {saving
                  ? <div className="w-3 h-3 border border-t-transparent rounded-full animate-spin" style={{ borderColor: 'var(--accent-glow)' }} />
                  : <>{isEdit ? 'Update Record' : 'Create Task'} <ArrowRight size={11} /></>}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
