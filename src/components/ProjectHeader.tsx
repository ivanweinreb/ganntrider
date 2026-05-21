import React from 'react';
import { Share2 } from 'lucide-react';
import type { Project } from '../lib/database.types';
import type { ViewMode } from './Sidebar';

const VIEW_LABELS: Record<ViewMode, string> = {
  dashboard: 'Dashboard',
  gantt: 'Gantt Chart',
  calendar: 'Calendar',
  table: 'Task Table',
  brief: 'AI Brief',
  trash: 'Trash',
};

interface Props {
  project: Project | null;
  view: ViewMode;
  onShare?: () => void;
}

export default function ProjectHeader({ project, view, onShare }: Props) {
  if (view === 'dashboard') return null;
  return (
    <div className="flex items-center gap-3 px-6 py-2.5 border-b"
      style={{ background: 'var(--bg-primary)', borderColor: 'rgba(180,180,180,0.08)' }}>
      <span className="text-[9px] tracking-extreme uppercase font-mono"
        style={{ color: 'var(--text-muted)' }}>{VIEW_LABELS[view]}</span>
      {project && (
        <>
          <span className="font-mono text-xs" style={{ color: 'var(--text-muted)', opacity: 0.3 }}>/</span>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5" style={{ backgroundColor: project.color }} />
            <span className="text-[11px] font-light tracking-[0.06em] truncate max-w-xs"
              style={{ color: 'var(--text-body)' }}>
              {project.name}
            </span>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="text-[8px] tracking-extreme font-mono uppercase"
              style={{ color: project.color }}>
              {project.status}
            </span>
            {onShare && (
              <button
                onClick={onShare}
                className="flex items-center gap-1.5 px-2.5 py-1 border rounded text-[9px] font-mono tracking-widest uppercase transition-colors"
                style={{ borderColor: 'rgba(180,180,180,0.15)', color: 'var(--text-muted)' }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-glow)';
                  (e.currentTarget as HTMLElement).style.color = 'var(--accent-glow)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.borderColor = 'rgba(180,180,180,0.15)';
                  (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)';
                }}
                title="Share project"
              >
                <Share2 size={10} />
                Share
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
