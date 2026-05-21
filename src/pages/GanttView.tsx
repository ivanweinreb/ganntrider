import React, { useRef, useState, useCallback, useMemo, useEffect } from 'react';
import { Plus, ChevronRight, ChevronDown, ZoomIn, ZoomOut, AlertTriangle, Target, Layers, Activity, Printer, HelpCircle, X, Mouse, MoveHorizontal, Maximize2, GitMerge, Search, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import type { Task, Phase, TaskDependency } from '../lib/database.types';
import { parseDate, formatDate, daysBetween, addDays } from '../lib/dateUtils';
import { supabase } from '../lib/supabase';
import { computeCPM } from '../lib/cpm';
import { propagateDependencies } from '../lib/dependencyPropagation';

interface Props {
  projectId: string;
  tasks: Task[];
  phases: Phase[];
  dependencies: TaskDependency[];
  onTasksChanged: () => void;
  onEditTask: (task: Task | null, phaseId?: string) => void;
  onManagePhases: () => void;
}

const DAY_WIDTHS = [14, 20, 28, 40];
const ROW_H = 36;
const HEADER_H = 48;
const LIST_W = 290;
const BAR_H = 22;

interface DepDrag {
  fromTaskId: string;
  // SVG canvas coords (relative to the inner div, accounting for scroll)
  fromX: number;
  fromY: number;
  currentX: number;
  currentY: number;
}

export default function GanttView({ projectId, tasks, phases, dependencies, onTasksChanged, onEditTask, onManagePhases }: Props) {
  const chartScrollRef = useRef<HTMLDivElement>(null);
  const listScrollRef = useRef<HTMLDivElement>(null);
  const syncingRef = useRef(false);

  const [zoom, setZoom] = useState(1);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [showCritical, setShowCritical] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [taskListCollapsed, setTaskListCollapsed] = useState(false);

  // Task bar drag state
  const [dragging, setDragging] = useState<{
    taskId: string;
    type: 'move' | 'resize-start' | 'resize-end';
    startX: number;
    origStart: string;
    origEnd: string;
  } | null>(null);
  const [dragPreview, setDragPreview] = useState<{ taskId: string; start: string; end: string } | null>(null);

  // Dependency draw state
  const [depDrag, setDepDrag] = useState<DepDrag | null>(null);
  const [depHoverTaskId, setDepHoverTaskId] = useState<string | null>(null);
  // Brief error flash when a dep drop is rejected
  const [depError, setDepError] = useState<string | null>(null);

  const DAY_W = DAY_WIDTHS[zoom];

  const cpmMap = useMemo(() => computeCPM(tasks, dependencies), [tasks, dependencies]);

  const minDate = useMemo(() => {
    if (tasks.length === 0) return new Date();
    const dates = tasks.map(t => parseDate(t.start_date));
    const min = new Date(Math.min(...dates.map(d => d.getTime())));
    min.setDate(min.getDate() - 7);
    return min;
  }, [tasks]);

  const maxDate = useMemo(() => {
    if (tasks.length === 0) { const d = new Date(); d.setDate(d.getDate() + 90); return d; }
    const dates = tasks.map(t => parseDate(t.end_date));
    const max = new Date(Math.max(...dates.map(d => d.getTime())));
    max.setDate(max.getDate() + 14);
    return max;
  }, [tasks]);

  const totalDays = useMemo(() =>
    Math.ceil((maxDate.getTime() - minDate.getTime()) / 86400000) + 1,
    [minDate, maxDate]
  );

  const dateToX = useCallback((dateStr: string) => {
    const d = parseDate(dateStr);
    return Math.round((d.getTime() - minDate.getTime()) / 86400000) * DAY_W;
  }, [minDate, DAY_W]);

  const todayX = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.round((today.getTime() - minDate.getTime()) / 86400000) * DAY_W;
  }, [minDate, DAY_W]);

  const scrollToToday = useCallback(() => {
    if (!chartScrollRef.current) return;
    const vw = chartScrollRef.current.clientWidth;
    chartScrollRef.current.scrollLeft = Math.max(0, todayX - vw / 2);
  }, [todayX]);

  useEffect(() => { scrollToToday(); }, [zoom, scrollToToday]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'h') {
        e.preventDefault();
        setShowHelp(v => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    const t = setTimeout(scrollToToday, 50);
    return () => clearTimeout(t);
  }, [scrollToToday]);

  const handleChartScroll = useCallback(() => {
    if (syncingRef.current || !listScrollRef.current || !chartScrollRef.current) return;
    syncingRef.current = true;
    listScrollRef.current.scrollTop = chartScrollRef.current.scrollTop;
    syncingRef.current = false;
  }, []);

  const handleListScroll = useCallback(() => {
    if (syncingRef.current || !chartScrollRef.current || !listScrollRef.current) return;
    syncingRef.current = true;
    chartScrollRef.current.scrollTop = listScrollRef.current.scrollTop;
    syncingRef.current = false;
  }, []);

  const months = useMemo(() => {
    const result: { label: string; x: number; width: number }[] = [];
    const cur = new Date(minDate);
    while (cur <= maxDate) {
      const x = Math.round((cur.getTime() - minDate.getTime()) / 86400000) * DAY_W;
      const label = cur.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      const daysInM = new Date(cur.getFullYear(), cur.getMonth() + 1, 0).getDate() - cur.getDate() + 1;
      const clampedDays = Math.min(daysInM, Math.ceil((maxDate.getTime() - cur.getTime()) / 86400000) + 1);
      result.push({ label, x, width: clampedDays * DAY_W });
      cur.setMonth(cur.getMonth() + 1);
      cur.setDate(1);
    }
    return result;
  }, [minDate, maxDate, DAY_W]);

  const weeks = useMemo(() => {
    const result: { label: string; x: number }[] = [];
    const cur = new Date(minDate);
    while (cur.getDay() !== 1) cur.setDate(cur.getDate() + 1);
    while (cur <= maxDate) {
      const x = Math.round((cur.getTime() - minDate.getTime()) / 86400000) * DAY_W;
      result.push({ label: cur.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' }), x });
      cur.setDate(cur.getDate() + 7);
    }
    return result;
  }, [minDate, maxDate, DAY_W]);

  const phaseGroups = useMemo(() => {
    const ungrouped = tasks.filter(t => !t.phase_id);
    return [
      ...phases.map(p => ({ phase: p, tasks: tasks.filter(t => t.phase_id === p.id) })),
      ...(ungrouped.length > 0 ? [{ phase: null, tasks: ungrouped }] : []),
    ];
  }, [phases, tasks]);

  // Build a stable map: taskId → { barX, barRight, rowY (center) }
  // Used both for dep arrows and for hit-testing during dep-drag
  const taskLayoutMap = useMemo(() => {
    const map = new Map<string, { barX: number; barRight: number; rowY: number }>();
    let y = 0;
    for (const { phase, tasks: pt } of phaseGroups) {
      const phaseId = phase?.id ?? '__none__';
      y += ROW_H; // phase header row
      if (!collapsed.has(phaseId)) {
        for (const t of pt) {
          const rowY = y + ROW_H / 2;
          const x = dateToX(t.start_date);
          const w = Math.max((daysBetween(t.start_date, t.end_date) + 1) * DAY_W, DAY_W);
          map.set(t.id, { barX: x, barRight: x + w, rowY });
          y += ROW_H;
        }
      }
    }
    return map;
  }, [phaseGroups, collapsed, dateToX, DAY_W]);

  // Elbow-routed dependency arrows using stable taskLayoutMap
  const depArrows = useMemo(() => {
    if (zoom < 1) return [];
    return dependencies.map(dep => {
      const predLayout = taskLayoutMap.get(dep.predecessor_id);
      const succLayout = taskLayoutMap.get(dep.successor_id);
      if (!predLayout || !succLayout) return null;
      const isCrit = showCritical &&
        (cpmMap.get(dep.predecessor_id)?.isCritical ?? false) &&
        (cpmMap.get(dep.successor_id)?.isCritical ?? false);
      return {
        x1: predLayout.barRight,
        y1: predLayout.rowY,
        x2: succLayout.barX,
        y2: succLayout.rowY,
        id: dep.id,
        isCrit,
      };
    }).filter(Boolean) as { x1: number; y1: number; x2: number; y2: number; id: string; isCrit: boolean }[];
  }, [dependencies, taskLayoutMap, zoom, cpmMap, showCritical]);

  // Cycle detection: can we reach targetId from sourceId through existing deps?
  const wouldCreateCycle = useCallback((sourceId: string, targetId: string): boolean => {
    if (sourceId === targetId) return true;
    const successorsOf = new Map<string, string[]>();
    tasks.forEach(t => successorsOf.set(t.id, []));
    dependencies.forEach(d => successorsOf.get(d.predecessor_id)?.push(d.successor_id));
    // BFS from targetId; if we reach sourceId, adding source→target creates a cycle
    const queue = [targetId];
    const visited = new Set<string>();
    while (queue.length > 0) {
      const id = queue.shift()!;
      if (id === sourceId) return true;
      if (visited.has(id)) continue;
      visited.add(id);
      for (const s of successorsOf.get(id) ?? []) queue.push(s);
    }
    return false;
  }, [tasks, dependencies]);

  // Convert window mouse coords to canvas (inner div) coords
  const toCanvasCoords = useCallback((clientX: number, clientY: number) => {
    const el = chartScrollRef.current;
    if (!el) return { x: clientX, y: clientY };
    const rect = el.getBoundingClientRect();
    return {
      x: clientX - rect.left + el.scrollLeft,
      y: clientY - rect.top + el.scrollTop - HEADER_H,
    };
  }, []);

  // Find which task the canvas point hits (within bar bounds)
  const hitTestTask = useCallback((canvasX: number, canvasY: number): string | null => {
    for (const [taskId, { barX, barRight, rowY }] of taskLayoutMap) {
      const barTop = rowY - BAR_H / 2;
      const barBot = rowY + BAR_H / 2;
      if (canvasX >= barX && canvasX <= barRight && canvasY >= barTop && canvasY <= barBot) {
        return taskId;
      }
    }
    return null;
  }, [taskLayoutMap]);

  // ── Task bar drag ──────────────────────────────────────────────────────────

  const handleMouseDown = (e: React.MouseEvent, task: Task, type: 'move' | 'resize-start' | 'resize-end') => {
    e.preventDefault();
    e.stopPropagation();
    setDragging({ taskId: task.id, type, startX: e.clientX, origStart: task.start_date, origEnd: task.end_date });
    setDragPreview({ taskId: task.id, start: task.start_date, end: task.end_date });
  };

  // ── Dependency draw port mousedown ─────────────────────────────────────────

  const handleDepPortMouseDown = useCallback((e: React.MouseEvent, task: Task) => {
    e.preventDefault();
    e.stopPropagation();
    const layout = taskLayoutMap.get(task.id);
    if (!layout) return;
    const { x, y } = toCanvasCoords(e.clientX, e.clientY);
    setDepDrag({
      fromTaskId: task.id,
      fromX: layout.barRight,
      fromY: layout.rowY,
      currentX: x,
      currentY: y,
    });
    setDepHoverTaskId(null);
  }, [taskLayoutMap, toCanvasCoords]);

  // ── Unified mousemove ──────────────────────────────────────────────────────

  const handleMouseMove = useCallback((e: MouseEvent) => {
    // Task bar drag
    if (dragging) {
      const dx = Math.round((e.clientX - dragging.startX) / DAY_W);
      if (dx === 0) return;
      const { origStart, origEnd, type } = dragging;
      let newStart = origStart, newEnd = origEnd;
      if (type === 'move') {
        newStart = addDays(origStart, dx);
        newEnd = addDays(origEnd, dx);
      } else if (type === 'resize-end') {
        newEnd = addDays(origEnd, dx);
        if (parseDate(newEnd) <= parseDate(newStart)) newEnd = addDays(newStart, 1);
      } else if (type === 'resize-start') {
        newStart = addDays(origStart, dx);
        if (parseDate(newStart) >= parseDate(newEnd)) newStart = addDays(newEnd, -1);
      }
      setDragPreview({ taskId: dragging.taskId, start: newStart, end: newEnd });
      return;
    }
    // Dependency draw drag
    if (depDrag) {
      const { x, y } = toCanvasCoords(e.clientX, e.clientY);
      setDepDrag(prev => prev ? { ...prev, currentX: x, currentY: y } : null);
      const hit = hitTestTask(x, y);
      setDepHoverTaskId(hit && hit !== depDrag.fromTaskId ? hit : null);
    }
  }, [dragging, depDrag, DAY_W, toCanvasCoords, hitTestTask]);

  // ── Unified mouseup ────────────────────────────────────────────────────────

  const handleMouseUp = useCallback(async (e: MouseEvent) => {
    // Task bar drag commit
    if (dragging && dragPreview) {
      if (dragPreview.start !== dragging.origStart || dragPreview.end !== dragging.origEnd) {
        const cascadeUpdates = propagateDependencies(
          dragging.taskId, dragPreview.start, dragPreview.end, tasks, dependencies
        );
        await supabase.from('tasks').update({
          start_date: dragPreview.start,
          end_date: dragPreview.end,
        }).eq('id', dragging.taskId);
        if (cascadeUpdates.length > 0) {
          await supabase.from('tasks').upsert(
            cascadeUpdates.map(u => ({ id: u.id, start_date: u.start_date, end_date: u.end_date }))
          );
        }
        onTasksChanged();
      }
      setDragging(null);
      setDragPreview(null);
      return;
    }

    // Dependency draw commit
    if (depDrag) {
      const { x, y } = toCanvasCoords(e.clientX, e.clientY);
      const targetId = hitTestTask(x, y);

      if (targetId && targetId !== depDrag.fromTaskId) {
        // Validate: no duplicate, no cycle
        const alreadyExists = dependencies.some(
          d => d.predecessor_id === depDrag.fromTaskId && d.successor_id === targetId
        );
        if (alreadyExists) {
          setDepError('Dependency already exists');
          setTimeout(() => setDepError(null), 2000);
        } else if (wouldCreateCycle(depDrag.fromTaskId, targetId)) {
          setDepError('Circular dependency detected');
          setTimeout(() => setDepError(null), 2000);
        } else {
          await supabase.from('task_dependencies').insert({
            project_id: projectId,
            predecessor_id: depDrag.fromTaskId,
            successor_id: targetId,
            lag_days: 0,
          });
          onTasksChanged();
        }
      }

      setDepDrag(null);
      setDepHoverTaskId(null);
    }
  }, [dragging, dragPreview, depDrag, onTasksChanged, tasks, dependencies, toCanvasCoords, hitTestTask, wouldCreateCycle, projectId]);

  useEffect(() => {
    const active = !!dragging || !!depDrag;
    if (active) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragging, depDrag, handleMouseMove, handleMouseUp]);

  useEffect(() => {
    const el = chartScrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.shiftKey) {
        e.preventDefault();
        setZoom(z => Math.min(3, Math.max(0, z + (e.deltaY < 0 ? 1 : -1))));
        return;
      }
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const getTaskBar = (task: Task) => {
    const preview = dragPreview?.taskId === task.id ? dragPreview : null;
    const startStr = preview?.start ?? task.start_date;
    const endStr = preview?.end ?? task.end_date;
    const x = dateToX(startStr);
    const width = Math.max((daysBetween(startStr, endStr) + 1) * DAY_W, DAY_W);
    const cpm = cpmMap.get(task.id);
    const isCrit = showCritical && (cpm?.isCritical ?? false);
    const statusColors: Record<string, string> = {
      todo: 'var(--status-todo)',
      in_progress: 'var(--status-progress)',
      blocked: 'var(--status-blocked)',
      done: 'var(--status-done)',
    };
    const baseColor = isCrit ? 'var(--critical-color)' : (statusColors[task.status] || 'var(--status-todo)');
    return { x, width, baseColor, isCrit };
  };

  const togglePhase = (phaseId: string) => {
    setCollapsed(prev => {
      const next = new Set(prev);
      next.has(phaseId) ? next.delete(phaseId) : next.add(phaseId);
      return next;
    });
  };

  const criticalCount = useMemo(() =>
    Array.from(cpmMap.values()).filter(r => r.isCritical).length,
    [cpmMap]
  );

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const totalW = totalDays * DAY_W;
  const totalH = phaseGroups.reduce((acc, { phase, tasks: pt }) => {
    const id = phase?.id ?? '__none__';
    return acc + ROW_H + (collapsed.has(id) ? 0 : pt.length * ROW_H);
  }, 0);

  function elbowPath(x1: number, y1: number, x2: number, y2: number): string {
    const midX = x1 + Math.max(12, (x2 - x1) / 2);
    if (Math.abs(y1 - y2) < 4) {
      return `M ${x1} ${y1} H ${x2}`;
    }
    return `M ${x1} ${y1} H ${midX} V ${y2} H ${x2}`;
  }

  // Rubber-band path for live dep draw
  const rubberBandPath = depDrag
    ? elbowPath(depDrag.fromX, depDrag.fromY, depDrag.currentX, depDrag.currentY)
    : null;

  const depDragIsInvalid = depDrag && depHoverTaskId && (
    dependencies.some(d => d.predecessor_id === depDrag.fromTaskId && d.successor_id === depHoverTaskId) ||
    wouldCreateCycle(depDrag.fromTaskId, depHoverTaskId)
  );

  const activeCursor = dragging ? 'grabbing' : depDrag ? 'crosshair' : 'default';

  return (
    <>
    <div className="flex-1 flex flex-col overflow-hidden min-h-0" style={{ background: 'var(--bg-primary)' }}>
      {/* Error toast */}
      {depError && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 text-[10px] font-mono tracking-military uppercase border pointer-events-none"
          style={{
            background: 'var(--bg-secondary)',
            borderColor: 'var(--status-blocked)',
            color: 'var(--status-blocked)',
          }}
        >
          {depError}
        </div>
      )}

      {/* Toolbar */}
      <div
        className="gantt-toolbar flex items-center justify-between px-5 py-2.5 border-b flex-shrink-0"
        style={{ background: 'var(--bg-primary)', borderColor: 'rgba(180,180,180,0.08)' }}
      >
        <div className="flex items-center gap-3">
          <button onClick={() => onEditTask(null)}
            className="flex items-center gap-2 px-4 py-2 text-[9px] font-mono tracking-military uppercase transition-all accent-btn"
            style={{ color: 'var(--text-heading)' }}>
            <Plus size={11} /> Add Task
          </button>
          <button onClick={onManagePhases}
            className="flex items-center gap-2 px-3 py-2 border text-[9px] font-mono tracking-military uppercase transition-all"
            style={{ borderColor: 'rgba(180,180,180,0.1)', color: 'var(--text-body)' }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-border)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-heading)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'rgba(180,180,180,0.1)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-body)'; }}>
            <Layers size={11} /> Phases
          </button>
          {tasks.length > 0 && (
            <span className="text-[9px] font-mono tracking-[0.08em]" style={{ color: 'var(--text-muted)' }}>
              {tasks.length} tasks — {phases.length} phases
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {tasks.length > 0 && (
            <button
              onClick={() => setShowCritical(p => !p)}
              className="flex items-center gap-2 px-3 py-2 border text-[9px] font-mono tracking-military uppercase transition-all"
              style={{
                borderColor: showCritical ? 'var(--critical-color)' : 'rgba(180,180,180,0.1)',
                color: showCritical ? 'var(--critical-color)' : 'var(--text-muted)',
                background: showCritical ? 'rgba(var(--accent-glow-rgb),0.06)' : 'transparent',
                boxShadow: showCritical ? '0 0 8px rgba(var(--accent-glow-rgb),0.2)' : 'none',
              }}
            >
              <Activity size={11} />
              Critical Route: {showCritical ? 'ON' : 'OFF'}
              {showCritical && criticalCount > 0 && (
                <span className="ml-1 px-1 py-0 text-[7px]" style={{ background: 'var(--critical-color)', color: 'var(--bg-primary)' }}>
                  {criticalCount}
                </span>
              )}
            </button>
          )}
          <button
            onClick={handlePrint}
            title="Export to PDF (Print)"
            className="flex items-center gap-1.5 px-3 py-2 border text-[9px] font-mono tracking-military uppercase transition-all"
            style={{ borderColor: 'rgba(180,180,180,0.1)', color: 'var(--text-muted)' }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-border)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-heading)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'rgba(180,180,180,0.1)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
          >
            <Printer size={11} /> Print / PDF
          </button>
          <div className="w-px h-4" style={{ background: 'rgba(180,180,180,0.08)' }} />
          <button
            onClick={scrollToToday}
            title="Jump to Today"
            className="p-1.5 border transition-all"
            style={{ borderColor: 'rgba(180,180,180,0.10)', color: 'var(--accent-glow)', opacity: 0.5 }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.opacity = '1'; (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-glow)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.opacity = '0.5'; (e.currentTarget as HTMLElement).style.borderColor = 'rgba(180,180,180,0.10)'; }}
          >
            <Target size={12} />
          </button>
          <div className="w-px h-4" style={{ background: 'rgba(180,180,180,0.08)' }} />
          <button onClick={() => setZoom(z => Math.max(0, z - 1))} disabled={zoom === 0}
            className="p-1.5 border transition-all disabled:opacity-20"
            style={{ borderColor: 'rgba(180,180,180,0.10)', color: 'var(--text-body)' }}>
            <ZoomOut size={12} />
          </button>
          <span className="text-[9px] font-mono w-14 text-center tracking-[0.1em]" style={{ color: 'var(--text-muted)' }}>
            {['Day', 'Week', 'Bi-Wk', 'Month'][zoom]}
          </span>
          <button onClick={() => setZoom(z => Math.min(3, z + 1))} disabled={zoom === 3}
            className="p-1.5 border transition-all disabled:opacity-20"
            style={{ borderColor: 'rgba(180,180,180,0.10)', color: 'var(--text-body)' }}>
            <ZoomIn size={12} />
          </button>
          <div className="w-px h-4" style={{ background: 'rgba(180,180,180,0.08)' }} />
          <button
            onClick={() => setShowHelp(v => !v)}
            title="Keyboard shortcuts (Ctrl+H)"
            className="p-1.5 border transition-all"
            style={{ borderColor: showHelp ? 'var(--accent-glow)' : 'rgba(180,180,180,0.10)', color: showHelp ? 'var(--accent-glow)' : 'var(--text-muted)', opacity: showHelp ? 1 : 0.5 }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.opacity = '1'; (e.currentTarget as HTMLElement).style.color = 'var(--accent-glow)'; (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-glow)'; }}
            onMouseLeave={e => { if (!showHelp) { (e.currentTarget as HTMLElement).style.opacity = '0.5'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; (e.currentTarget as HTMLElement).style.borderColor = 'rgba(180,180,180,0.10)'; } }}
          >
            <HelpCircle size={12} />
          </button>
        </div>
      </div>

      {/* Main layout */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left task list */}
        <div
          ref={listScrollRef}
          onScroll={handleListScroll}
          className="flex-shrink-0 border-r overflow-y-scroll overflow-x-hidden"
          style={{
            width: taskListCollapsed ? 32 : LIST_W,
            background: 'var(--bg-primary)',
            borderColor: 'rgba(180,180,180,0.08)',
            transition: 'width 200ms ease',
          }}
        >
          <div
            className="sticky top-0 z-10 border-b"
            style={{ height: HEADER_H, background: 'var(--bg-primary)', borderColor: 'rgba(180,180,180,0.08)', minWidth: taskListCollapsed ? 32 : LIST_W, transition: 'min-width 200ms ease' }}
          >
            <div className="h-1/2 border-b" style={{ borderColor: 'rgba(180,180,180,0.06)' }} />
            <div className="flex items-center px-2 h-1/2 gap-2">
              {!taskListCollapsed && (
                <span className="text-[8px] tracking-extreme uppercase font-mono flex-1" style={{ color: 'var(--text-muted)' }}>Task Name</span>
              )}
              <button
                onClick={() => setTaskListCollapsed(c => !c)}
                className="flex-shrink-0 p-0.5 transition-colors"
                style={{ color: 'var(--text-muted)', opacity: 0.5 }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--accent-glow)'; (e.currentTarget as HTMLElement).style.opacity = '1'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; (e.currentTarget as HTMLElement).style.opacity = '0.5'; }}
                title={taskListCollapsed ? 'Expand task list' : 'Collapse task list'}
              >
                {taskListCollapsed ? <PanelLeftOpen size={11} /> : <PanelLeftClose size={11} />}
              </button>
            </div>
          </div>

          {!taskListCollapsed && phaseGroups.map(({ phase, tasks: pt }) => {
            const phaseId = phase?.id ?? '__none__';
            const isCollapsed = collapsed.has(phaseId);
            const phaseColor = phase?.color ?? 'var(--accent-glow)';
            return (
              <React.Fragment key={phaseId}>
                <div
                  className="flex items-center gap-2 px-3 border-b cursor-pointer group transition-colors"
                  style={{ height: ROW_H, borderColor: 'rgba(180,180,180,0.06)', borderLeft: `1.5px solid ${phaseColor}` }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.02)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  onClick={() => togglePhase(phaseId)}
                >
                  {isCollapsed
                    ? <ChevronRight size={10} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                    : <ChevronDown size={10} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />}
                  <span className="text-[10px] font-light truncate" style={{ color: 'var(--text-heading)', letterSpacing: '0.06em' }}>
                    {phase?.name ?? 'Ungrouped'}
                  </span>
                  <div className="ml-auto flex items-center gap-1.5 flex-shrink-0">
                    <span className="text-[8px] font-mono" style={{ color: 'var(--text-muted)' }}>{pt.length}</span>
                    <button
                      onClick={e => { e.stopPropagation(); onEditTask(null, phase?.id); }}
                      title="Add task to phase"
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <Plus size={9} />
                    </button>
                  </div>
                </div>
                {!isCollapsed && pt.map(task => {
                  const cpm = cpmMap.get(task.id);
                  const isCrit = showCritical && (cpm?.isCritical ?? false);
                  return (
                    <div
                      key={task.id}
                      className="flex items-center px-4 pl-7 border-b cursor-pointer group transition-colors"
                      style={{
                        height: ROW_H,
                        borderColor: 'rgba(180,180,180,0.04)',
                        opacity: showCritical && !isCrit ? 0.3 : 1,
                      }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.02)')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                      onDoubleClick={() => onEditTask(task)}
                    >
                      <div className="w-1 h-1 rounded-full mr-2 flex-shrink-0"
                        style={{ background: isCrit ? 'var(--critical-color)' : `var(--status-${task.status === 'in_progress' ? 'progress' : task.status})` }} />
                      <span className="text-[10px] truncate font-light transition-colors tracking-[0.04em]"
                        style={{ color: isCrit ? 'var(--critical-color)' : 'var(--text-body)' }}>
                        {task.name}
                      </span>
                      {isCrit && (
                        <span className="ml-auto text-[7px] font-mono flex-shrink-0 tracking-extreme"
                          style={{ color: 'var(--critical-color)' }}>CP</span>
                      )}
                    </div>
                  );
                })}
              </React.Fragment>
            );
          })}
        </div>

        {/* Gantt chart area */}
        <div
          ref={chartScrollRef}
          onScroll={handleChartScroll}
          className="flex-1 min-w-0 overflow-auto relative gantt-scroll"
          style={{ cursor: activeCursor }}
        >
          <div style={{ width: Math.max(totalW, 100), position: 'relative' }}>
            {/* Sticky header */}
            <div
              className="sticky top-0 z-20 border-b"
              style={{ height: HEADER_H, background: 'var(--bg-primary)', borderColor: 'rgba(180,180,180,0.08)' }}
            >
              <div className="relative overflow-hidden" style={{ height: HEADER_H / 2 }}>
                {months.map((m, i) => (
                  <div key={i} className="absolute top-0 bottom-0 flex items-center border-r"
                    style={{ left: m.x, width: m.width, borderColor: 'rgba(180,180,180,0.06)' }}>
                    <span className="text-[9px] tracking-military uppercase font-mono px-3"
                      style={{ color: 'var(--text-muted)' }}>{m.label}</span>
                  </div>
                ))}
              </div>
              <div className="relative overflow-hidden border-t"
                style={{ height: HEADER_H / 2, borderColor: 'rgba(180,180,180,0.06)' }}>
                {weeks.map((w, i) => (
                  <div key={i} className="absolute top-0 bottom-0 flex items-center border-r"
                    style={{ left: w.x, width: 7 * DAY_W, borderColor: 'rgba(180,180,180,0.04)' }}>
                    <span className="text-[8px] font-mono px-1.5"
                      style={{ color: 'var(--text-muted)', opacity: 0.5 }}>{w.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Rows */}
            <div style={{ position: 'relative', height: totalH }}>
              {/* SVG overlay */}
              <svg
                className="absolute inset-0 pointer-events-none"
                style={{ width: Math.max(totalW, 100), height: totalH }}
              >
                {/* Week grid lines */}
                {weeks.map((w, i) => (
                  <line key={i} x1={w.x} y1={0} x2={w.x} y2={totalH}
                    stroke="rgba(255,255,255,0.055)" strokeWidth={1} />
                ))}
                {/* Today line */}
                {todayX >= 0 && todayX <= totalW && (
                  <line x1={todayX} y1={0} x2={todayX} y2={totalH}
                    stroke="var(--accent-glow)" strokeOpacity={0.3} strokeWidth={1} strokeDasharray="3 4" />
                )}
                {/* Existing dependency arrows */}
                {depArrows.map(arr => {
                  const d = elbowPath(arr.x1, arr.y1, arr.x2, arr.y2);
                  const color = arr.isCrit ? 'var(--critical-color)' : 'var(--accent-secondary)';
                  const animClass = arr.isCrit ? 'dep-flow-critical' : 'dep-flow-normal';
                  const arrowOp = arr.isCrit ? 0.9 : 0.5;
                  return (
                    <g key={arr.id}>
                      {arr.isCrit && (
                        <path d={d} fill="none" stroke="var(--critical-color)"
                          strokeWidth={3} strokeOpacity={0.15} strokeLinecap="square" />
                      )}
                      <path d={d} fill="none" stroke={color}
                        strokeWidth={arr.isCrit ? 1.5 : 1} strokeOpacity={arrowOp}
                        strokeLinecap="square" className={animClass} />
                      <polygon
                        points={`${arr.x2},${arr.y2} ${arr.x2 - 5},${arr.y2 - 2.5} ${arr.x2 - 5},${arr.y2 + 2.5}`}
                        fill={color} fillOpacity={arrowOp} />
                    </g>
                  );
                })}
                {/* Rubber-band live dependency draw line */}
                {depDrag && rubberBandPath && (
                  <g>
                    {/* Glow shadow */}
                    <path d={rubberBandPath} fill="none"
                      stroke={depDragIsInvalid ? 'var(--status-blocked)' : 'var(--accent-glow)'}
                      strokeWidth={4} strokeOpacity={0.12} strokeLinecap="square" />
                    {/* Main line */}
                    <path d={rubberBandPath} fill="none"
                      stroke={depDragIsInvalid ? 'var(--status-blocked)' : 'var(--accent-glow)'}
                      strokeWidth={1.5} strokeOpacity={0.85} strokeLinecap="square"
                      strokeDasharray="5 3" />
                    {/* Arrowhead at current position */}
                    <polygon
                      points={`${depDrag.currentX},${depDrag.currentY} ${depDrag.currentX - 5},${depDrag.currentY - 2.5} ${depDrag.currentX - 5},${depDrag.currentY + 2.5}`}
                      fill={depDragIsInvalid ? 'var(--status-blocked)' : 'var(--accent-glow)'}
                      fillOpacity={0.85} />
                    {/* Source port dot */}
                    <circle cx={depDrag.fromX} cy={depDrag.fromY} r={4}
                      fill="var(--bg-primary)"
                      stroke={depDragIsInvalid ? 'var(--status-blocked)' : 'var(--accent-glow)'}
                      strokeWidth={1.5} />
                    <circle cx={depDrag.fromX} cy={depDrag.fromY} r={2}
                      fill={depDragIsInvalid ? 'var(--status-blocked)' : 'var(--accent-glow)'} />
                    {/* Drop target port ring on hover */}
                    {depHoverTaskId && (() => {
                      const layout = taskLayoutMap.get(depHoverTaskId);
                      if (!layout) return null;
                      const col = depDragIsInvalid ? 'var(--status-blocked)' : 'var(--accent-glow)';
                      return (
                        <g>
                          <circle cx={layout.barX} cy={layout.rowY} r={6}
                            fill="var(--bg-primary)" stroke={col} strokeWidth={1.5} strokeOpacity={0.9} />
                          <circle cx={layout.barX} cy={layout.rowY} r={3}
                            fill={col} fillOpacity={0.9} />
                        </g>
                      );
                    })()}
                  </g>
                )}
              </svg>

              {/* Phase + task bar rows */}
              {phaseGroups.map(({ phase, tasks: pt }) => {
                const phaseId = phase?.id ?? '__none__';
                const isCollapsed = collapsed.has(phaseId);
                const phaseColor = phase?.color ?? 'var(--accent-glow)';
                const pStart = pt.length > 0
                  ? pt.reduce((m, t) => t.start_date < m ? t.start_date : m, pt[0].start_date)
                  : null;
                const pEnd = pt.length > 0
                  ? pt.reduce((m, t) => t.end_date > m ? t.end_date : m, pt[0].end_date)
                  : null;
                const pX = pStart ? dateToX(pStart) : 0;
                const pWidth = pStart && pEnd ? (daysBetween(pStart, pEnd) + 1) * DAY_W : 0;

                return (
                  <React.Fragment key={phaseId}>
                    <div className="relative border-b" style={{ height: ROW_H, borderColor: 'rgba(180,180,180,0.06)' }}>
                      {pStart && pEnd && (
                        <div className="absolute top-1/2 -translate-y-1/2 h-px"
                          style={{ left: pX, width: pWidth, backgroundColor: phaseColor, opacity: 0.25 }} />
                      )}
                    </div>
                    {!isCollapsed && pt.map(task => {
                      const { x, width, baseColor, isCrit } = getTaskBar(task);
                      const isDragging = dragging?.taskId === task.id;
                      const cpm = cpmMap.get(task.id);
                      const dimmed = showCritical && !isCrit;
                      const isDepSource = depDrag?.fromTaskId === task.id;
                      const isDepTarget = depHoverTaskId === task.id;

                      return (
                        <div key={task.id} className="relative border-b"
                          style={{ height: ROW_H, borderColor: 'rgba(180,180,180,0.04)' }}>
                          <div
                            className={`absolute top-1/2 -translate-y-1/2 select-none group/bar ${isCrit ? 'critical-bar' : ''}`}
                            style={{
                              left: x,
                              width,
                              height: BAR_H,
                              backgroundColor: isCrit ? `rgba(var(--accent-glow-rgb),0.08)` : `${baseColor}18`,
                              borderLeft: `2px solid ${baseColor}`,
                              borderTop: `0.5px solid ${baseColor}40`,
                              borderBottom: `0.5px solid ${baseColor}40`,
                              borderRight: `0.5px solid ${baseColor}40`,
                              boxShadow: isDepTarget
                                ? `0 0 0 1.5px var(--accent-glow), 0 0 12px rgba(var(--accent-glow-rgb),0.35)`
                                : isDepSource
                                  ? `0 0 8px rgba(var(--accent-glow-rgb),0.25)`
                                  : isCrit
                                    ? `0 0 12px rgba(var(--accent-glow-rgb),0.3), inset 0 0 8px rgba(var(--accent-glow-rgb),0.05)`
                                    : isDragging ? `0 0 8px ${baseColor}30` : undefined,
                              opacity: dimmed ? 0.3 : (isDragging ? 0.8 : 1),
                              transition: isDragging ? 'none' : 'box-shadow 0.15s, opacity 0.2s',
                              cursor: depDrag ? 'crosshair' : 'grab',
                            }}
                            onMouseDown={e => {
                              // Only start bar drag if NOT clicking the dep port
                              if (!(e.target as HTMLElement).dataset.depPort) {
                                handleMouseDown(e, task, 'move');
                              }
                            }}
                            onDoubleClick={() => { if (!depDrag) onEditTask(task); }}
                          >
                            {/* Track — always-visible base */}
                            <div className="absolute top-0 left-0 right-0 bottom-0"
                              style={{ backgroundColor: 'rgba(180,180,180,0.10)' }} />
                            {/* Progress fill */}
                            <div className="absolute top-0 left-0 bottom-0 opacity-25"
                              style={{ width: `${task.progress}%`, backgroundColor: baseColor }} />
                            {/* Label */}
                            <span className="absolute inset-0 flex items-center px-2 text-[9px] font-mono truncate pointer-events-none tracking-[0.04em]"
                              style={{ color: 'var(--text-heading)', opacity: 0.85 }}>
                              {task.name}
                            </span>
                            {/* Float indicator */}
                            {cpm && !isCrit && cpm.totalFloat <= 2 && cpm.totalFloat > 0 && (
                              <div className="absolute right-5 top-1/2 -translate-y-1/2 text-[6px] font-mono pointer-events-none"
                                style={{ color: 'var(--status-progress)' }}>
                                {cpm.totalFloat}d
                              </div>
                            )}
                            {/* Resize handle — start */}
                            <div className="absolute left-0 top-0 bottom-0 w-1.5 cursor-w-resize opacity-0 group-hover/bar:opacity-100 transition-opacity"
                              onMouseDown={e => handleMouseDown(e, task, 'resize-start')} />
                            {/* Resize handle — end */}
                            <div className="absolute right-0 top-0 bottom-0 w-1.5 cursor-e-resize opacity-0 group-hover/bar:opacity-100 transition-opacity"
                              onMouseDown={e => handleMouseDown(e, task, 'resize-end')} />
                            {/* Blocked badge */}
                            {task.status === 'blocked' && (
                              <div className="absolute -top-1 -right-1 pointer-events-none">
                                <AlertTriangle size={8} style={{ color: 'var(--status-blocked)' }} />
                              </div>
                            )}

                            {/* ── Dependency connection port (right edge) ── */}
                            <div
                              data-dep-port="1"
                              className="absolute top-1/2 -translate-y-1/2 opacity-0 group-hover/bar:opacity-100 transition-opacity z-10 flex items-center justify-center"
                              style={{
                                right: -8,
                                width: 14,
                                height: 14,
                                cursor: 'crosshair',
                              }}
                              onMouseDown={e => handleDepPortMouseDown(e, task)}
                              title="Drag to create dependency"
                            >
                              {/* Outer ring */}
                              <div
                                style={{
                                  width: 10,
                                  height: 10,
                                  borderRadius: '50%',
                                  border: `1.5px solid var(--accent-glow)`,
                                  background: 'var(--bg-primary)',
                                  boxShadow: '0 0 5px rgba(var(--accent-glow-rgb),0.5)',
                                }}
                              />
                              {/* Inner dot */}
                              <div
                                style={{
                                  position: 'absolute',
                                  width: 4,
                                  height: 4,
                                  borderRadius: '50%',
                                  background: 'var(--accent-glow)',
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>

    {/* Help modal */}
    {showHelp && (
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-6"
        onClick={() => setShowHelp(false)}
      >
        <div
          className="border w-full max-w-lg relative grid-bg"
          style={{ background: 'var(--bg-primary)', borderColor: 'var(--accent-border)' }}
          onClick={e => e.stopPropagation()}
        >
          {/* Corner accents */}
          <div className="absolute top-0 left-0 w-8 h-px" style={{ background: 'var(--accent-glow)' }} />
          <div className="absolute top-0 left-0 w-px h-8" style={{ background: 'var(--accent-glow)' }} />
          <div className="absolute bottom-0 right-0 w-8 h-px opacity-30" style={{ background: 'var(--accent-glow)' }} />
          <div className="absolute bottom-0 right-0 w-px h-8 opacity-30" style={{ background: 'var(--accent-glow)' }} />

          <div className="p-6 pb-5">
            <div className="flex items-start justify-between mb-6">
              <div>
                <p className="text-[8px] tracking-extreme font-mono uppercase mb-1" style={{ color: 'var(--accent-glow)' }}>Reference</p>
                <h2 className="font-light text-lg tracking-[0.08em]" style={{ color: 'var(--text-heading)' }}>Keyboard &amp; Mouse Shortcuts</h2>
              </div>
              <button
                onClick={() => setShowHelp(false)}
                className="mt-1 transition-colors"
                style={{ color: 'var(--text-muted)' }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-heading)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
              >
                <X size={14} />
              </button>
            </div>

            {/* Sections */}
            {[
              {
                heading: 'Navigation',
                icon: Mouse,
                rows: [
                  ['Scroll wheel', 'Scroll chart vertically'],
                  ['Shift + Scroll wheel', 'Zoom in / out'],
                  ['Zoom − / + buttons', 'Cycle between Day, Week, Bi-Wk, Month'],
                  ['Target button', 'Jump to today'],
                ],
              },
              {
                heading: 'Task Editing',
                icon: MoveHorizontal,
                rows: [
                  ['Drag bar', 'Move task start & end dates'],
                  ['Drag left edge', 'Resize task start date'],
                  ['Drag right edge', 'Resize task end date'],
                  ['Double-click bar', 'Open task editor'],
                ],
              },
              {
                heading: 'Dependencies',
                icon: GitMerge,
                rows: [
                  ['Drag from right port →', 'Draw a dependency arrow to another task'],
                ],
              },
              {
                heading: 'Views & Analysis',
                icon: Search,
                rows: [
                  ['Critical Path toggle', 'Highlight tasks on the critical path'],
                  ['Phase collapse ▶', 'Collapse / expand a phase row'],
                  ['Print / PDF button', 'Open print-ready view'],
                ],
              },
              {
                heading: 'Keyboard',
                icon: Maximize2,
                rows: [
                  ['Ctrl + H  /  ⌘ + H', 'Toggle this help panel'],
                ],
              },
            ].map(({ heading, icon: Icon, rows }) => (
              <div key={heading} className="mb-5">
                <div className="flex items-center gap-2 mb-2">
                  <Icon size={10} style={{ color: 'var(--accent-glow)', opacity: 0.7 }} />
                  <span className="text-[8px] tracking-extreme uppercase font-mono" style={{ color: 'var(--accent-glow)', opacity: 0.7 }}>{heading}</span>
                  <div className="flex-1 h-px" style={{ background: 'rgba(180,180,180,0.06)' }} />
                </div>
                <div className="space-y-1 pl-4">
                  {rows.map(([key, desc]) => (
                    <div key={key} className="flex items-center justify-between gap-4">
                      <span
                        className="text-[9px] font-mono tracking-[0.06em] border px-1.5 py-0.5 flex-shrink-0"
                        style={{ color: 'var(--text-heading)', borderColor: 'var(--accent-border)', background: 'rgba(255,255,255,0.03)' }}
                      >
                        {key}
                      </span>
                      <span className="text-[10px] font-light text-right" style={{ color: 'var(--text-muted)' }}>{desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )}
    </>
  );
}
