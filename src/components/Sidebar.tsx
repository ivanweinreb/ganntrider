import React, { useState } from 'react';
import { LayoutGrid, Calendar, List, BarChart2, FileText, LogOut, ChevronRight, ChevronDown, Database, Type, Palette, Trash2, ExternalLink, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import type { Project } from '../lib/database.types';
import { useFontScale, type FontScale } from '../contexts/FontScaleContext';
import { useTheme } from '../contexts/ThemeContext';
import ThemePanel from './ThemePanel';

export type ViewMode = 'dashboard' | 'gantt' | 'calendar' | 'table' | 'brief' | 'trash';

interface Props {
  view: ViewMode;
  onView: (v: ViewMode) => void;
  projects: Project[];
  trashedCount: number;
  activeProjectId: string | null;
  onSelectProject: (id: string) => void;
  onSignOut: () => void;
  onSeedData: () => void;
  seeding: boolean;
  displayName: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const NAV = [
  { id: 'dashboard' as ViewMode, label: 'Dashboard',  icon: LayoutGrid },
  { id: 'gantt'     as ViewMode, label: 'Gantt Chart', icon: BarChart2 },
  { id: 'calendar'  as ViewMode, label: 'Calendar',   icon: Calendar },
  { id: 'table'     as ViewMode, label: 'Task Table',  icon: List },
  { id: 'brief'     as ViewMode, label: 'AI Brief',    icon: FileText },
];

const SCALE_OPTIONS: { value: FontScale; label: string; title: string; sizePx: number; height: number }[] = [
  { value: 1, label: 'A', title: 'Small',       sizePx: 9,  height: 18 },
  { value: 2, label: 'A', title: 'Medium',      sizePx: 11, height: 21 },
  { value: 3, label: 'A', title: 'Large',       sizePx: 13, height: 24 },
  { value: 4, label: 'A', title: 'Extra Large', sizePx: 15, height: 28 },
];

export default function Sidebar({ view, onView, projects, trashedCount, activeProjectId, onSelectProject, onSignOut, onSeedData, seeding, displayName, collapsed, onToggleCollapse }: Props) {
  const { scale, setScale } = useFontScale();
  const { activeTheme } = useTheme();
  const [showThemePanel, setShowThemePanel] = useState(false);
  const [projectsCollapsed, setProjectsCollapsed] = useState(false);

  const borderStyle = { borderColor: 'var(--accent-border)' };

  return (
    <>
      {/* Collapsed re-open strip */}
      {collapsed && (
        <div
          className="flex-shrink-0 flex flex-col items-center pt-5 border-r"
          style={{ width: 32, background: 'var(--bg-primary)', borderColor: 'rgba(180,180,180,0.08)' }}
        >
          <button
            onClick={onToggleCollapse}
            className="p-1 transition-colors"
            style={{ color: 'var(--text-muted)', opacity: 0.5 }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--accent-glow)'; (e.currentTarget as HTMLElement).style.opacity = '1'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; (e.currentTarget as HTMLElement).style.opacity = '0.5'; }}
            title="Expand sidebar"
          >
            <PanelLeftOpen size={13} />
          </button>
        </div>
      )}
      <aside
        className="flex-shrink-0 flex flex-col h-full border-r overflow-hidden"
        style={{
          width: collapsed ? 0 : 240,
          minWidth: collapsed ? 0 : 240,
          background: 'var(--bg-primary)',
          borderColor: collapsed ? 'transparent' : 'rgba(180,180,180,0.08)',
          transition: 'width 200ms ease, min-width 200ms ease',
          pointerEvents: collapsed ? 'none' : undefined,
        }}
      >
        {/* Logo */}
        <div className="px-5 py-6 border-b" style={borderStyle}>
          <div className="flex items-center gap-3">
            <div className="w-0.5 h-7 flex-shrink-0" style={{ background: 'var(--accent-glow)' }} />
            <div className="flex-1 min-w-0">
              <div className="font-light text-base tracking-[0.14em] uppercase" style={{ color: 'var(--text-heading)' }}>
                Gantt<span style={{ color: 'var(--accent-glow)' }}>_rider</span>
              </div>
              <div className="text-[8px] tracking-extreme uppercase font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Project Intelligence
              </div>
            </div>
            <button
              onClick={onToggleCollapse}
              className="flex-shrink-0 p-1 transition-colors"
              style={{ color: 'var(--text-muted)', opacity: 0.4 }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--accent-glow)'; (e.currentTarget as HTMLElement).style.opacity = '1'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; (e.currentTarget as HTMLElement).style.opacity = '0.4'; }}
              title="Collapse sidebar"
            >
              <PanelLeftClose size={13} />
            </button>
          </div>
        </div>

        {/* Nav */}
        <nav className="px-3 py-4 border-b space-y-px" style={borderStyle}>
          {NAV.map(({ id, label, icon: Icon }) => {
            const isActive = view === id;
            return (
              <button
                key={id}
                onClick={() => onView(id)}
                className="w-full flex items-center gap-3 px-3 py-2 text-[10px] tracking-technical uppercase transition-all duration-150 font-mono relative group"
                style={{
                  color: isActive ? 'var(--text-heading)' : 'var(--text-muted)',
                  background: isActive ? 'rgba(var(--accent-glow-rgb),0.06)' : 'transparent',
                }}
                onMouseEnter={e => { if (!isActive) { (e.currentTarget as HTMLElement).style.color = 'var(--text-heading)'; (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.03)'; } }}
                onMouseLeave={e => { if (!isActive) { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; (e.currentTarget as HTMLElement).style.background = 'transparent'; } }}
              >
                {isActive && (
                  <div className="absolute left-0 top-0 bottom-0 w-0.5" style={{ background: 'var(--accent-glow)' }} />
                )}
                <Icon size={13} style={{ color: isActive ? 'var(--accent-glow)' : 'var(--text-muted)', opacity: isActive ? 1 : 0.5 }} />
                {label}
              </button>
            );
          })}
        </nav>

        {/* Projects */}
        <div className="flex-1 overflow-y-auto px-3 py-4">
          <button
            onClick={() => setProjectsCollapsed(c => !c)}
            className="w-full flex items-center justify-between px-3 mb-3 group"
            style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}
          >
            <span className="text-[8px] tracking-extreme uppercase font-mono" style={{ color: 'var(--text-muted)', opacity: 0.5 }}>
              Projects
            </span>
            {projectsCollapsed
              ? <ChevronRight size={9} style={{ color: 'var(--text-muted)', opacity: 0.4 }} />
              : <ChevronDown size={9} style={{ color: 'var(--text-muted)', opacity: 0.4 }} />
            }
          </button>
          <div
            className="overflow-hidden transition-all duration-200"
            style={{ maxHeight: projectsCollapsed ? 0 : 1000, opacity: projectsCollapsed ? 0 : 1 }}
          >
          <div className="space-y-px">
            {projects.filter(p => !p.deleted_at && p.status !== 'archived').map(p => {
              const isActive = activeProjectId === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => { onSelectProject(p.id); if (view === 'dashboard' || view === 'trash') onView('gantt'); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-[10px] transition-all duration-150 group font-mono"
                  style={{
                    color: isActive ? 'var(--text-heading)' : 'var(--text-muted)',
                    background: isActive ? 'rgba(255,255,255,0.04)' : 'transparent',
                    opacity: isActive ? 1 : 0.7,
                  }}
                  onMouseEnter={e => { if (!isActive) { (e.currentTarget as HTMLElement).style.opacity = '1'; (e.currentTarget as HTMLElement).style.color = 'var(--text-body)'; } }}
                  onMouseLeave={e => { if (!isActive) { (e.currentTarget as HTMLElement).style.opacity = '0.7'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; } }}
                >
                  <div className="w-1.5 h-1.5 flex-shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                  <span className="truncate tracking-[0.06em]">{p.name}</span>
                  {isActive && (
                    <ChevronRight size={10} className="ml-auto flex-shrink-0" style={{ color: 'var(--accent-glow)' }} />
                  )}
                </button>
              );
            })}
            {projects.filter(p => !p.deleted_at && p.status !== 'archived').length === 0 && (
              <p className="text-[9px] font-mono px-3 py-2 tracking-technical" style={{ color: 'var(--text-muted)', opacity: 0.4 }}>
                No projects
              </p>
            )}
          </div>

          {/* Trash entry */}
          <div className="mt-4 pt-3 border-t" style={{ borderColor: 'rgba(180,180,180,0.06)' }}>
            <button
              onClick={() => onView('trash')}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-[10px] transition-all duration-150 font-mono"
              style={{
                color: view === 'trash' ? 'var(--text-heading)' : 'var(--text-muted)',
                background: view === 'trash' ? 'rgba(255,255,255,0.04)' : 'transparent',
                opacity: view === 'trash' ? 1 : 0.6,
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.opacity = '1'; (e.currentTarget as HTMLElement).style.color = 'var(--text-body)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.opacity = view === 'trash' ? '1' : '0.6'; (e.currentTarget as HTMLElement).style.color = view === 'trash' ? 'var(--text-heading)' : 'var(--text-muted)'; }}
            >
              <Trash2 size={11} style={{ color: view === 'trash' ? 'var(--status-blocked)' : 'var(--text-muted)', opacity: 0.7 }} />
              <span className="tracking-[0.06em]">Trash</span>
              {trashedCount > 0 && (
                <span
                  className="ml-auto text-[8px] font-mono px-1.5 py-0.5 border"
                  style={{ color: 'var(--status-blocked)', borderColor: 'var(--status-blocked)', opacity: 0.7 }}
                >
                  {trashedCount}
                </span>
              )}
            </button>
          </div>
          </div>{/* end collapsible wrapper */}
        </div>

        {/* Footer */}
        <div className="px-3 pb-4 pt-3 border-t space-y-2" style={borderStyle}>
          {/* Active theme indicator + settings */}
          <div className="border px-2 py-2" style={{ borderColor: 'var(--accent-border)' }}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 flex-shrink-0" style={{ background: activeTheme.variables['accent-glow'] }} />
                <span className="text-[8px] tracking-extreme uppercase font-mono truncate max-w-[90px]" style={{ color: 'var(--text-muted)' }}>
                  {activeTheme.name}
                </span>
              </div>
              <button
                onClick={() => setShowThemePanel(true)}
                className="flex items-center gap-1 text-[8px] font-mono tracking-technical uppercase transition-colors"
                style={{ color: 'var(--text-muted)' }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--accent-glow)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
                title="Theme Settings"
              >
                <Palette size={10} /> Themes
              </button>
            </div>
          </div>

          {/* Text size control */}
          <div className="border px-2 pt-2 pb-2.5" style={borderStyle}>
            <div className="flex items-center gap-1.5 mb-2">
              <Type size={9} className="flex-shrink-0" style={{ color: 'var(--text-muted)', opacity: 0.5 }} />
              <span className="text-[8px] tracking-extreme uppercase font-mono" style={{ color: 'var(--text-muted)', opacity: 0.4 }}>
                Text Size
              </span>
            </div>
            <div className="flex items-end gap-1">
              {SCALE_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setScale(opt.value)}
                  title={opt.title}
                  className="flex-1 flex items-center justify-center border transition-all duration-150 font-sans font-normal"
                  style={{
                    fontSize: opt.sizePx,
                    height: opt.height,
                    borderColor: scale === opt.value ? 'var(--accent-glow)' : 'var(--accent-border)',
                    background: scale === opt.value ? 'rgba(var(--accent-glow-rgb),0.10)' : 'transparent',
                    color: scale === opt.value ? 'var(--text-heading)' : 'var(--text-muted)',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={onSeedData}
            disabled={seeding}
            className="w-full flex items-center gap-2 px-3 py-2 text-[9px] tracking-technical uppercase font-mono border transition-all duration-150 disabled:opacity-30"
            style={{ borderColor: 'var(--accent-border)', color: 'var(--text-muted)' }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-glow)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-body)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-border)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
          >
            {seeding ? (
              <div className="w-3 h-3 border border-t-transparent rounded-full animate-spin" style={{ borderColor: 'var(--accent-glow)' }} />
            ) : (
              <Database size={11} style={{ color: 'var(--accent-glow)' }} />
            )}
            {seeding ? 'Seeding...' : 'Load Demo Data'}
          </button>

          <div className="flex items-center justify-between px-2 py-1.5">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 border flex items-center justify-center"
                style={{ borderColor: 'var(--accent-border)', background: 'rgba(var(--accent-glow-rgb),0.06)' }}>
                <span className="text-[9px] font-mono font-medium" style={{ color: 'var(--accent-glow)' }}>
                  {displayName.charAt(0).toUpperCase()}
                </span>
              </div>
              <span className="text-[9px] font-mono tracking-[0.08em] truncate max-w-[90px]" style={{ color: 'var(--text-muted)' }}>
                {displayName}
              </span>
            </div>
            <button onClick={onSignOut}
              className="p-0.5 transition-colors"
              style={{ color: 'var(--text-muted)', opacity: 0.4 }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--status-blocked)'; (e.currentTarget as HTMLElement).style.opacity = '1'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; (e.currentTarget as HTMLElement).style.opacity = '0.4'; }}
            >
              <LogOut size={12} />
            </button>
          </div>

          {/* Credit */}
          <div className="px-2 pt-2 pb-1 border-t" style={{ borderColor: 'rgba(180,180,180,0.07)' }}>
            <p className="text-[7px] font-mono tracking-extreme uppercase mb-1" style={{ color: 'var(--text-muted)', opacity: 0.45 }}>
              Built by
            </p>
            <p className="text-[9px] font-mono tracking-[0.06em] mb-0.5" style={{ color: 'var(--text-muted)', opacity: 0.7 }}>
              Ivan Weinreb
            </p>
            <a
              href="https://kaminoslogic.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 group transition-all"
              style={{ textDecoration: 'none' }}
            >
              <span
                className="text-[8px] font-mono tracking-[0.05em] transition-colors"
                style={{ color: 'var(--text-muted)', opacity: 0.55 }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--accent-glow)'; (e.currentTarget as HTMLElement).style.opacity = '1'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; (e.currentTarget as HTMLElement).style.opacity = '0.55'; }}
              >
                Kaminos Logic Ltd
              </span>
              <ExternalLink size={7} style={{ color: 'var(--text-muted)', opacity: 0.4 }} />
            </a>
          </div>
        </div>
      </aside>

      {showThemePanel && <ThemePanel onClose={() => setShowThemePanel(false)} />}
    </>
  );
}
