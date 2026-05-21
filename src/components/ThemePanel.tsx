import React, { useState, useCallback } from 'react';
import { X, Check, Plus, Trash2, Download, Upload, Palette, Eye, EyeOff, Pencil } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import type { AppTheme, ThemeVariables } from '../lib/database.types';

const VAR_LABELS: { key: keyof ThemeVariables; label: string; isColor: boolean }[] = [
  { key: 'bg-primary',       label: 'Background Primary',   isColor: true },
  { key: 'bg-secondary',     label: 'Background Secondary', isColor: true },
  { key: 'bg-tertiary',      label: 'Background Tertiary',  isColor: true },
  { key: 'text-heading',     label: 'Heading Text',         isColor: true },
  { key: 'text-body',        label: 'Body Text',            isColor: true },
  { key: 'text-muted',       label: 'Muted Text',           isColor: true },
  { key: 'accent-glow',      label: 'Accent / Glow',        isColor: true },
  { key: 'accent-secondary', label: 'Accent Secondary',     isColor: true },
  { key: 'critical-color',   label: 'Critical Path Color',  isColor: true },
  { key: 'status-todo',      label: 'Status — Todo',        isColor: true },
  { key: 'status-progress',  label: 'Status — In Progress', isColor: true },
  { key: 'status-blocked',   label: 'Status — Blocked',     isColor: true },
  { key: 'status-done',      label: 'Status — Done',        isColor: true },
];

function ThemeThumbnail({ vars }: { vars: ThemeVariables }) {
  return (
    <svg width="80" height="52" viewBox="0 0 80 52" className="block">
      <rect width="80" height="52" fill={vars['bg-primary']} rx="2" />
      <rect x="0" y="0" width="18" height="52" fill={vars['bg-secondary']} />
      <rect x="0" y="0" width="2" height="52" fill={vars['accent-glow']} opacity="0.7" />
      <rect x="4" y="8"  width="10" height="2" fill={vars['text-muted']} rx="1" />
      <rect x="4" y="14" width="10" height="2" fill={vars['accent-glow']} opacity="0.9" rx="1" />
      <rect x="4" y="20" width="10" height="2" fill={vars['text-muted']} rx="1" />
      <rect x="4" y="26" width="10" height="2" fill={vars['text-muted']} rx="1" />
      <rect x="22" y="6" width="36" height="2" fill={vars['text-heading']} opacity="0.8" rx="1" />
      <rect x="22" y="12" width="24" height="1.5" fill={vars['text-body']} opacity="0.5" rx="1" />
      <rect x="22" y="20" width="18" height="4" fill={vars['accent-glow']} opacity="0.7" rx="1" />
      <rect x="22" y="27" width="28" height="4" fill={vars['accent-secondary']} opacity="0.5" rx="1" />
      <rect x="22" y="34" width="14" height="4" fill={vars['status-done']} opacity="0.6" rx="1" />
      <rect x="40" y="34" width="10" height="4" fill={vars['status-progress']} opacity="0.6" rx="1" />
      <circle cx="68" cy="10" r="5" fill={vars['accent-glow']} opacity="0.8" />
      <circle cx="68" cy="10" r="3" fill={vars['bg-primary']} />
      <circle cx="68" cy="10" r="1.5" fill={vars['accent-glow']} />
    </svg>
  );
}

const DEFAULT_CUSTOM_VARS: ThemeVariables = {
  'bg-primary':       '#0B0C10',
  'bg-secondary':     '#1F2833',
  'bg-tertiary':      '#162029',
  'text-heading':     '#EEFCFF',
  'text-body':        '#9EAAB8',
  'text-muted':       '#5A6878',
  'accent-glow':      '#66FCF1',
  'accent-secondary': '#45A29E',
  'accent-border':    'rgba(102,252,241,0.18)',
  'accent-glow-rgb':  '102,252,241',
  'status-todo':      '#9AA0AD',
  'status-progress':  '#E07B00',
  'status-blocked':   '#FF003C',
  'status-done':      '#4A8A5A',
  'critical-color':   '#66FCF1',
  'stripe-color':     'rgba(102,252,241,0.15)',
};

