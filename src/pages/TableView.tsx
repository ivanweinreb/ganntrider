import React, { useState } from 'react';
import { Plus, ChevronUp, ChevronDown, Pencil, Trash2, AlertCircle } from 'lucide-react';
import type { Task, Phase } from '../lib/database.types';
import { formatDisplayDate, businessDaysBetween } from '../lib/dateUtils';
import { supabase } from '../lib/supabase';

interface Props {
  tasks: Task[];
  phases: Phase[];
  onEditTask: (t: Task | null, phaseId?: string) => void;
  onTasksChanged: () => void;
}

const STATUS_COLORS: Record<string, string> = {
  todo: '#9AA0AD', in_progress: '#E07B00', blocked: '#FF003C', done: '#4A8A5A',
};
const STATUS_LABELS: Record<string, string> = {
  todo: 'TODO', in_progress: 'IN PROGRESS', blocked: 'BLOCKED', done: 'DONE',
};

type SortField = 'name' | 'start_date' | 'end_date' | 'status' | 'assignee' | 'progress';

export default function TableView({ tasks, phases, onEditTask, onTasksChanged }: Props) {
  const [sortField, setSortField] = useState<SortField>('start_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [filter, setFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [deleting, setDeleting] = useState<string | null>(null);

  const phaseMap = Object.fromEntries(phases.map(p => [p.id, p]));

  const handleSort = (field: SortField) => {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('asc'); }
  };

  const filtered = tasks
    .filter(t => statusFilter === 'all' || t.status === statusFilter)
    .filter(t => !filter || t.name.toLowerCase().includes(filter.toLowerCase()) || t.assignee.toLowerCase().includes(filter.toLowerCase()))
    .sort((a, b) => {
      let av: string | number = a[sortField] as string | number;
      let bv: string | number = b[sortField] as string | number;
      if (typeof av === 'string') av = av.toLowerCase();
      if (typeof bv === 'string') bv = bv.toLowerCase();
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });

  const handleDelete = async (task: Task) => {
    if (!confirm(`Delete "${task.name}"?`)) return;
    setDeleting(task.id);
    await supabase.from('tasks').delete().eq('id', task.id);
    setDeleting(null);
    onTasksChanged();
  };

  const SortIcon = ({ field }: { field: SortField }) => (
    sortField === field
      ? sortDir === 'asc' ? <ChevronUp size={10} className="text-[#8B1A1A]" /> : <ChevronDown size={10} className="text-[#8B1A1A]" />
      : <ChevronUp size={10} className="opacity-15" />
  );

  const colClass = 'text-[8px] tracking-extreme text-[#9AA0AD]/40 uppercase font-mono px-4 py-3 cursor-pointer hover:text-[#9AA0AD] transition-colors select-none font-light';

  return (
    <div className="flex-1 overflow-hidden flex flex-col bg-[#050505]">
      {/* Toolbar */}
      <div className="flex items-center gap-4 px-5 py-2.5 border-b border-[rgba(180,180,180,0.08)]">
        <button onClick={() => onEditTask(null)}
          className="flex items-center gap-2 px-4 py-2 border border-[rgba(139,26,26,0.4)] text-[#ECF0F2] text-[9px] font-mono tracking-military uppercase hover:border-[#8B1A1A] hover:bg-[rgba(139,26,26,0.08)] transition-all">
          <Plus size={11} /> Add Task
        </button>
        <input
          type="text" value={filter} onChange={e => setFilter(e.target.value)}
          placeholder="Filter tasks..."
          className="bg-transparent border-b border-[rgba(180,180,180,0.15)] text-[#C8CDD6] px-0 py-1.5 text-[11px] font-light focus:outline-none focus:border-[#00F0FF]/40 transition-colors w-48 placeholder-[#9AA0AD]/30"
        />
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="bg-[rgba(255,255,255,0.03)] border border-[rgba(180,180,180,0.10)] text-[#9AA0AD] px-3 py-1.5 text-[9px] font-mono tracking-technical uppercase focus:outline-none focus:border-[rgba(180,180,180,0.25)] transition-colors">
          <option value="all">All Status</option>
          <option value="todo">Todo</option>
          <option value="in_progress">In Progress</option>
          <option value="blocked">Blocked</option>
          <option value="done">Done</option>
        </select>
        <span className="text-[#9AA0AD]/30 text-[9px] font-mono ml-auto tracking-[0.08em]">{filtered.length} tasks</span>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse">
          <thead className="sticky top-0 bg-[#050505] z-10 border-b border-[rgba(180,180,180,0.10)]">
            <tr>
              <th className={`${colClass} text-left w-10`}>#</th>
              <th className={`${colClass} text-left`} onClick={() => handleSort('name')}>
                <span className="flex items-center gap-1">Task <SortIcon field="name" /></span>
              </th>
              <th className={`${colClass} text-left`}>Phase</th>
              <th className={`${colClass} text-left`} onClick={() => handleSort('assignee')}>
                <span className="flex items-center gap-1">Assignee <SortIcon field="assignee" /></span>
              </th>
              <th className={`${colClass} text-left`} onClick={() => handleSort('start_date')}>
                <span className="flex items-center gap-1">Start <SortIcon field="start_date" /></span>
              </th>
              <th className={`${colClass} text-left`} onClick={() => handleSort('end_date')}>
                <span className="flex items-center gap-1">End <SortIcon field="end_date" /></span>
              </th>
              <th className={`${colClass} text-left`}>Dur.</th>
              <th className={`${colClass} text-left`} onClick={() => handleSort('status')}>
                <span className="flex items-center gap-1">Status <SortIcon field="status" /></span>
              </th>
              <th className={`${colClass} text-left`} onClick={() => handleSort('progress')}>
                <span className="flex items-center gap-1">Progress <SortIcon field="progress" /></span>
              </th>
              <th className={`${colClass} text-right`}>—</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((task, i) => {
              const phase = task.phase_id ? phaseMap[task.phase_id] : null;
              const duration = businessDaysBetween(task.start_date, task.end_date);
              const statusColor = STATUS_COLORS[task.status];
              return (
                <tr key={task.id}
                  className="border-b border-[rgba(180,180,180,0.05)] hover:bg-[rgba(255,255,255,0.02)] transition-colors group"
                >
                  <td className="px-4 py-3 text-[#9AA0AD]/25 font-mono text-[9px]">{i + 1}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {task.technical_objective && (
                        <div title="Has technical metadata"
                          className="w-1 h-1 flex-shrink-0"
                          style={{ backgroundColor: '#8B1A1A' }} />
                      )}
                      <span className="text-[#C8CDD6] text-[11px] font-light tracking-[0.04em]">{task.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {phase ? (
                      <span className="text-[9px] font-mono px-2 py-0.5 border tracking-[0.06em]"
                        style={{ color: phase.color, backgroundColor: `${phase.color}10`, borderColor: `${phase.color}25` }}>
                        {phase.name.length > 22 ? phase.name.slice(0, 22) + '…' : phase.name}
                      </span>
                    ) : (
                      <span className="text-[#9AA0AD]/20 text-[10px] font-mono">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[#9AA0AD]/60 text-[10px] font-mono font-light">{task.assignee || '—'}</td>
                  <td className="px-4 py-3 text-[#9AA0AD]/60 text-[10px] font-mono">{formatDisplayDate(task.start_date)}</td>
                  <td className="px-4 py-3 text-[#9AA0AD]/60 text-[10px] font-mono">{formatDisplayDate(task.end_date)}</td>
                  <td className="px-4 py-3 text-[#9AA0AD]/40 text-[10px] font-mono">{duration}d</td>
                  <td className="px-4 py-3">
                    <span className="text-[8px] font-mono tracking-extreme px-1.5 py-0.5 border"
                      style={{ color: statusColor, backgroundColor: `${statusColor}10`, borderColor: `${statusColor}25` }}>
                      {STATUS_LABELS[task.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-px w-16 bg-[rgba(180,180,180,0.08)]">
                        <div className="h-full" style={{ width: `${task.progress}%`, backgroundColor: statusColor }} />
                      </div>
                      <span className="text-[9px] font-mono text-[#9AA0AD]/40">{task.progress}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => onEditTask(task)}
                        className="p-1 text-[#9AA0AD]/40 hover:text-[#ECF0F2] hover:bg-[rgba(255,255,255,0.05)] transition-all">
                        <Pencil size={11} />
                      </button>
                      <button onClick={() => handleDelete(task)} disabled={deleting === task.id}
                        className="p-1 text-[#9AA0AD]/30 hover:text-[#FF003C]/70 hover:bg-[rgba(255,0,60,0.05)] transition-all disabled:opacity-20">
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={10} className="text-center py-16 text-[#9AA0AD]/20">
                  <AlertCircle size={20} className="mx-auto mb-3 opacity-30" />
                  <p className="text-[11px] font-light font-mono tracking-technical uppercase">No tasks found</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
