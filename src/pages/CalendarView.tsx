import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Task } from '../lib/database.types';
import { parseDate } from '../lib/dateUtils';

interface Props { tasks: Task[]; onEditTask: (t: Task) => void; }

const STATUS_COLORS: Record<string, string> = {
  todo: '#9AA0AD',
  in_progress: '#E07B00',
  blocked: '#FF003C',
  done: '#4A8A5A',
};

export default function CalendarView({ tasks, onEditTask }: Props) {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = new Date(year, month, 1).getDay();
  const monthName = new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const prev = () => { if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1); };
  const next = () => { if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1); };

  const tasksForDay = useMemo(() => {
    const map: Record<string, Task[]> = {};
    for (const task of tasks) {
      const s = parseDate(task.start_date);
      const e = parseDate(task.end_date);
      const cur = new Date(s);
      while (cur <= e) {
        if (cur.getFullYear() === year && cur.getMonth() === month) {
          const key = cur.getDate().toString();
          if (!map[key]) map[key] = [];
          if (!map[key].find(t => t.id === task.id)) map[key].push(task);
        }
        cur.setDate(cur.getDate() + 1);
      }
    }
    return map;
  }, [tasks, year, month]);

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const isToday = (d: number) =>
    d === today.getDate() && month === today.getMonth() && year === today.getFullYear();

  return (
    <div className="flex-1 overflow-y-auto bg-[#050505] p-6">
      {/* Toolbar */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <button onClick={prev}
            className="p-1.5 border border-[rgba(180,180,180,0.10)] text-[#9AA0AD]/50 hover:text-[#ECF0F2] hover:border-[rgba(180,180,180,0.25)] transition-all">
            <ChevronLeft size={14} />
          </button>
          <div>
            <p className="text-[8px] tracking-extreme text-[#8B1A1A] font-mono uppercase mb-0.5">Calendar View</p>
            <h2 className="text-[#ECF0F2] font-light text-xl tracking-[0.06em] uppercase">{monthName}</h2>
          </div>
          <button onClick={next}
            className="p-1.5 border border-[rgba(180,180,180,0.10)] text-[#9AA0AD]/50 hover:text-[#ECF0F2] hover:border-[rgba(180,180,180,0.25)] transition-all">
            <ChevronRight size={14} />
          </button>
        </div>
        <button
          onClick={() => { setYear(today.getFullYear()); setMonth(today.getMonth()); }}
          className="px-4 py-1.5 text-[9px] font-mono tracking-military uppercase text-[#9AA0AD]/60 border border-[rgba(180,180,180,0.10)] hover:text-[#ECF0F2] hover:border-[rgba(180,180,180,0.25)] transition-all"
        >
          Today
        </button>
      </div>

      {/* DOW headers */}
      <div className="grid grid-cols-7 mb-px bg-[rgba(180,180,180,0.08)]">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => (
          <div key={d} className={`bg-[#050505] text-center text-[8px] tracking-extreme text-[#9AA0AD]/30 uppercase py-2 font-mono ${i === 0 || i === 6 ? 'text-[#9AA0AD]/15' : ''}`}>
            {d}
          </div>
        ))}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-7 gap-px bg-[rgba(180,180,180,0.06)]">
        {cells.map((day, i) => {
          const dayTasks = day ? (tasksForDay[day.toString()] || []) : [];
          const isTodayCell = day ? isToday(day) : false;
          const isWeekend = i % 7 === 0 || i % 7 === 6;
          return (
            <div
              key={i}
              className={`min-h-[100px] p-2 ${
                day
                  ? isWeekend
                    ? 'bg-[rgba(255,255,255,0.01)]'
                    : 'bg-[rgba(255,255,255,0.02)]'
                  : 'bg-[#050505]'
              }`}
            >
              {day && (
                <>
                  <div className={`w-6 h-6 flex items-center justify-center mb-1.5 text-[11px] font-mono ${
                    isTodayCell
                      ? 'bg-[#8B1A1A] text-[#ECF0F2]'
                      : isWeekend
                      ? 'text-[#9AA0AD]/20'
                      : 'text-[#9AA0AD]/50'
                  }`}>
                    {day}
                  </div>
                  <div className="space-y-0.5">
                    {dayTasks.slice(0, 3).map(t => (
                      <div
                        key={t.id}
                        onClick={() => onEditTask(t)}
                        className="px-1.5 py-0.5 text-[9px] font-mono truncate cursor-pointer hover:brightness-125 transition-all tracking-[0.04em]"
                        style={{
                          borderLeft: `1.5px solid ${STATUS_COLORS[t.status]}`,
                          color: STATUS_COLORS[t.status],
                          backgroundColor: `${STATUS_COLORS[t.status]}12`,
                        }}
                      >
                        {t.name}
                      </div>
                    ))}
                    {dayTasks.length > 3 && (
                      <div className="text-[8px] text-[#9AA0AD]/30 pl-1 font-mono">
                        +{dayTasks.length - 3} more
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex gap-6 mt-5 pt-4 border-t border-[rgba(180,180,180,0.08)]">
        {Object.entries(STATUS_COLORS).map(([status, color]) => (
          <div key={status} className="flex items-center gap-2">
            <div className="w-1.5 h-1.5" style={{ backgroundColor: color }} />
            <span className="text-[8px] text-[#9AA0AD]/40 uppercase tracking-extreme font-mono">
              {status.replace('_', ' ')}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
