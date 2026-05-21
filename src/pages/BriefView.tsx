import React, { useState, useCallback, useRef, useEffect } from 'react';
import { FileText, Zap, Users, Cpu, AlertTriangle, Target, ArrowRight, RefreshCw, CheckCircle2, Clock, Copy, Download, Activity, Volume2, VolumeX, Pause, Play, Loader } from 'lucide-react';
import type { Task, Phase, Project, TaskDependency } from '../lib/database.types';
import { businessDaysBetween, formatDisplayDate } from '../lib/dateUtils';
import { computeCPM } from '../lib/cpm';
import { supabase } from '../lib/supabase';

interface Props {
  project: Project;
  tasks: Task[];
  phases: Phase[];
  dependencies: TaskDependency[];
}

type BriefMode = 'shareholder' | 'rd';

function computePhaseStats(phase: Phase, tasks: Task[]) {
  const pt = tasks.filter(t => t.phase_id === phase.id);
  const done = pt.filter(t => t.status === 'done').length;
  const blocked = pt.filter(t => t.status === 'blocked').length;
  const inProg = pt.filter(t => t.status === 'in_progress').length;
  const progress = pt.length > 0 ? Math.round((done / pt.length) * 100) : 0;
  const start = pt.length > 0 ? pt.reduce((m, t) => t.start_date < m ? t.start_date : m, pt[0].start_date) : '';
  const end = pt.length > 0 ? pt.reduce((m, t) => t.end_date > m ? t.end_date : m, pt[0].end_date) : '';
  const totalDays = start && end ? businessDaysBetween(start, end) : 0;
  return { tasks: pt, done, blocked, inProg, progress, start, end, totalDays };
}

function generateShareholderBrief(
  project: Project,
  phases: Phase[],
  tasks: Task[],
  deps: TaskDependency[],
  criticalIds: Set<string>,
): string {
  const total = tasks.length;
  const done = tasks.filter(t => t.status === 'done').length;
  const blocked = tasks.filter(t => t.status === 'blocked').length;
  const inProg = tasks.filter(t => t.status === 'in_progress').length;
  const overallProgress = total > 0 ? Math.round((done / total) * 100) : 0;
  const projectStart = tasks.length > 0
    ? tasks.reduce((m, t) => t.start_date < m ? t.start_date : m, tasks[0].start_date)
    : '';
  const projectEnd = tasks.length > 0
    ? tasks.reduce((m, t) => t.end_date > m ? t.end_date : m, tasks[0].end_date)
    : '';
  const totalDuration = projectStart && projectEnd ? businessDaysBetween(projectStart, projectEnd) : 0;
  const criticalTasks = tasks.filter(t => criticalIds.has(t.id));
  const critBlocked = tasks.filter(t => t.status === 'blocked' && t.risk_note);
  const critOnCP = criticalTasks.filter(t => t.status === 'blocked').length;

  const phaseLines = phases.map(p => {
    const s = computePhaseStats(p, tasks);
    const critInPhase = s.tasks.filter(t => criticalIds.has(t.id)).length;
    return `• ${p.name}: ${s.progress}% complete (${s.done}/${s.tasks.length} deliverables)${critInPhase > 0 ? ` [${critInPhase} on critical path]` : ''}\n  ${s.start ? formatDisplayDate(s.start) : 'TBD'} → ${s.end ? formatDisplayDate(s.end) : 'TBD'} (${s.totalDays} business days)`;
  }).join('\n');

  const cpPath = criticalTasks
    .slice(0, 8)
    .map(t => `  → ${t.name} (${formatDisplayDate(t.start_date)} – ${formatDisplayDate(t.end_date)})`)
    .join('\n');

  return `EXECUTIVE SUMMARY — ${project.name.toUpperCase()}
${'─'.repeat(64)}
Generated: ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}

PROJECT STATUS
${'─'.repeat(40)}
Overall Completion:  ${overallProgress}%
Active Tracks:       ${inProg}
Blockers:            ${blocked > 0 ? `${blocked} CRITICAL HOLDS` : 'None — clear execution path'}
Timeline:            ${projectStart ? formatDisplayDate(projectStart) : 'TBD'} → ${projectEnd ? formatDisplayDate(projectEnd) : 'TBD'}
Total Duration:      ${totalDuration} business days
Deliverables:        ${done} of ${total} shipped

MACRO PHASE PERFORMANCE
${'─'.repeat(40)}
${phaseLines || '• No phases defined'}

CRITICAL PATH SUMMARY
${'─'.repeat(40)}
${criticalTasks.length > 0
  ? `${criticalTasks.length} tasks on the critical path (zero float — any delay cascades to project end).\n${critOnCP > 0 ? `⚠ ${critOnCP} critical-path task(s) currently BLOCKED — immediate escalation required.\n` : ''}Top critical tasks:\n${cpPath}`
  : 'CPM analysis complete. No single-threaded critical path identified — project has schedule float.'}

RISK & VELOCITY INDICATORS
${'─'.repeat(40)}
${blocked > 0
  ? `ACTIVE BLOCKERS (${blocked}):\n${critBlocked.map(t => `• ${t.name}\n  Risk: ${t.risk_note?.slice(0, 120)}${(t.risk_note?.length ?? 0) > 120 ? '…' : ''}`).join('\n')}`
  : 'No active blockers. Project tracking to schedule.'}

LAUNCH ALIGNMENT
${'─'.repeat(40)}
${overallProgress >= 75
  ? '✓ Project is tracking toward target commercial operation date. No schedule risk at macro level.'
  : overallProgress >= 40
    ? `⚠ Project in mid-execution. ${blocked > 0 ? `${blocked} blocker(s) require escalation to preserve timeline.` : 'Schedule contingency within acceptable threshold.'}`
    : '⚠ Project in early execution phase. Continued alignment on critical path milestones recommended.'}

${deps.length > 0 ? `DEPENDENCY CHAIN SUMMARY\n${'─'.repeat(40)}\n${deps.length} Finish-to-Start dependency links. Critical path integrity maintained through relational scheduling logic.` : ''}

${project.description ? `\nPROJECT SCOPE\n${'─'.repeat(40)}\n${project.description}` : ''}`;
}