function hexToRgb(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r},${g},${b}`;
}

interface BuilderState {
  sourceTheme: AppTheme | null;
  name: string;
  vars: ThemeVariables;
}

interface Props {
  onClose: () => void;
}

export default function ThemePanel({ onClose }: Props) {
  const { activeTheme, themes, setTheme, saveCustomTheme, updateCustomTheme, deleteCustomTheme } = useTheme();
  const [showInstalled, setShowInstalled] = useState(false);
  const [builder, setBuilder] = useState<BuilderState | null>(null);
  const [saving, setSaving] = useState(false);
  const [importError, setImportError] = useState('');

  const visibleThemes = showInstalled
    ? themes.filter(t => !t.is_preset)
    : themes;

  const openNewBuilder = () => {
    setBuilder({ sourceTheme: null, name: 'My Theme', vars: { ...DEFAULT_CUSTOM_VARS } });
    setImportError('');
  };

  const openEditBuilder = useCallback((theme: AppTheme) => {
    const defaultName = theme.is_preset ? `${theme.name} (Custom)` : theme.name;
    setBuilder({ sourceTheme: theme, name: defaultName, vars: { ...theme.variables } });
    setImportError('');
  }, []);

  const closeBuilder = () => setBuilder(null);

  const updateBuilderVar = (key: keyof ThemeVariables, value: string) => {
    if (!builder) return;
    setBuilder(prev => {
      if (!prev) return prev;
      const next = { ...prev.vars, [key]: value };
      if (key === 'accent-glow') {
        try {
          const rgb = hexToRgb(value);
          next['accent-glow-rgb'] = rgb;
          next['accent-border'] = `rgba(${rgb},0.18)`;
          next['stripe-color'] = `rgba(${rgb},0.15)`;
          // Only auto-update critical-color if it currently matches accent-glow (hasn't been customised)
          if (prev.vars['critical-color'] === prev.vars['accent-glow']) {
            next['critical-color'] = value;
          }
        } catch {}
      }
      return { ...prev, vars: next };
    });
  };

  const handleSave = async () => {
    if (!builder || !builder.name.trim()) return;
    setSaving(true);

    const src = builder.sourceTheme;
    let saved: AppTheme | null = null;

    if (src && !src.is_preset) {
      saved = await updateCustomTheme(src.id, builder.name.trim(), builder.vars);
    } else {
      saved = await saveCustomTheme(builder.name.trim(), builder.vars);
    }

    setSaving(false);
    if (saved) {
      setTheme(saved);
      closeBuilder();
    }
  };

  const handleExport = () => {
    if (!builder) return;
    const payload = JSON.stringify({ name: builder.name, variables: builder.vars }, null, 2);
    navigator.clipboard.writeText(payload);
  };

  const handleImport = async () => {
    if (!builder) return;
    setImportError('');
    try {
      const text = await navigator.clipboard.readText();
      const parsed = JSON.parse(text);
      if (parsed.name && parsed.variables) {
        setBuilder(prev => prev ? {
          ...prev,
          name: parsed.name,
          vars: { ...DEFAULT_CUSTOM_VARS, ...parsed.variables },
        } : prev);
      } else {
        setImportError('Invalid theme JSON');
      }
    } catch {
      setImportError('Could not read clipboard');
    }
  };

  const isEditingCustom = builder?.sourceTheme && !builder.sourceTheme.is_preset;
  const saveLabel = saving ? 'Saving...' : isEditingCustom ? 'Save & Apply' : 'Save as Custom & Apply';

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div className="flex-1 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Panel */}
      <div
        className="w-[480px] flex-shrink-0 h-full flex flex-col border-l"
        style={{
          background: 'var(--bg-secondary)',
          borderColor: 'var(--accent-border)',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b" style={{ borderColor: 'var(--accent-border)' }}>
          <div>
            <div className="text-[8px] tracking-extreme font-mono uppercase mb-1" style={{ color: 'var(--accent-glow)' }}>
              Settings / Themes
            </div>
            <h2 className="text-base font-light tracking-[0.1em] uppercase" style={{ color: 'var(--text-heading)' }}>
              Theme Engine
            </h2>
          </div>
          <button onClick={onClose} className="p-1.5 transition-colors" style={{ color: 'var(--text-muted)' }}
            onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent-glow)')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}>
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {!builder ? (
            <>
              {/* Active theme card */}
              <div className="px-6 py-5 border-b" style={{ borderColor: 'var(--accent-border)' }}>
                <div className="text-[8px] tracking-extreme font-mono uppercase mb-3" style={{ color: 'var(--text-muted)' }}>
                  Active Theme
                </div>
                <div className="flex items-center gap-4 p-4 border" style={{ borderColor: 'var(--accent-glow)', background: 'rgba(var(--accent-glow-rgb),0.04)' }}>
                  <ThemeThumbnail vars={activeTheme.variables} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-2 h-2" style={{ background: activeTheme.variables['accent-glow'] }} />
                      <span className="text-sm font-light tracking-[0.08em]" style={{ color: 'var(--text-heading)' }}>
                        {activeTheme.name}
                      </span>
                      {activeTheme.is_preset && (
                        <span className="text-[7px] font-mono tracking-extreme uppercase px-1.5 py-0.5 border" style={{ borderColor: 'var(--accent-border)', color: 'var(--text-muted)' }}>
                          Preset
                        </span>
                      )}
                    </div>
                    <div className="flex gap-1.5 mt-2">
                      {['accent-glow', 'bg-primary', 'bg-secondary', 'text-heading', 'status-done', 'status-blocked'].map(k => (
                        <div key={k} className="w-4 h-4 border" style={{
                          background: activeTheme.variables[k as keyof ThemeVariables],
                          borderColor: 'var(--accent-border)',
                        }} />
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={() => openEditBuilder(activeTheme)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 border text-[8px] font-mono tracking-extreme uppercase transition-all flex-shrink-0"
                    style={{ borderColor: 'var(--accent-border)', color: 'var(--text-muted)' }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent-glow)'; e.currentTarget.style.color = 'var(--text-heading)'; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--accent-border)'; e.currentTarget.style.color = 'var(--text-muted)'; }}
                    title="Edit this theme"
                  >
                    <Pencil size={10} /> Edit
                  </button>
                </div>
              </div>

              {/* Controls */}
              <div className="px-6 py-4 flex items-center justify-between border-b" style={{ borderColor: 'var(--accent-border)' }}>
                <button
                  onClick={openNewBuilder}
                  className="flex items-center gap-2 px-3 py-2 text-[9px] font-mono tracking-military uppercase border transition-all"
                  style={{ borderColor: 'var(--accent-border)', color: 'var(--text-body)' }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent-glow)'; e.currentTarget.style.color = 'var(--text-heading)'; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--accent-border)'; e.currentTarget.style.color = 'var(--text-body)'; }}
                >
                  <Plus size={11} /> Create Custom Theme
                </button>
                <button
                  onClick={() => setShowInstalled(p => !p)}
                  className="flex items-center gap-1.5 text-[9px] font-mono tracking-technical uppercase transition-colors"
                  style={{ color: showInstalled ? 'var(--accent-glow)' : 'var(--text-muted)' }}
                >
                  {showInstalled ? <Eye size={10} /> : <EyeOff size={10} />}
                  {showInstalled ? 'Show All' : 'Installed Only'}
                </button>
              </div>

              {/* Theme grid */}
              <div className="px-6 py-5">
                <div className="text-[8px] tracking-extreme font-mono uppercase mb-4" style={{ color: 'var(--text-muted)' }}>
                  {showInstalled ? 'Custom Themes' : `Available Themes (${visibleThemes.length})`}
                </div>
                {visibleThemes.length === 0 ? (
                  <p className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                    No custom themes yet. Create one above.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {visibleThemes.map(theme => {
                      const isActive = theme.id === activeTheme.id;
                      return (
                        <div
                          key={theme.id}
                          className="border cursor-pointer transition-all relative group"
                          style={{
                            borderColor: isActive ? 'var(--accent-glow)' : 'var(--accent-border)',
                            background: isActive ? 'rgba(var(--accent-glow-rgb),0.04)' : 'transparent',
                            boxShadow: isActive ? '0 0 10px rgba(var(--accent-glow-rgb),0.15)' : 'none',
                          }}
                          onClick={() => setTheme(theme)}
                          onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-glow)'; }}
                          onMouseLeave={e => { if (!isActive) (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-border)'; }}
                        >
                          <div className="p-3">
                            <ThemeThumbnail vars={theme.variables} />
                          </div>
                          <div className="px-3 pb-3 flex items-center justify-between">
                            <div>
                              <div className="text-[10px] font-light tracking-[0.06em]" style={{ color: 'var(--text-heading)' }}>
                                {theme.name}
                              </div>
                              <div className="flex gap-1 mt-1">
                                {(['accent-glow', 'bg-primary', 'text-heading'] as (keyof ThemeVariables)[]).map(k => (
                                  <div key={k} className="w-2.5 h-2.5" style={{ background: theme.variables[k] }} />
                                ))}
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              {isActive && (
                                <div className="w-4 h-4 flex items-center justify-center" style={{ background: 'var(--accent-glow)' }}>
                                  <Check size={9} color="var(--bg-primary)" />
                                </div>
                              )}
                              <button
                                onClick={e => { e.stopPropagation(); openEditBuilder(theme); }}
                                className="opacity-0 group-hover:opacity-100 p-0.5 transition-opacity"
                                style={{ color: 'var(--text-muted)' }}
                                title={theme.is_preset ? 'Edit (saves as copy)' : 'Edit theme'}
                                onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent-glow)')}
                                onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
                              >
                                <Pencil size={11} />
                              </button>
                              {!theme.is_preset && (
                                <button
                                  onClick={e => { e.stopPropagation(); deleteCustomTheme(theme.id); }}
                                  className="opacity-0 group-hover:opacity-100 p-0.5 transition-opacity"
                                  style={{ color: 'var(--status-blocked)' }}
                                  title="Delete theme"
                                >
                                  <Trash2 size={11} />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            /* ── Theme Builder ── */
            <div className="px-6 py-5">
              <button
                onClick={closeBuilder}
                className="text-[9px] font-mono tracking-technical uppercase mb-5 flex items-center gap-1.5 transition-colors"
                style={{ color: 'var(--text-muted)' }}
                onMouseEnter={e => (e.currentTarget.style.color = 'var(--text-heading)')}
                onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
              >
                ← Back to Themes
              </button>

              <div className="flex items-center gap-3 mb-4">
                <div className="text-[8px] tracking-extreme font-mono uppercase" style={{ color: 'var(--accent-glow)' }}>
                  {builder.sourceTheme ? 'Edit Theme' : 'Theme Builder'}
                </div>
                {builder.sourceTheme && (
                  <span className="text-[7px] font-mono tracking-extreme uppercase px-1.5 py-0.5 border" style={{
                    borderColor: 'var(--accent-border)',
                    color: builder.sourceTheme.is_preset ? 'var(--text-muted)' : 'var(--accent-glow)',
                  }}>
                    {builder.sourceTheme.is_preset ? 'Preset — saves as copy' : 'Custom'}
                  </span>
                )}
              </div>

              {/* Live preview */}
              <div className="border mb-5 p-4" style={{ borderColor: 'var(--accent-border)' }}>
                <div className="text-[8px] tracking-extreme font-mono uppercase mb-3" style={{ color: 'var(--text-muted)' }}>
                  Live Preview
                </div>
                <div className="flex items-center gap-4">
                  <ThemeThumbnail vars={builder.vars} />
                  <div className="flex-1 p-3 border" style={{ background: builder.vars['bg-primary'], border: `1px solid ${builder.vars['accent-glow']}30` }}>
                    <div className="text-[8px] font-mono mb-1" style={{ color: builder.vars['text-heading'] }}>GANTT_RIDER</div>
                    <div className="h-2 w-full mb-1.5" style={{ background: `${builder.vars['accent-glow']}30` }}>
                      <div className="h-full w-3/5" style={{ background: builder.vars['accent-glow'] }} />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="h-1.5 w-8" style={{ background: builder.vars['critical-color'] }} />
                      <div className="text-[7px] font-mono" style={{ color: builder.vars['text-muted'] }}>Critical Path</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Name */}
              <div className="mb-4">
                <label className="block text-[8px] tracking-extreme font-mono uppercase mb-1.5" style={{ color: 'var(--text-muted)' }}>
                  Theme Name
                </label>
                <input
                  value={builder.name}
                  onChange={e => setBuilder(prev => prev ? { ...prev, name: e.target.value } : prev)}
                  className="w-full bg-transparent border px-3 py-2 text-sm font-light outline-none transition-colors"
                  style={{ borderColor: 'var(--accent-border)', color: 'var(--text-heading)' }}
                  onFocus={e => (e.target.style.borderColor = 'var(--accent-glow)')}
                  onBlur={e => (e.target.style.borderColor = 'var(--accent-border)')}
                />
              </div>

              {/* Color pickers */}
              <div className="space-y-2.5 mb-5">
                {VAR_LABELS.map(({ key, label }) => (
                  <div key={key} className="flex items-center justify-between">
                    <span className="text-[9px] font-mono" style={{ color: 'var(--text-body)' }}>{label}</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={builder.vars[key].startsWith('#') ? builder.vars[key] : '#66FCF1'}
                        onChange={e => updateBuilderVar(key, e.target.value)}
                        className="color-swatch"
                      />
                      <span className="text-[9px] font-mono w-20 text-right" style={{ color: 'var(--text-muted)' }}>
                        {builder.vars[key].slice(0, 9)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 mb-3">
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 text-[9px] font-mono tracking-military uppercase transition-all"
                  style={{ background: 'var(--accent-glow)', color: 'var(--bg-primary)', opacity: saving ? 0.7 : 1 }}
                >
                  <Palette size={11} />
                  {saveLabel}
                </button>
                <button onClick={handleExport}
                  className="p-2.5 border text-[9px] font-mono tracking-technical uppercase transition-colors"
                  style={{ borderColor: 'var(--accent-border)', color: 'var(--text-body)' }}
                  title="Export JSON to clipboard"
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-glow)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-border)'; }}
                >
                  <Download size={12} />
                </button>
                <button onClick={handleImport}
                  className="p-2.5 border text-[9px] font-mono tracking-technical uppercase transition-colors"
                  style={{ borderColor: 'var(--accent-border)', color: 'var(--text-body)' }}
                  title="Import JSON from clipboard"
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-glow)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-border)'; }}
                >
                  <Upload size={12} />
                </button>
              </div>
              {importError && (
                <p className="text-[9px] font-mono" style={{ color: 'var(--status-blocked)' }}>{importError}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
