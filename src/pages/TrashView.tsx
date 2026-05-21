import React, { useState } from 'react';
import { Trash2, RotateCcw, AlertTriangle, X, Folder } from 'lucide-react';
import type { Project } from '../lib/database.types';
import { supabase } from '../lib/supabase';

interface Props {
  trashedProjects: Project[];
  onProjectsChanged: () => void;
}

export default function TrashView({ trashedProjects, onProjectsChanged }: Props) {
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [loading, setLoading] = useState<string | null>(null);

  const handleRestore = async (projectId: string) => {
    setLoading(projectId);
    await supabase.from('projects').update({ deleted_at: null, status: 'active' }).eq('id', projectId);
    setLoading(null);
    onProjectsChanged();
  };

  const handlePermanentDelete = async (projectId: string) => {
    setLoading(projectId);
    await supabase.from('projects').delete().eq('id', projectId);
    setLoading(null);
    setConfirmDelete(null);
    onProjectsChanged();
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  return (
    <div className="flex-1 overflow-y-auto grid-bg" style={{ background: 'var(--bg-primary)' }}>
      <div className="max-w-3xl mx-auto p-8">
        {/* Header */}
        <div className="flex items-end justify-between mb-10">
          <div>
            <p className="text-[9px] tracking-extreme uppercase font-mono mb-2" style={{ color: 'var(--status-blocked)', opacity: 0.7 }}>
              Recycle Bin
            </p>
            <h1 className="text-3xl font-light tracking-[0.06em]" style={{ color: 'var(--text-heading)' }}>
              Trash
            </h1>
          </div>
          {trashedProjects.length > 0 && (
            <span className="text-[9px] font-mono tracking-technical" style={{ color: 'var(--text-muted)' }}>
              {trashedProjects.length} project{trashedProjects.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {/* Warning banner */}
        {trashedProjects.length > 0 && (
          <div className="flex items-start gap-3 border p-4 mb-8"
            style={{ borderColor: 'var(--status-blocked)', background: 'rgba(239,68,68,0.04)' }}>
            <AlertTriangle size={13} className="flex-shrink-0 mt-0.5" style={{ color: 'var(--status-blocked)' }} />
            <p className="text-[10px] font-mono tracking-technical leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Projects in the trash retain all their tasks, phases, and dependencies. You can restore them at any time.
              Permanent deletion is irreversible and will destroy all associated data.
            </p>
          </div>
        )}

        {/* Empty state */}
        {trashedProjects.length === 0 ? (
          <div className="border border-dashed p-16 text-center" style={{ borderColor: 'var(--accent-border)' }}>
            <Trash2 size={32} className="mx-auto mb-4" style={{ color: 'var(--text-muted)', opacity: 0.15 }} />
            <p className="text-sm font-light mb-1" style={{ color: 'var(--text-body)' }}>Trash is empty</p>
            <p className="text-[10px] font-mono tracking-technical" style={{ color: 'var(--text-muted)', opacity: 0.5 }}>
              Projects moved to trash will appear here
            </p>
          </div>
        ) : (
          <div className="space-y-px" style={{ background: 'rgba(180,180,180,0.08)' }}>
            {trashedProjects.map(p => {
              const isConfirming = confirmDelete === p.id;
              const isLoading = loading === p.id;

              return (
                <div
                  key={p.id}
                  className="flex items-center gap-4 p-5 group relative"
                  style={{ background: 'var(--bg-primary)' }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.02)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'var(--bg-primary)')}
                >
                  {/* Color bar */}
                  <div className="w-px h-10 flex-shrink-0 opacity-40" style={{ backgroundColor: p.color }} />

                  {/* Project info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <Folder size={10} style={{ color: 'var(--text-muted)', opacity: 0.5 }} />
                      <span className="text-sm font-light tracking-[0.06em] truncate" style={{ color: 'var(--text-heading)' }}>
                        {p.name}
                      </span>
                    </div>
                    {p.description && (
                      <p className="text-[10px] font-light truncate pl-4" style={{ color: 'var(--text-muted)', opacity: 0.6 }}>
                        {p.description}
                      </p>
                    )}
                    <p className="text-[9px] font-mono tracking-technical pl-4 mt-1" style={{ color: 'var(--text-muted)', opacity: 0.4 }}>
                      Trashed {p.deleted_at ? formatDate(p.deleted_at) : ''}
                    </p>
                  </div>

                  {/* Actions */}
                  {!isConfirming ? (
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                      <button
                        disabled={isLoading}
                        onClick={() => handleRestore(p.id)}
                        title="Restore project"
                        className="flex items-center gap-1.5 px-3 py-1.5 border text-[9px] font-mono tracking-military uppercase transition-all disabled:opacity-30"
                        style={{ borderColor: 'var(--accent-border)', color: 'var(--text-muted)' }}
                        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-glow)'; (e.currentTarget as HTMLElement).style.color = 'var(--accent-glow)'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-border)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
                      >
                        {isLoading ? (
                          <div className="w-3 h-3 border border-t-transparent rounded-full animate-spin" style={{ borderColor: 'var(--accent-glow)' }} />
                        ) : (
                          <RotateCcw size={10} />
                        )}
                        Restore
                      </button>
                      <button
                        onClick={() => setConfirmDelete(p.id)}
                        title="Delete permanently"
                        className="flex items-center gap-1.5 px-3 py-1.5 border text-[9px] font-mono tracking-military uppercase transition-all"
                        style={{ borderColor: 'var(--accent-border)', color: 'var(--status-blocked)', opacity: 0.7 }}
                        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--status-blocked)'; (e.currentTarget as HTMLElement).style.opacity = '1'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-border)'; (e.currentTarget as HTMLElement).style.opacity = '0.7'; }}
                      >
                        <Trash2 size={10} />
                        Delete Permanently
                      </button>
                    </div>
                  ) : (
                    /* Inline permanent delete confirmation */
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <div className="flex items-center gap-1.5 border px-3 py-1.5"
                        style={{ borderColor: 'var(--status-blocked)', background: 'rgba(239,68,68,0.06)' }}>
                        <AlertTriangle size={9} style={{ color: 'var(--status-blocked)' }} />
                        <span className="text-[9px] font-mono tracking-technical" style={{ color: 'var(--status-blocked)' }}>
                          This cannot be undone
                        </span>
                      </div>
                      <button
                        onClick={() => setConfirmDelete(null)}
                        className="p-1.5 transition-colors"
                        style={{ color: 'var(--text-muted)' }}
                        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-heading)'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
                      >
                        <X size={12} />
                      </button>
                      <button
                        disabled={isLoading}
                        onClick={() => handlePermanentDelete(p.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 border text-[9px] font-mono tracking-military uppercase transition-all disabled:opacity-30"
                        style={{ borderColor: 'var(--status-blocked)', color: 'var(--status-blocked)' }}
                      >
                        {isLoading ? (
                          <div className="w-3 h-3 border border-t-transparent rounded-full animate-spin" style={{ borderColor: 'var(--status-blocked)' }} />
                        ) : (
                          <Trash2 size={10} />
                        )}
                        Confirm Delete
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