function generateRDBrief(
  project: Project,
  phases: Phase[],
  tasks: Task[],
  deps: TaskDependency[],
  criticalIds: Set<string>,
  floatMap: Map<string, number>,
): string {
  const blocked = tasks.filter(t => t.status === 'blocked');
  const inProg = tasks.filter(t => t.status === 'in_progress');
  const criticalTasks = tasks.filter(t => criticalIds.has(t.id));
  const nearCritical = tasks.filter(t => {
    const f = floatMap.get(t.id) ?? 999;
    return f > 0 && f <= 3 && !criticalIds.has(t.id);
  });

  const phaseBlocks = phases.map(p => {
    const s = computePhaseStats(p, tasks);
    const taskDetails = s.tasks.map(t => {
      const isCrit = criticalIds.has(t.id);
      const float = floatMap.get(t.id) ?? 0;
      const depLine = deps.filter(d => d.successor_id === t.id).map(d => {
        const pred = tasks.find(x => x.id === d.predecessor_id);
        return pred ? `  └─ FS-BLOCKED UNTIL: ${pred.name} completes` : '';
      }).filter(Boolean).join('\n');
      return `  ── ${isCrit ? '[CP] ' : ''}${t.name}
     Status: ${t.status.toUpperCase().replace('_', ' ')} | Progress: ${t.progress}% | Assignee: ${t.assignee || 'Unassigned'}
     Timeline: ${formatDisplayDate(t.start_date)} → ${formatDisplayDate(t.end_date)} (${businessDaysBetween(t.start_date, t.end_date)}d)
     Float: ${isCrit ? '0 days — CRITICAL PATH' : `${float} days`}
     ${t.technical_objective ? `Objective: ${t.technical_objective}` : ''}
     ${t.risk_note ? `Risk Vector: ${t.risk_note}` : ''}
     ${t.resource_intent ? `Resource Rationale: ${t.resource_intent}` : ''}
     ${depLine}`;
    }).join('\n\n');
    return `PHASE: ${p.name.toUpperCase()}
${'═'.repeat(60)}
Status: ${s.progress}% | Tasks: ${s.tasks.length} | Blocked: ${s.tasks.filter(t => t.status === 'blocked').length}
Span: ${s.start ? formatDisplayDate(s.start) : 'TBD'} → ${s.end ? formatDisplayDate(s.end) : 'TBD'} (${s.totalDays}d)

${taskDetails || '  No tasks in this phase.'}`;
  }).join('\n\n');

  const depGraph = deps.map(d => {
    const pred = tasks.find(t => t.id === d.predecessor_id);
    const succ = tasks.find(t => t.id === d.successor_id);
    const cpMark = (pred && criticalIds.has(pred.id) && succ && criticalIds.has(succ.id)) ? ' [CRITICAL]' : '';
    return pred && succ
      ? `  ${pred.name} ──[FS]──► ${succ.name}${d.lag_days > 0 ? ` (+${d.lag_days}d lag)` : ''}${cpMark}`
      : '';
  }).filter(Boolean).join('\n');

  return `R&D TECHNICAL BRIEF — ${project.name.toUpperCase()}
${'═'.repeat(64)}
Generated: ${new Date().toLocaleString()} | Tasks: ${tasks.length} | Dependencies: ${deps.length}
CPM Analysis: ${criticalTasks.length} critical tasks | Float range: 0–${Math.max(...Array.from(floatMap.values()), 0)}d

IMMEDIATE EXECUTION PRIORITIES
${'─'.repeat(40)}
${inProg.length > 0
  ? inProg.map(t => `▶ [${t.progress}%] ${criticalIds.has(t.id) ? '[CP] ' : ''}${t.name} — ${t.assignee || 'Unassigned'}\n  ${t.technical_objective ? t.technical_objective.slice(0, 120) + (t.technical_objective.length > 120 ? '…' : '') : 'No objective specified'}`).join('\n')
  : 'No active tasks in execution.'}

ACTIVE BLOCKAGES
${'─'.repeat(40)}
${blocked.length > 0
  ? blocked.map(t => `⛔ ${criticalIds.has(t.id) ? '[CRITICAL PATH] ' : ''}${t.name}\n  Risk Vector: ${t.risk_note || 'Not specified'}`).join('\n\n')
  : '✓ No blocked tasks. Execution path is clear.'}

CRITICAL PATH — ZERO FLOAT SEQUENCE
${'─'.repeat(40)}
${criticalTasks.length > 0
  ? criticalTasks.map((t, i) => `  ${i + 1}. ${t.name}\n     ${formatDisplayDate(t.start_date)} → ${formatDisplayDate(t.end_date)} | Assignee: ${t.assignee || 'Unassigned'}`).join('\n')
  : '✓ No zero-float tasks. Project has schedule buffer on all paths.'}

NEAR-CRITICAL TASKS (Float ≤ 3 days)
${'─'.repeat(40)}
${nearCritical.length > 0
  ? nearCritical.map(t => `  ⚡ ${t.name} — Float: ${floatMap.get(t.id)}d | ${t.assignee || 'Unassigned'}`).join('\n')
  : '✓ No near-critical tasks.'}

DEPENDENCY GRAPH (FINISH-TO-START)
${'─'.repeat(40)}
${depGraph || 'No dependency links defined.'}

PHASE-BY-PHASE TECHNICAL BREAKDOWN
${'─'.repeat(40)}
${phaseBlocks || 'No phases defined.'}`;
}

