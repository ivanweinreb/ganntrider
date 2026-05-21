import React, { useState } from 'react';
import { Plus, Folder, CheckCircle2, Clock, AlertTriangle, BarChart2, X, AlertCircle, ArrowRight, Archive, Trash2, MoreHorizontal, RotateCcw } from 'lucide-react';
import type { Project, Task } from '../lib/database.types';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

interface Props {
  projects: Project[];
  tasks: Task[];
  onSelectProject: (id: string) => void;
  onProjectCreated: (p: Project) => void;
  onNavigate: (view: 'gantt') => void;
  onProjectsChanged: () => void;
  onGoToTrash: () => void;
  projectsError?: string | null;
  onRetryLoad?: () => void;
}

type CardMenu = { projectId: string; action: 'confirm-archive' | 'confirm-trash' } | null;

export default function Dashboard({ projects, tasks, onSelectProject, onProjectCreated, onNavigate, onProjectsChanged, onGoToTrash, projectsError, onRetryLoad }: Props) {
  const { user } = useAuth();
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#8B1A1A');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [cardMenu, setCardMenu] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<CardMenu>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const COLORS = ['#8B1A1A', '#3B82F6', '#F59E0B', '#10B981', '#EF4444', '#00F0FF', '#EC4899', '#F97316'];

  const getProjectStats = (projectId: string) => {
    const pt = tasks.filter(t => t.project_id === projectId);
    const done = pt.filter(t => t.status === 'done').length;
    const blocked = pt.filter(t => t.status === 'blocked').length;
    const inProg = pt.filter(t => t.status === 'in_progress').length;
    const progress = pt.length > 0 ? Math.round((done / pt.length) * 100) : 0;
    return { total: pt.length, done, blocked, inProg, progress };
  };

  const totalTasks = tasks.length;
  const doneTasks = tasks.filter(t => t.status === 'done').length;
  const blockedTasks = tasks.filter(t => t.status === 'blocked').length;
  const inProgTasks = tasks.filter(t => t.status === 'in_progress').length;

  const activeProjects = projects.filter(p => !p.deleted_at && p.status === 'active');
  const archivedProjects = projects.filter(p => !p.deleted_at && p.status === 'archived');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError('');
    setCreating(true);
    const { data, error: err } = await supabase.from('projects').insert({
      owner_id: user.id,
      name: name.trim(),
      description: description.trim(),
      color,
    }).select().maybeSingle();
    setCreating(false);
    if (err || !data) { setError(err?.message || 'Failed to create project'); return; }
    onProjectCreated(data);
    setShowCreate(false);
    setName(''); setDescription(''); setColor('#8B1A1A');
  };

  const handleArchive = async (projectId: string) => {
    setActionLoading(true);
    await supabase.from('projects').update({ status: 'archived' }).eq('id', projectId);
    setActionLoading(false);
    setPendingAction(null);
    setCardMenu(null);
    onProjectsChanged();
  };

  const handleTrash = async (projectId: string) => {
    setActionLoading(true);
    await supabase.from('projects').update({ deleted_at: new Date().toISOString() }).eq('id', projectId);
    setActionLoading(false);
    setPendingAction(null);
    setCardMenu(null);
    onProjectsChanged();
  };

  const handleRestoreArchived = async (projectId: string) => {
    await supabase.from('projects').update({ status: 'active' }).eq('id', projectId);
    onProjectsChanged();
  };

  const handleTrashArchived = async (projectId: string) => {
    await supabase.from('projects').update({ deleted_at: new Date().toISOString() }).eq('id', projectId);
    onProjectsChanged();
  };

  const ProjectCard = ({ p, isArchived = false }: { p: Project; isArchived?: boolean }) => {
    const stats = getProjectStats(p.id);
    const menuOpen = cardMenu === p.id;
    const pending = pendingAction?.projectId === p.id ? pendingAction.action : null;

    return (
      <div
        className="p-6 transition-all duration-200 group relative overflow-hidden"
        style={{ background: 'var(--bg-primary)', opacity: isArchived ? 0.75 : 1 }}
        onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.02)')}
        onMouseLeave={e => (e.currentTarget.style.background = 'var(--bg-primary)')}
      >
        <div className="absolute top-0 left-0 right-0 h-px opacity-30 group-hover:opacity-60 transition-opacity"
          style={{ backgroundColor: p.color }} />

        {/* Confirmation overlay */}
        {pending && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 px-6"
            style={{ background: 'rgba(0,0,0,0.85)' }}>
            <AlertTriangle size={16} style={{ color: pending === 'confirm-trash' ? 'var(--status-blocked)' : 'var(--accent-glow)' }} />
            <p className="text-[10px] font-mono tracking-technical text-center" style={{ color: 'var(--text-body)' }}>
              {pending === 'confirm-archive'
                ? 'Archive this project? It will be hidden from the active list but can be restored.'
                : 'Move to Trash? The project and all its tasks will be soft-deleted. You can restore it from the Trash view.'}
            </p>
            <div className="flex gap-2 mt-1">
              <button
                onClick={() => { setPendingAction(null); setCardMenu(null); }}
                className="px-3 py-1.5 border text-[9px] font-mono tracking-military uppercase transition-all"
                style={{ borderColor: 'var(--accent-border)', color: 'var(--text-muted)' }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-heading)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
              >
                Cancel
              </button>
              <button
                disabled={actionLoading}
                onClick={() => pending === 'confirm-archive' ? handleArchive(p.id) : handleTrash(p.id)}
                className="px-3 py-1.5 border text-[9px] font-mono tracking-military uppercase transition-all disabled:opacity-40 flex items-center gap-1.5"
                style={{
                  borderColor: pending === 'confirm-trash' ? 'var(--status-blocked)' : 'var(--accent-glow)',
                  color: pending === 'confirm-trash' ? 'var(--status-blocked)' : 'var(--accent-glow)',
                }}
              >
                {actionLoading ? <div className="w-3 h-3 border border-t-transparent rounded-full animate-spin" /> : null}
                {pending === 'confirm-archive' ? 'Archive' : 'Move to Trash'}
              </button>
            </div>
          </div>
        )}

        <div className="flex items-start justify-between mb-4">
          <div
            className="flex items-start gap-3 flex-1 cursor-pointer min-w-0"
            onClick={() => { if (!isArchived && !pending) { onSelectProject(p.id); onNavigate('gantt'); } }}
          >
            <div className="w-px h-8 mt-0.5 flex-shrink-0" style={{ backgroundColor: p.color }} />
            <div className="min-w-0">
              <h3 className="font-light text-sm tracking-[0.06em] leading-snug truncate" style={{ color: 'var(--text-heading)' }}>
                {p.name}
              </h3>
              <span className="text-[9px] font-mono tracking-extreme uppercase mt-1 inline-block"
                style={{ color: isArchived ? 'var(--text-muted)' : p.color }}>
                {isArchived ? 'archived' : p.status}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1 flex-shrink-0 ml-2">
            {isArchived ? (
              <>
                <button
                  onClick={() => handleRestoreArchived(p.id)}
                  title="Restore to active"
                  className="p-1.5 transition-all opacity-0 group-hover:opacity-100"
                  style={{ color: 'var(--text-muted)' }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--accent-glow)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
                >
                  <RotateCcw size={11} />
                </button>
                <button
                  onClick={() => handleTrashArchived(p.id)}
                  title="Move to Trash"
                  className="p-1.5 transition-all opacity-0 group-hover:opacity-100"
                  style={{ color: 'var(--text-muted)' }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--status-blocked)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
                >
                  <Trash2 size={11} />
                </button>
              </>
            ) : (
              <div className="relative">
                <button
                  onClick={e => { e.stopPropagation(); setCardMenu(menuOpen ? null : p.id); }}
                  className="p-1.5 transition-all opacity-0 group-hover:opacity-100"
                  style={{ color: 'var(--text-muted)' }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-heading)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
                >
                  <MoreHorizontal size={13} />
                </button>
                {menuOpen && (
                  <div
                    className="absolute right-0 top-full mt-1 border z-20 min-w-[140px] py-1"
                    style={{ background: 'var(--bg-secondary, var(--bg-primary))', borderColor: 'var(--accent-border)' }}
                    onClick={e => e.stopPropagation()}
                  >
                    <button
                      onClick={() => { setPendingAction({ projectId: p.id, action: 'confirm-archive' }); setCardMenu(null); }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-[10px] font-mono tracking-technical text-left transition-colors"
                      style={{ color: 'var(--text-muted)' }}
                      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-heading)'; (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.04)'; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                    >
                      <Archive size={11} />
                      Archive
                    </button>
                    <button
                      onClick={() => { setPendingAction({ projectId: p.id, action: 'confirm-trash' }); setCardMenu(null); }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-[10px] font-mono tracking-technical text-left transition-colors"
                      style={{ color: 'var(--status-blocked)' }}
                      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.04)'; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                    >
                      <Trash2 size={11} />
                      Move to Trash
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div
          className={isArchived ? '' : 'cursor-pointer'}
          onClick={() => { if (!isArchived && !pending) { onSelectProject(p.id); onNavigate('gantt'); } }}
        >
          {p.description && (
            <p className="text-xs font-light mb-4 line-clamp-2 leading-relaxed pl-4" style={{ color: 'var(--text-muted)' }}>
              {p.description}
            </p>
          )}
          <div className="pl-4">
            <div className="flex justify-between mb-1.5">
              <span className="text-[8px] uppercase tracking-extreme font-mono" style={{ color: 'var(--text-muted)' }}>Completion</span>
              <span className="font-mono text-[10px] font-light" style={{ color: 'var(--text-heading)' }}>{stats.progress}%</span>
            </div>
            <div className="h-px" style={{ background: 'rgba(180,180,180,0.08)' }}>
              <div className="h-full transition-all duration-500"
                style={{ width: `${stats.progress}%`, backgroundColor: isArchived ? 'var(--text-muted)' : p.color }} />
            </div>
            <div className="flex gap-5 mt-3 text-[9px] font-mono" style={{ color: 'var(--text-muted)' }}>
              <span><span style={{ color: 'var(--status-done)' }}>{stats.done}</span> done</span>
              <span><span style={{ color: 'var(--status-progress)' }}>{stats.inProg}</span> active</span>
              {stats.blocked > 0 && <span><span style={{ color: 'var(--status-blocked)' }}>{stats.blocked}</span> blocked</span>}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className="flex-1 overflow-y-auto grid-bg"
      style={{ background: 'var(--bg-primary)' }}
      onClick={() => { setCardMenu(null); }}
    >
      <div className="max-w-5xl mx-auto p-8">
        {/* Header */}
        <div className="flex items-end justify-between mb-10">
          <div>
            <p className="text-[9px] tracking-extreme uppercase font-mono mb-2" style={{ color: 'var(--accent-glow)' }}>
              Command Overview
            </p>
            <h1 className="text-3xl font-light tracking-[0.06em]" style={{ color: 'var(--text-heading)' }}>
              Project Status
            </h1>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2.5 px-5 py-2.5 border text-[10px] font-mono tracking-military uppercase transition-all duration-200 accent-btn"
            style={{ color: 'var(--text-heading)' }}
          >
            <Plus size={12} />
            New Project
          </button>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-4 gap-px mb-px" style={{ background: 'rgba(180,180,180,0.08)' }}>
          {[
            { label: 'Active Projects', value: activeProjects.length, icon: Folder, colorVar: 'var(--accent-glow)' },
            { label: 'Total Tasks',     value: totalTasks,    icon: BarChart2,     colorVar: 'var(--text-muted)' },
            { label: 'In Progress',     value: inProgTasks,   icon: Clock,         colorVar: 'var(--status-progress)' },
            { label: 'Blocked',         value: blockedTasks,  icon: AlertTriangle, colorVar: 'var(--status-blocked)' },
          ].map(({ label, value, icon: Icon, colorVar }) => (
            <div key={label} className="p-6" style={{ background: 'var(--bg-primary)' }}>
              <div className="flex items-start justify-between mb-4">
                <Icon size={13} style={{ color: colorVar }} />
                <span className="text-[8px] tracking-extreme font-mono uppercase" style={{ color: 'var(--text-muted)' }}>{label}</span>
              </div>
              <div className="text-3xl font-light font-mono" style={{ color: colorVar }}>{value}</div>
            </div>
          ))}
        </div>

        {/* Overall progress */}
        {totalTasks > 0 && (
          <div className="border p-5 mb-8 mt-4" style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'var(--accent-border)' }}>
            <div className="flex items-center justify-between mb-3">
              <span className="text-[9px] tracking-extreme uppercase font-mono" style={{ color: 'var(--text-muted)' }}>Overall Completion</span>
              <span className="font-mono text-sm font-light" style={{ color: 'var(--text-heading)' }}>{Math.round((doneTasks / totalTasks) * 100)}%</span>
            </div>
            <div className="h-px overflow-hidden" style={{ background: 'rgba(180,180,180,0.08)' }}>
              <div className="h-full transition-all duration-700" style={{ width: `${(doneTasks / totalTasks) * 100}%`, background: 'var(--accent-glow)' }} />
            </div>
            <div className="flex gap-6 mt-3 text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
              <span className="flex items-center gap-1.5"><CheckCircle2 size={10} style={{ color: 'var(--status-done)' }} />{doneTasks} done</span>
              <span className="flex items-center gap-1.5"><Clock size={10} style={{ color: 'var(--status-progress)' }} />{inProgTasks} active</span>
              <span className="flex items-center gap-1.5"><AlertTriangle size={10} style={{ color: 'var(--status-blocked)' }} />{blockedTasks} blocked</span>
            </div>
          </div>
        )}

        {/* Active projects section */}
        <div className="flex items-center gap-4 mb-5">
          <span className="text-[8px] tracking-extreme uppercase font-mono" style={{ color: 'var(--text-muted)', opacity: 0.5 }}>Project Roster</span>
          <div className="flex-1 h-px" style={{ background: 'rgba(180,180,180,0.08)' }} />
        </div>

        {projectsError ? (
          <div className="border border-dashed p-16 text-center" style={{ borderColor: 'var(--accent-border)' }}>
            <AlertCircle size={28} className="mx-auto mb-4" style={{ color: '#EF4444', opacity: 0.7 }} />
            <p className="text-sm font-light mb-2" style={{ color: 'var(--text-body)' }}>Failed to load projects</p>
            <p className="text-xs font-light mb-6 font-mono" style={{ color: 'var(--text-muted)' }}>{projectsError}</p>
            {onRetryLoad && (
              <button onClick={onRetryLoad}
                className="text-[10px] border px-4 py-2 transition-all font-mono tracking-military uppercase accent-btn"
                style={{ color: 'var(--text-body)' }}>
                Retry
              </button>
            )}
          </div>
        ) : activeProjects.length === 0 ? (
          <div className="border border-dashed p-16 text-center" style={{ borderColor: 'var(--accent-border)' }}>
            <Folder size={32} className="mx-auto mb-4" style={{ color: 'var(--text-muted)', opacity: 0.2 }} />
            <p className="text-sm font-light mb-2" style={{ color: 'var(--text-body)' }}>No active projects</p>
            <p className="text-xs font-light mb-6" style={{ color: 'var(--text-muted)' }}>
              Use Load Demo Data in the sidebar for a fully-seeded engineering scenario.
            </p>
            <button onClick={() => setShowCreate(true)}
              className="text-[10px] border px-4 py-2 transition-all font-mono tracking-military uppercase accent-btn"
              style={{ color: 'var(--text-body)' }}>
              Create Project
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-px" style={{ background: 'rgba(180,180,180,0.08)' }}>
            {activeProjects.map(p => <ProjectCard key={p.id} p={p} />)}
          </div>
        )}

        {/* Archived section */}
        {archivedProjects.length > 0 && (
          <>
            <div className="flex items-center gap-4 mt-10 mb-5">
              <Archive size={10} style={{ color: 'var(--text-muted)', opacity: 0.5 }} />
              <span className="text-[8px] tracking-extreme uppercase font-mono" style={{ color: 'var(--text-muted)', opacity: 0.5 }}>Archived</span>
              <div className="flex-1 h-px" style={{ background: 'rgba(180,180,180,0.08)' }} />
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-px" style={{ background: 'rgba(180,180,180,0.08)' }}>
              {archivedProjects.map(p => <ProjectCard key={p.id} p={p} isArchived />)}
            </div>
          </>
        )}

        {/* Trash link */}
        <div className="mt-8 flex justify-center">
          <button
            onClick={onGoToTrash}
            className="flex items-center gap-2 text-[9px] font-mono tracking-technical uppercase transition-colors"
            style={{ color: 'var(--text-muted)', opacity: 0.4 }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.opacity = '1'; (e.currentTarget as HTMLElement).style.color = 'var(--status-blocked)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.opacity = '0.4'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
          >
            <Trash2 size={10} />
            View Trash
          </button>
        </div>
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-6"
          onClick={() => setShowCreate(false)}>
          <div className="border w-full max-w-md p-8 relative grid-bg"
            style={{ background: 'var(--bg-primary)', borderColor: 'var(--accent-border)' }}
            onClick={e => e.stopPropagation()}>
            <div className="absolute top-0 left-0 w-6 h-px" style={{ background: 'var(--accent-glow)' }} />
            <div className="absolute top-0 left-0 w-px h-6" style={{ background: 'var(--accent-glow)' }} />
            <div className="absolute bottom-0 right-0 w-6 h-px opacity-40" style={{ background: 'var(--accent-glow)' }} />
            <div className="absolute bottom-0 right-0 w-px h-6 opacity-40" style={{ background: 'var(--accent-glow)' }} />

            <button onClick={() => setShowCreate(false)}
              className="absolute top-4 right-4 transition-colors"
              style={{ color: 'var(--text-muted)' }}
              onMouseEnter={e => (e.currentTarget.style.color = 'var(--text-heading)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}>
              <X size={14} />
            </button>

            <p className="text-[8px] tracking-extreme font-mono uppercase mb-1" style={{ color: 'var(--accent-glow)' }}>Initialize</p>
            <h2 className="font-light text-lg tracking-[0.08em] mb-7" style={{ color: 'var(--text-heading)' }}>New Project</h2>

            <form onSubmit={handleCreate} className="space-y-6">
              <div>
                <label className="block text-[9px] tracking-extreme uppercase mb-2 font-mono" style={{ color: 'var(--text-muted)' }}>
                  Project Name
                </label>
                <input type="text" value={name} onChange={e => setName(e.target.value)} required
                  className="w-full bg-transparent border-b px-0 py-2.5 text-sm font-light focus:outline-none transition-colors"
                  style={{ borderColor: 'var(--accent-border)', color: 'var(--text-heading)' }}
                  onFocus={e => (e.target.style.borderColor = 'var(--accent-glow)')}
                  onBlur={e => (e.target.style.borderColor = 'var(--accent-border)')}
                  placeholder="e.g., Solar Grid Deployment Phase III" />
              </div>
              <div>
                <label className="block text-[9px] tracking-extreme uppercase mb-2 font-mono" style={{ color: 'var(--text-muted)' }}>
                  Description
                </label>
                <textarea value={description} onChange={e => setDescription(e.target.value)} rows={2}
                  className="w-full bg-transparent border-b px-0 py-2.5 text-sm font-light focus:outline-none transition-colors resize-none"
                  style={{ borderColor: 'var(--accent-border)', color: 'var(--text-heading)' }}
                  onFocus={e => (e.target.style.borderColor = 'var(--accent-glow)')}
                  onBlur={e => (e.target.style.borderColor = 'var(--accent-border)')}
                  placeholder="Project scope and objectives..." />
              </div>
              <div>
                <label className="block text-[9px] tracking-extreme uppercase mb-2 font-mono" style={{ color: 'var(--text-muted)' }}>
                  Project Color
                </label>
                <div className="flex gap-2 flex-wrap mt-1">
                  {COLORS.map(c => (
                    <button key={c} type="button" onClick={() => setColor(c)}
                      className={`w-5 h-5 transition-all duration-150 ${color === c ? 'ring-1 ring-white ring-offset-1' : 'opacity-60 hover:opacity-100'}`}
                      style={{ backgroundColor: c, ringOffsetColor: 'var(--bg-primary)' }} />
                  ))}
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 text-[11px] border-l-2 pl-3 py-1"
                  style={{ color: 'var(--status-blocked)', borderColor: 'var(--status-blocked)' }}>
                  <AlertCircle size={11} className="flex-shrink-0" />
                  <span className="font-light">{error}</span>
                </div>
              )}

              <button type="submit" disabled={creating}
                className="w-full py-3 border text-[10px] font-mono tracking-military uppercase transition-all disabled:opacity-30 flex items-center justify-center gap-2 accent-btn"
                style={{ color: 'var(--text-heading)' }}>
                {creating ? (
                  <div className="w-3 h-3 border border-t-transparent rounded-full animate-spin" style={{ borderColor: 'var(--accent-glow)' }} />
                ) : (
                  <>Initialize Project <ArrowRight size={11} /></>
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
