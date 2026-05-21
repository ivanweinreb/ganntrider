import React, { useEffect, useState } from 'react';
import { BarChart2, Lock, AlertTriangle, ChevronDown, ChevronRight } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Project, Phase, Task, TaskDependency } from '../lib/database.types';
import { parseDate, formatDate, daysBetween, addDays } from '../lib/dateUtils';

interface SharedData {
  project: Project;
  phases: Phase[];
  tasks: Task[];
  dependencies: TaskDependency[];
}

const DAY_W = 20;
const ROW_H = 34;
const HEADER_H = 44;
const LIST_W = 260;
const BAR_H = 20;

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    todo: '#6b7280',
    'in-progress': '#3b82f6',
    blocked: '#ef4444',
    done: '#22c55e',
  };
  return (
    <span
      className="text-[8px] font-mono tracking-widest uppercase px-1.5 py-0.5 border"
      style={{ color: map[status] ?? '#6b7280', borderColor: map[status] ?? '#6b7280', opacity: 0.9 }}
    >
      {status}
    </span>
  );
}

function ReadOnlyGantt({ tasks, phases, dependencies }: { tasks: Task[]; phases: Phase[]; dependencies: TaskDependency[] }) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const allDates = tasks.flatMap(t => [parseDate(t.start_date), parseDate(t.end_date)]);
  const minDate = allDates.length ? new Date(Math.min(...allDates.map(d => d.getTime()))) : new Date();
  const maxDate = allDates.length ? new Date(Math.max(...allDates.map(d => d.getTime()))) : new Date();
  minDate.setDate(minDate.getDate() - 3);
  maxDate.setDate(maxDate.getDate() + 3);
  const totalDays = Math.max(daysBetween(minDate, maxDate) + 1, 30);
  const totalW = totalDays * DAY_W;

  const phaseMap = Object.fromEntries(phases.map(p => [p.id, p]));
  const grouped: { phase: Phase | null; tasks: Task[] }[] = [];
  const phaseIds = new Set(tasks.map(t => t.phase_id).filter(Boolean));
  phases.filter(p => phaseIds.has(p.id)).forEach(ph => {
    const phaseTasks = tasks.filter(t => t.phase_id === ph.id);
    if (phaseTasks.length) grouped.push({ phase: ph, tasks: phaseTasks });
  });
  const unphased = tasks.filter(t => !t.phase_id);
  if (unphased.length) grouped.push({ phase: null, tasks: unphased });

  const visibleRows: { task: Task; depth: number }[] = [];
  grouped.forEach(g => {
    if (g.phase) {
      if (!collapsed.has(g.phase.id)) {
        g.tasks.forEach(t => visibleRows.push({ task: t, depth: 1 }));
      }
    } else {
      g.tasks.forEach(t => visibleRows.push({ task: t, depth: 0 }));
    }
  });

  const months: { label: string; days: number; startDay: number }[] = [];
  let cursor = new Date(minDate);
  while (cursor <= maxDate) {
    const monthStart = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const monthEnd = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    const start = Math.max(0, daysBetween(minDate, monthStart));
    const end = Math.min(totalDays - 1, daysBetween(minDate, monthEnd));
    months.push({
      label: cursor.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
      days: end - start + 1,
      startDay: start,
    });
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }

  const taskIndex = Object.fromEntries(tasks.map((t, i) => [t.id, i]));
  const rowIndex = Object.fromEntries(visibleRows.map((r, i) => [r.task.id, i]));

  return (
    <div className="flex overflow-hidden rounded border" style={{ borderColor: 'rgba(180,180,180,0.1)', maxHeight: '70vh' }}>
      {/* Task list */}
      <div className="flex-shrink-0 overflow-y-auto" style={{ width: LIST_W, background: 'var(--bg-secondary, #0d1117)' }}>
        <div style={{ height: HEADER_H, background: 'var(--bg-primary, #0a0e17)' }} className="flex items-center px-4 border-b" style2={{ borderColor: 'rgba(180,180,180,0.08)' }}>
          <span className="text-[9px] tracking-widest uppercase font-mono opacity-50">Task</span>
        </div>
        {grouped.map(g => (
          <React.Fragment key={g.phase?.id ?? 'unphased'}>
            {g.phase && (
              <div
                className="flex items-center gap-2 px-3 py-1.5 cursor-pointer select-none border-b"
                style={{ borderColor: 'rgba(180,180,180,0.05)', background: 'rgba(0,0,0,0.2)' }}
                onClick={() => setCollapsed(prev => {
                  const next = new Set(prev);
                  next.has(g.phase!.id) ? next.delete(g.phase!.id) : next.add(g.phase!.id);
                  return next;
                })}
              >
                {collapsed.has(g.phase.id) ? <ChevronRight size={10} className="opacity-40" /> : <ChevronDown size={10} className="opacity-40" />}
                <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: g.phase.color }} />
                <span className="text-[9px] tracking-widest uppercase font-mono flex-1 truncate" style={{ color: g.phase.color }}>{g.phase.name}</span>
              </div>
            )}
            {!collapsed.has(g.phase?.id ?? '') && g.tasks.map(task => (
              <div key={task.id} className="flex items-center gap-2 px-3 py-1.5 border-b"
                style={{ paddingLeft: g.phase ? 20 : 12, height: ROW_H, borderColor: 'rgba(180,180,180,0.04)' }}>
                <span className="text-[11px] font-light truncate flex-1" style={{ color: 'var(--text-body, #c0c8d8)' }}>{task.name}</span>
              </div>
            ))}
          </React.Fragment>
        ))}
      </div>

      {/* Chart */}
      <div className="flex-1 overflow-auto" style={{ background: 'var(--bg-primary, #0a0e17)' }}>
        <div style={{ width: totalW, minWidth: '100%' }}>
          {/* Month header */}
          <div style={{ height: HEADER_H, display: 'flex', alignItems: 'flex-end', paddingBottom: 6 }} className="border-b sticky top-0 z-10"
            style2={{ background: 'var(--bg-primary, #0a0e17)', borderColor: 'rgba(180,180,180,0.08)' }}>
            {months.map((m, i) => (
              <div key={i} style={{ width: m.days * DAY_W, flexShrink: 0 }}
                className="text-[8px] tracking-widest uppercase font-mono px-1 border-r"
                style2={{ color: 'rgba(180,180,180,0.4)', borderColor: 'rgba(180,180,180,0.08)' }}>
                {m.label}
              </div>
            ))}
          </div>

          {/* Rows */}
          <div style={{ position: 'relative' }}>
            {grouped.map(g => (
              <React.Fragment key={g.phase?.id ?? 'unphased'}>
                {g.phase && (
                  <div style={{ height: 28, borderBottom: '1px solid rgba(180,180,180,0.05)', background: 'rgba(0,0,0,0.1)' }} />
                )}
                {!collapsed.has(g.phase?.id ?? '') && g.tasks.map(task => {
                  const start = parseDate(task.start_date);
                  const end = parseDate(task.end_date);
                  const left = daysBetween(minDate, start) * DAY_W;
                  const width = Math.max((daysBetween(start, end) + 1) * DAY_W, DAY_W);
                  const phase = task.phase_id ? phaseMap[task.phase_id] : null;
                  const color = phase?.color ?? '#3b82f6';
                  return (
                    <div key={task.id} style={{ height: ROW_H, position: 'relative', borderBottom: '1px solid rgba(180,180,180,0.04)' }}>
                      <div style={{
                        position: 'absolute',
                        left,
                        top: (ROW_H - BAR_H) / 2,
                        width,
                        height: BAR_H,
                        background: color,
                        opacity: task.status === 'done' ? 0.5 : 0.75,
                        borderRadius: 3,
                      }}>
                        {task.progress > 0 && (
                          <div style={{ width: `${task.progress}%`, height: '100%', background: 'rgba(255,255,255,0.25)', borderRadius: 3 }} />
                        )}
                        {width > 50 && (
                          <span className="absolute inset-0 flex items-center px-1.5 text-[9px] font-mono truncate" style={{ color: 'rgba(255,255,255,0.9)' }}>
                            {task.name}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ShareView({ token }: { token: string }) {
  const [data, setData] = useState<SharedData | null>(null);
  const [loading, setLoading] = useState(true);
  const [invalid, setInvalid] = useState(false);
  const [activeTab, setActiveTab] = useState<'gantt' | 'tasks'>('gantt');

  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data: result, error } = await supabase.rpc('get_shared_project', { p_token: token });
      if (error || !result) {
        setInvalid(true);
      } else {
        setData(result as SharedData);
      }
      setLoading(false);
    })();
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#0a0e17' }}>
        <div className="flex flex-col items-center gap-4">
          <div className="w-px h-10 animate-pulse" style={{ background: '#00d4ff' }} />
          <span className="text-[9px] tracking-widest uppercase font-mono" style={{ color: 'rgba(180,180,180,0.4)' }}>
            Loading project...
          </span>
        </div>
      </div>
    );
  }

  if (invalid || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#0a0e17' }}>
        <div className="text-center max-w-sm px-6">
          <AlertTriangle size={24} className="mx-auto mb-4" style={{ color: '#ef4444', opacity: 0.6 }} />
          <p className="font-light text-sm mb-2" style={{ color: 'rgba(180,180,180,0.7)' }}>This link is no longer valid</p>
          <p className="text-[10px] font-mono tracking-widest uppercase" style={{ color: 'rgba(180,180,180,0.3)' }}>
            The share link may have expired or been revoked
          </p>
        </div>
      </div>
    );
  }

  const { project, phases, tasks, dependencies } = data;
  const totalTasks = tasks.length;
  const doneTasks = tasks.filter(t => t.status === 'done').length;
  const inProgressTasks = tasks.filter(t => t.status === 'in-progress').length;
  const progressPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  return (
    <div className="min-h-screen" style={{ background: '#0a0e17', color: '#c0c8d8', fontFamily: 'inherit' }}>
      {/* Top bar */}
      <div className="border-b px-6 py-3 flex items-center gap-4" style={{ borderColor: 'rgba(180,180,180,0.08)', background: '#0d1117' }}>
        <div className="flex items-center gap-2.5">
          <BarChart2 size={14} style={{ color: '#00d4ff' }} />
          <span className="text-[11px] font-light tracking-[0.14em] uppercase" style={{ color: 'rgba(180,180,180,0.7)' }}>
            Gantt<span style={{ color: '#00d4ff' }}>_rider</span>
          </span>
        </div>
        <div className="w-px h-4 opacity-20" style={{ background: '#c0c8d8' }} />
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full" style={{ background: project.color }} />
          <span className="text-[12px] font-light tracking-wide" style={{ color: '#c0c8d8' }}>{project.name}</span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Lock size={10} style={{ color: 'rgba(180,180,180,0.3)' }} />
          <span className="text-[9px] font-mono tracking-widest uppercase" style={{ color: 'rgba(180,180,180,0.3)' }}>View only</span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Project header */}
        <div className="mb-8">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h1 className="text-2xl font-light tracking-wide mb-1" style={{ color: '#e8ecf4' }}>{project.name}</h1>
              {project.description && (
                <p className="text-sm font-light max-w-2xl" style={{ color: 'rgba(180,180,180,0.5)' }}>{project.description}</p>
              )}
            </div>
            <span className="text-[9px] font-mono tracking-widest uppercase px-2 py-1 border mt-1"
              style={{ color: project.color, borderColor: project.color, opacity: 0.8 }}>
              {project.status}
            </span>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: 'Total Tasks', value: totalTasks },
              { label: 'Completed', value: doneTasks },
              { label: 'In Progress', value: inProgressTasks },
              { label: 'Progress', value: `${progressPct}%` },
            ].map(stat => (
              <div key={stat.label} className="border px-4 py-3" style={{ borderColor: 'rgba(180,180,180,0.08)', background: 'rgba(255,255,255,0.02)' }}>
                <div className="text-xs font-light mb-0.5" style={{ color: 'rgba(180,180,180,0.4)' }}>{stat.label}</div>
                <div className="text-xl font-light" style={{ color: '#e8ecf4' }}>{stat.value}</div>
              </div>
            ))}
          </div>

          {/* Overall progress bar */}
          <div className="mt-3 h-0.5 rounded" style={{ background: 'rgba(180,180,180,0.08)' }}>
            <div className="h-0.5 rounded transition-all" style={{ width: `${progressPct}%`, background: '#00d4ff' }} />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-5 border-b" style={{ borderColor: 'rgba(180,180,180,0.08)' }}>
          {([['gantt', 'Gantt Chart'], ['tasks', 'Task List']] as const).map(([tab, label]) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className="px-4 py-2 text-[10px] font-mono tracking-widest uppercase border-b-2 transition-colors"
              style={{
                borderColor: activeTab === tab ? '#00d4ff' : 'transparent',
                color: activeTab === tab ? '#00d4ff' : 'rgba(180,180,180,0.4)',
                marginBottom: -1,
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Gantt tab */}
        {activeTab === 'gantt' && tasks.length > 0 && (
          <ReadOnlyGantt tasks={tasks} phases={phases} dependencies={dependencies} />
        )}

        {/* Task list tab */}
        {activeTab === 'tasks' && (
          <div className="border rounded" style={{ borderColor: 'rgba(180,180,180,0.08)' }}>
            <div className="grid text-[9px] font-mono tracking-widest uppercase px-4 py-2 border-b"
              style={{ gridTemplateColumns: '1fr 120px 120px 80px 80px', borderColor: 'rgba(180,180,180,0.08)', color: 'rgba(180,180,180,0.3)' }}>
              <span>Task</span><span>Start</span><span>End</span><span>Assignee</span><span>Status</span>
            </div>
            {tasks.map(task => {
              const phase = task.phase_id ? phases.find(p => p.id === task.phase_id) : null;
              return (
                <div key={task.id} className="grid items-center px-4 py-2.5 border-b last:border-0"
                  style={{ gridTemplateColumns: '1fr 120px 120px 80px 80px', borderColor: 'rgba(180,180,180,0.04)' }}>
                  <div className="flex items-center gap-2 min-w-0">
                    {phase && <div className="w-1 h-3.5 rounded-full flex-shrink-0" style={{ background: phase.color }} />}
                    <span className="text-[12px] font-light truncate" style={{ color: '#c0c8d8' }}>{task.name}</span>
                  </div>
                  <span className="text-[10px] font-mono" style={{ color: 'rgba(180,180,180,0.4)' }}>{task.start_date}</span>
                  <span className="text-[10px] font-mono" style={{ color: 'rgba(180,180,180,0.4)' }}>{task.end_date}</span>
                  <span className="text-[10px] font-light truncate" style={{ color: 'rgba(180,180,180,0.5)' }}>{task.assignee || '—'}</span>
                  <StatusBadge status={task.status} />
                </div>
              );
            })}
          </div>
        )}

        {tasks.length === 0 && (
          <div className="text-center py-16">
            <p className="text-sm font-light" style={{ color: 'rgba(180,180,180,0.3)' }}>No tasks in this project</p>
          </div>
        )}
      </div>
    </div>
  );
}