type AudioState = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export default function BriefView({ project, tasks, phases, dependencies }: Props) {
  const [mode, setMode] = useState<BriefMode>('shareholder');
  const [generating, setGenerating] = useState(false);
  const [brief, setBrief] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [audioState, setAudioState] = useState<AudioState>('idle');
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioError, setAudioError] = useState('');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioBlobRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (audioBlobRef.current) URL.revokeObjectURL(audioBlobRef.current);
      audioRef.current?.pause();
    };
  }, []);

  // Reset audio when brief changes
  useEffect(() => {
    stopAudio();
  }, [brief]);

  const cpmMap = computeCPM(tasks, dependencies);
  const criticalIds = new Set(Array.from(cpmMap.entries()).filter(([, r]) => r.isCritical).map(([id]) => id));
  const floatMap = new Map(Array.from(cpmMap.entries()).map(([id, r]) => [id, r.totalFloat]));

  const criticalCount = criticalIds.size;
  const total = tasks.length;
  const done = tasks.filter(t => t.status === 'done').length;
  const blocked = tasks.filter(t => t.status === 'blocked').length;
  const withMeta = tasks.filter(t => t.technical_objective || t.risk_note).length;

  const generate = useCallback(() => {
    setGenerating(true);
    setBrief(null);
    setTimeout(() => {
      const content = mode === 'shareholder'
        ? generateShareholderBrief(project, phases, tasks, dependencies, criticalIds)
        : generateRDBrief(project, phases, tasks, dependencies, criticalIds, floatMap);
      setBrief(content);
      setGenerating(false);
    }, 600);
  }, [mode, project, phases, tasks, dependencies, criticalIds, floatMap]);

  const handleCopy = useCallback(() => {
    if (!brief) return;
    navigator.clipboard.writeText(brief);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }, [brief]);

  const stopAudio = () => {
    audioRef.current?.pause();
    if (audioRef.current) audioRef.current.currentTime = 0;
    setAudioState('idle');
    setAudioProgress(0);
  };

  const handleListen = async () => {
    if (!brief) return;

    if (audioState === 'playing') {
      audioRef.current?.pause();
      setAudioState('paused');
      return;
    }

    if (audioState === 'paused' && audioRef.current) {
      audioRef.current.play();
      setAudioState('playing');
      return;
    }

    // Fresh load
    setAudioState('loading');
    setAudioError('');
    setAudioProgress(0);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token ?? '';

      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/tts-brief`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
            'Apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({ text: brief }),
        }
      );

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }

      const blob = await res.blob();
      if (audioBlobRef.current) URL.revokeObjectURL(audioBlobRef.current);
      const url = URL.createObjectURL(blob);
      audioBlobRef.current = url;

      const audio = new Audio(url);
      audioRef.current = audio;

      audio.addEventListener('timeupdate', () => {
        if (audio.duration) setAudioProgress(audio.currentTime / audio.duration);
      });
      audio.addEventListener('ended', () => {
        setAudioState('idle');
        setAudioProgress(0);
      });
      audio.addEventListener('error', () => {
        setAudioState('error');
        setAudioError('Playback error');
      });

      await audio.play();
      setAudioState('playing');
    } catch (err) {
      setAudioState('error');
      setAudioError(err instanceof Error ? err.message : 'Failed to load audio');
    }
  };

  const handleExportMd = useCallback(() => {
    if (!brief) return;
    const md = `# ${project.name}\n\n\`\`\`\n${brief}\n\`\`\`\n`;
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.replace(/[^a-z0-9]/gi, '_')}_brief.md`;
    a.click();
    URL.revokeObjectURL(url);
  }, [brief, project.name]);

  const statCards = [
    { label: 'Total Tasks',    value: total,          icon: Target,        colorVar: 'var(--text-muted)' },
    { label: 'Completed',      value: done,           icon: CheckCircle2,  colorVar: 'var(--status-done)' },
    { label: 'Blocked',        value: blocked,        icon: AlertTriangle, colorVar: 'var(--status-blocked)' },
    { label: 'Critical Path',  value: criticalCount,  icon: Activity,      colorVar: 'var(--critical-color)' },
    { label: 'With Metadata',  value: withMeta,       icon: Cpu,           colorVar: 'var(--accent-secondary)' },
    { label: 'Dependencies',   value: dependencies.length, icon: Clock,    colorVar: 'var(--text-muted)' },
  ];

  return (
    <div className="flex-1 overflow-y-auto grid-bg" style={{ background: 'var(--bg-primary)' }}>
      <div className="max-w-4xl mx-auto p-8">
        {/* Header */}
        <div className="flex items-end justify-between mb-10">
          <div>
            <p className="text-[8px] tracking-extreme font-mono uppercase mb-2" style={{ color: 'var(--accent-glow)' }}>
              AI Intelligence Module
            </p>
            <h1 className="text-3xl font-light tracking-[0.06em]" style={{ color: 'var(--text-heading)' }}>
              Project Brief
            </h1>
            <p className="text-[11px] font-light mt-1" style={{ color: 'var(--text-muted)' }}>{project.name}</p>
          </div>
          {criticalCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 border" style={{ borderColor: 'var(--critical-color)', background: 'rgba(var(--accent-glow-rgb),0.05)' }}>
              <Activity size={12} style={{ color: 'var(--critical-color)' }} />
              <span className="text-[9px] font-mono tracking-military uppercase" style={{ color: 'var(--critical-color)' }}>
                {criticalCount} Critical Tasks
              </span>
            </div>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-6 gap-px mb-8" style={{ background: 'rgba(180,180,180,0.08)' }}>
          {statCards.map(({ label, value, icon: Icon, colorVar }) => (
            <div key={label} className="p-4" style={{ background: 'var(--bg-primary)' }}>
              <div className="flex items-center gap-1.5 mb-3">
                <Icon size={10} style={{ color: colorVar }} />
                <span className="text-[7px] tracking-extreme font-mono uppercase" style={{ color: 'var(--text-muted)' }}>
                  {label}
                </span>
              </div>
              <div className="text-xl font-light font-mono" style={{ color: colorVar }}>{value}</div>
            </div>
          ))}
        </div>

        {/* Mode selector */}
        <div className="border p-6 mb-6" style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'var(--accent-border)' }}>
          <p className="text-[8px] tracking-extreme font-mono uppercase mb-4" style={{ color: 'var(--text-muted)' }}>
            Select Report Mode
          </p>
          <div className="grid grid-cols-2 gap-4 mb-6">
            {[
              {
                id: 'shareholder' as BriefMode,
                icon: Users,
                title: 'SHAREHOLDER VIEW',
                desc: 'High-level business velocity summary. Macro phases, critical path status, risk mitigation, and launch alignment. Executive-optimized.',
              },
              {
                id: 'rd' as BriefMode,
                icon: Cpu,
                title: 'R&D TEAM VIEW',
                desc: 'Full CPM breakdown with float values, near-critical tasks, dependency graph, phase-by-phase technical metadata, and execution priorities.',
              },
            ].map(({ id, icon: Icon, title, desc }) => (
              <button
                key={id}
                onClick={() => setMode(id)}
                className="p-5 border text-left transition-all duration-200 relative"
                style={{
                  borderColor: mode === id ? 'var(--accent-glow)' : 'var(--accent-border)',
                  background: mode === id ? 'rgba(var(--accent-glow-rgb),0.05)' : 'transparent',
                  boxShadow: mode === id ? '0 0 8px rgba(var(--accent-glow-rgb),0.1)' : 'none',
                }}
              >
                {mode === id && (
                  <div className="absolute left-0 top-0 bottom-0 w-0.5" style={{ background: 'var(--accent-glow)' }} />
                )}
                <div className="flex items-center gap-2.5 mb-3">
                  <Icon size={13} style={{ color: mode === id ? 'var(--accent-glow)' : 'var(--text-muted)' }} />
                  <span className="text-[9px] font-mono tracking-military uppercase"
                    style={{ color: mode === id ? 'var(--text-heading)' : 'var(--text-muted)' }}>
                    {title}
                  </span>
                  {mode === id && <div className="ml-auto w-1 h-1" style={{ background: 'var(--accent-glow)' }} />}
                </div>
                <p className="text-[10px] font-light leading-relaxed" style={{ color: 'var(--text-muted)' }}>{desc}</p>
              </button>
            ))}
          </div>

          <button
            onClick={generate}
            disabled={generating || tasks.length === 0}
            className="flex items-center gap-3 px-7 py-3 border text-[9px] font-mono tracking-military uppercase transition-all disabled:opacity-30 disabled:cursor-not-allowed"
            style={{ borderColor: 'var(--accent-border)', color: 'var(--text-heading)' }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-glow)'; (e.currentTarget as HTMLElement).style.background = 'rgba(var(--accent-glow-rgb),0.06)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-border)'; (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
          >
            {generating ? <RefreshCw size={12} className="animate-spin" /> : <Zap size={12} />}
            {generating ? 'Generating Brief...' : 'Generate Brief'}
            {!generating && <ArrowRight size={12} />}
          </button>
          {tasks.length === 0 && (
            <p className="text-[9px] font-mono mt-3 tracking-technical uppercase" style={{ color: 'var(--text-muted)' }}>
              Add tasks to generate a brief
            </p>
          )}
        </div>

        {/* Brief output */}
        {brief && (
          <div className="border relative" style={{ borderColor: 'rgba(180,180,180,0.10)' }}>
            <div className="flex items-center justify-between px-5 py-3 border-b"
              style={{ borderColor: 'rgba(180,180,180,0.08)', background: 'rgba(255,255,255,0.02)' }}>
              <div className="flex items-center gap-2">
                <div className="w-1 h-1" style={{ background: 'var(--accent-glow)' }} />
                <span className="text-[8px] tracking-extreme font-mono uppercase" style={{ color: 'var(--accent-glow)' }}>
                  {mode === 'shareholder' ? 'Shareholder Executive Summary' : 'R&D Technical Breakdown'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {mode === 'shareholder' && (
                  <button
                    onClick={handleListen}
                    disabled={audioState === 'loading'}
                    className="flex items-center gap-1.5 text-[9px] font-mono border px-3 py-1 transition-all tracking-technical uppercase disabled:opacity-50"
                    style={{
                      borderColor: audioState === 'playing' || audioState === 'paused' ? 'var(--accent-glow)' : 'var(--accent-border)',
                      color: audioState === 'playing' || audioState === 'paused' ? 'var(--accent-glow)' : 'var(--text-muted)',
                    }}
                    onMouseEnter={e => { if (audioState === 'idle' || audioState === 'error') { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-glow)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-heading)'; } }}
                    onMouseLeave={e => { if (audioState === 'idle' || audioState === 'error') { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-border)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; } }}
                    title="Listen to this brief (ElevenLabs TTS)"
                  >
                    {audioState === 'loading' && <Loader size={10} className="animate-spin" />}
                    {audioState === 'playing' && <Pause size={10} />}
                    {audioState === 'paused' && <Play size={10} />}
                    {(audioState === 'idle' || audioState === 'error') && <Volume2 size={10} />}
                    {audioState === 'loading' ? 'Generating...' : audioState === 'playing' ? 'Pause' : audioState === 'paused' ? 'Resume' : 'Listen'}
                  </button>
                )}
                {mode === 'shareholder' && (audioState === 'playing' || audioState === 'paused') && (
                  <button
                    onClick={stopAudio}
                    className="flex items-center gap-1.5 text-[9px] font-mono border px-2 py-1 transition-all"
                    style={{ borderColor: 'var(--accent-border)', color: 'var(--text-muted)' }}
                    title="Stop"
                  >
                    <VolumeX size={10} />
                  </button>
                )}
                <button onClick={handleExportMd}
                  className="flex items-center gap-1.5 text-[9px] font-mono border px-3 py-1 transition-all tracking-technical uppercase"
                  style={{ borderColor: 'var(--accent-border)', color: 'var(--text-muted)' }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-glow)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-heading)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-border)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}>
                  <Download size={10} /> Export .md
                </button>
                <button onClick={handleCopy}
                  className="flex items-center gap-1.5 text-[9px] font-mono border px-3 py-1 transition-all tracking-technical uppercase"
                  style={{
                    borderColor: copied ? 'var(--accent-glow)' : 'var(--accent-border)',
                    color: copied ? 'var(--accent-glow)' : 'var(--text-muted)',
                  }}>
                  <Copy size={10} /> {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>

            {/* Audio progress bar */}
            {mode === 'shareholder' && (audioState === 'playing' || audioState === 'paused') && (
              <div className="px-5 py-2 border-b flex items-center gap-3" style={{ borderColor: 'rgba(180,180,180,0.08)', background: 'rgba(255,255,255,0.01)' }}>
                <Volume2 size={9} style={{ color: 'var(--accent-glow)', flexShrink: 0 }} />
                <div className="flex-1 h-0.5 relative" style={{ background: 'rgba(180,180,180,0.12)' }}>
                  <div
                    className="absolute left-0 top-0 h-full transition-all duration-300"
                    style={{ width: `${audioProgress * 100}%`, background: 'var(--accent-glow)' }}
                  />
                </div>
                <span className="text-[8px] font-mono" style={{ color: 'var(--text-muted)', flexShrink: 0 }}>
                  {audioState === 'paused' ? 'PAUSED' : 'LIVE'}
                </span>
              </div>
            )}

            {/* Audio error */}
            {audioState === 'error' && audioError && (
              <div className="px-5 py-2 border-b text-[9px] font-mono" style={{ borderColor: 'rgba(180,180,180,0.08)', color: 'var(--status-blocked)', background: 'rgba(255,0,0,0.04)' }}>
                TTS error: {audioError}
              </div>
            )}

            <pre className="p-6 text-[10px] font-mono leading-relaxed whitespace-pre-wrap overflow-x-auto"
              style={{ color: 'var(--text-body)' }}>
              {brief}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
