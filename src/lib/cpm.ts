import type { Task, TaskDependency } from './database.types';
import { parseDate } from './dateUtils';

export interface CPMResult {
  taskId: string;
  earlyStart: number;  // days from project start
  earlyFinish: number;
  lateStart: number;
  lateFinish: number;
  totalFloat: number;
  isCritical: boolean;
  duration: number;
}

function dateToDays(date: string): number {
  return Math.round(parseDate(date).getTime() / 86400000);
}

export function computeCPM(tasks: Task[], dependencies: TaskDependency[]): Map<string, CPMResult> {
  const result = new Map<string, CPMResult>();
  if (tasks.length === 0) return result;

  const durationMap = new Map<string, number>();
  tasks.forEach(t => {
    const dur = Math.max(1, Math.round((parseDate(t.end_date).getTime() - parseDate(t.start_date).getTime()) / 86400000) + 1);
    durationMap.set(t.id, dur);
  });

  // Build adjacency maps
  const successors = new Map<string, string[]>();
  const predecessors = new Map<string, string[]>();
  tasks.forEach(t => { successors.set(t.id, []); predecessors.set(t.id, []); });
  dependencies.forEach(dep => {
    successors.get(dep.predecessor_id)?.push(dep.successor_id);
    predecessors.get(dep.successor_id)?.push(dep.predecessor_id);
  });

  // Forward pass — compute ES/EF
  const es = new Map<string, number>();
  const ef = new Map<string, number>();

  // Topological sort (Kahn's algorithm)
  const inDegree = new Map<string, number>();
  tasks.forEach(t => inDegree.set(t.id, (predecessors.get(t.id)?.length ?? 0)));
  const queue = tasks.filter(t => (predecessors.get(t.id)?.length ?? 0) === 0).map(t => t.id);

  const processed: string[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    processed.push(id);
    const preds = predecessors.get(id) ?? [];
    const maxPredEF = preds.length > 0 ? Math.max(...preds.map(p => ef.get(p) ?? 0)) : 0;
    es.set(id, maxPredEF);
    ef.set(id, maxPredEF + (durationMap.get(id) ?? 1));
    for (const succ of successors.get(id) ?? []) {
      const deg = (inDegree.get(succ) ?? 1) - 1;
      inDegree.set(succ, deg);
      if (deg === 0) queue.push(succ);
    }
  }

  // Handle any remaining tasks (cycles / isolated)
  tasks.forEach(t => {
    if (!es.has(t.id)) {
      es.set(t.id, 0);
      ef.set(t.id, durationMap.get(t.id) ?? 1);
      processed.push(t.id);
    }
  });

  const projectEnd = Math.max(...Array.from(ef.values()));

  // Backward pass — compute LS/LF
  const ls = new Map<string, number>();
  const lf = new Map<string, number>();

  for (let i = processed.length - 1; i >= 0; i--) {
    const id = processed[i];
    const succs = successors.get(id) ?? [];
    const minSuccLS = succs.length > 0 ? Math.min(...succs.map(s => ls.get(s) ?? projectEnd)) : projectEnd;
    lf.set(id, minSuccLS);
    ls.set(id, minSuccLS - (durationMap.get(id) ?? 1));
  }

  // Compute float and critical flag
  tasks.forEach(t => {
    const esV = es.get(t.id) ?? 0;
    const efV = ef.get(t.id) ?? 1;
    const lsV = ls.get(t.id) ?? 0;
    const lfV = lf.get(t.id) ?? 1;
    const dur = durationMap.get(t.id) ?? 1;
    const float = lsV - esV;
    result.set(t.id, {
      taskId: t.id,
      earlyStart: esV,
      earlyFinish: efV,
      lateStart: lsV,
      lateFinish: lfV,
      totalFloat: Math.max(0, float),
      isCritical: float <= 0,
      duration: dur,
    });
  });

  return result;
}
