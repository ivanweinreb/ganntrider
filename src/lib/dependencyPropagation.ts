import type { Task, TaskDependency } from './database.types';
import { parseDate, formatDate, daysBetween } from './dateUtils';

export interface TaskUpdate {
  id: string;
  start_date: string;
  end_date: string;
}

export function propagateDependencies(
  movedTaskId: string,
  newStart: string,
  newEnd: string,
  allTasks: Task[],
  dependencies: TaskDependency[],
): TaskUpdate[] {
  const taskMap = new Map(allTasks.map(t => [t.id, { ...t }]));
  const updates: TaskUpdate[] = [];

  // Apply the moved task
  const moved = taskMap.get(movedTaskId);
  if (!moved) return updates;
  moved.start_date = newStart;
  moved.end_date = newEnd;

  // Build successor map
  const successorsOf = new Map<string, string[]>();
  allTasks.forEach(t => successorsOf.set(t.id, []));
  dependencies.forEach(dep => {
    successorsOf.get(dep.predecessor_id)?.push(dep.successor_id);
  });

  // BFS from movedTaskId to propagate shifts
  const queue = [movedTaskId];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const predId = queue.shift()!;
    if (visited.has(predId)) continue;
    visited.add(predId);

    const pred = taskMap.get(predId);
    if (!pred) continue;

    for (const succId of successorsOf.get(predId) ?? []) {
      const succ = taskMap.get(succId);
      if (!succ) continue;

      const predEnd = parseDate(pred.end_date);
      const succStart = parseDate(succ.start_date);

      // Only shift forward (FS: successor must start after predecessor ends)
      if (succStart <= predEnd) {
        const dur = daysBetween(succ.start_date, succ.end_date);
        const newSuccStart = new Date(predEnd);
        newSuccStart.setDate(newSuccStart.getDate() + 1);
        const newSuccEnd = new Date(newSuccStart);
        newSuccEnd.setDate(newSuccEnd.getDate() + dur);

        succ.start_date = formatDate(newSuccStart);
        succ.end_date = formatDate(newSuccEnd);

        updates.push({ id: succId, start_date: succ.start_date, end_date: succ.end_date });
        queue.push(succId);
      }
    }
  }

  return updates;
}
