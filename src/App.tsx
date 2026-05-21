import React, { useEffect, useState, useCallback } from 'react';
import { Switch, Route, useLocation } from 'wouter';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { FontScaleProvider } from './contexts/FontScaleContext';
import { ThemeProvider } from './contexts/ThemeContext';
import AuthPage from './pages/AuthPage';
import ShareView from './pages/ShareView';
import Sidebar, { type ViewMode } from './components/Sidebar';
import ProjectHeader from './components/ProjectHeader';
import Dashboard from './pages/Dashboard';
import GanttView from './pages/GanttView';
import CalendarView from './pages/CalendarView';
import TableView from './pages/TableView';
import BriefView from './pages/BriefView';
import TrashView from './pages/TrashView';
import TaskModal from './components/TaskModal';
import PhaseModal from './components/PhaseModal';
import ShareModal from './components/ShareModal';
import type { Project, Phase, Task, TaskDependency } from './lib/database.types';
import { supabase } from './lib/supabase';
import { seedDemoData } from './lib/seedData';

function LoadingScreen() {
  return (
    <div className="min-h-screen grid-bg flex items-center justify-center" style={{ background: 'var(--bg-primary)' }}>
      <div className="flex flex-col items-center gap-5">
        <div className="w-px h-12 animate-pulse" style={{ background: 'var(--accent-glow)' }} />
        <span className="text-[9px] tracking-extreme uppercase font-mono" style={{ color: 'var(--text-muted)' }}>
          Initializing system...
        </span>
      </div>
    </div>
  );
}

function MainApp({ userId, displayName }: { userId: string; displayName: string }) {
  const { signOut } = useAuth();
  const [view, setView] = useState<ViewMode>('dashboard');
  const [projects, setProjects] = useState<Project[]>([]);
  const [trashedProjects, setTrashedProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [phases, setPhases] = useState<Phase[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [allTasks, setAllTasks] = useState<Task[]>([]);
  const [dependencies, setDependencies] = useState<TaskDependency[]>([]);
  const [seeding, setSeeding] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null | undefined>(undefined);
  const [defaultPhaseId, setDefaultPhaseId] = useState<string | undefined>(undefined);
  const [showPhaseModal, setShowPhaseModal] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [projectsError, setProjectsError] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    setProjectsError(null);
    const [{ data: active, error: e1 }, { data: trashed, error: e2 }] = await Promise.all([
      supabase.from('projects').select('*').is('deleted_at', null).order('created_at', { ascending: false }),
      supabase.from('projects').select('*').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }),
    ]);
    if (e1 || e2) {
      setProjectsError((e1 ?? e2)!.message);
      return;
    }
    setProjects(active ?? []);
    setTrashedProjects(trashed ?? []);
  }, [userId]);

  const loadProjectData = useCallback(async (projectId: string) => {
    const [{ data: phaseData }, { data: taskData }, { data: depData }] = await Promise.all([
      supabase.from('phases').select('*').eq('project_id', projectId).order('sort_order'),
      supabase.from('tasks').select('*').eq('project_id', projectId).order('sort_order'),
      supabase.from('task_dependencies').select('*').eq('project_id', projectId),
    ]);
    setPhases(phaseData ?? []);
    setTasks(taskData ?? []);
    setDependencies(depData ?? []);
  }, []);

  const loadAllTasks = useCallback(async (projectList: Project[]) => {
    if (projectList.length === 0) { setAllTasks([]); return; }
    const { data } = await supabase.from('tasks').select('*').in('project_id', projectList.map(p => p.id));
    setAllTasks(data ?? []);
  }, []);

  useEffect(() => {
    supabase.auth.refreshSession().then(() => loadProjects());
  }, [loadProjects]);
  useEffect(() => {
    if (activeProjectId) loadProjectData(activeProjectId);
  }, [activeProjectId, loadProjectData]);
  useEffect(() => { loadAllTasks(projects); }, [projects, loadAllTasks]);

  const handleSeedData = async () => {
    setSeeding(true);
    try {
      await seedDemoData(userId);
      await loadProjects();
      const { data } = await supabase.from('projects').select('*').is('deleted_at', null).order('created_at', { ascending: false });
      const newProjects = data ?? [];
      await loadAllTasks(newProjects);
      if (newProjects.length > 0) {
        setActiveProjectId(newProjects[0].id);
        setView('gantt');
      }
    } finally {
      setSeeding(false);
    }
  };

  const handleSelectProject = (id: string) => setActiveProjectId(id);

  const handleProjectCreated = async (p: Project) => {
    const newProjects = [p, ...projects];
    setProjects(newProjects);
    setActiveProjectId(p.id);
    setView('gantt');
    await loadAllTasks(newProjects);
  };

  const handleProjectsChanged = useCallback(async () => {
    await loadProjects();
    const { data } = await supabase.from('projects').select('*').is('deleted_at', null).order('created_at', { ascending: false });
    await loadAllTasks(data ?? []);
  }, [loadProjects, loadAllTasks]);

  const handleTasksChanged = useCallback(() => {
    if (activeProjectId) loadProjectData(activeProjectId);
    loadAllTasks(projects);
  }, [activeProjectId, loadProjectData, loadAllTasks, projects]);

  const openEditTask = (task: Task | null, phaseId?: string) => {
    setEditingTask(task);
    setDefaultPhaseId(phaseId);
  };

  const activeProject = projects.find(p => p.id === activeProjectId) ?? null;
  const requireProject = view !== 'dashboard' && view !== 'trash' && !activeProjectId;

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--bg-primary)' }}>
      <Sidebar
        view={view}
        onView={setView}
        projects={projects}
        trashedCount={trashedProjects.length}
        activeProjectId={activeProjectId}
        onSelectProject={handleSelectProject}
        onSignOut={signOut}
        onSeedData={handleSeedData}
        seeding={seeding}
        displayName={displayName}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(c => !c)}
      />

      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <ProjectHeader
          project={activeProject}
          view={view}
          onShare={activeProject ? () => setShowShareModal(true) : undefined}
        />

        {requireProject ? (
          <div className="flex-1 flex items-center justify-center grid-bg" style={{ background: 'var(--bg-primary)' }}>
            <div className="text-center">
              <div className="w-px h-10 mx-auto mb-5" style={{ background: 'var(--accent-border)' }} />
              <p className="text-sm font-light mb-2" style={{ color: 'var(--text-body)' }}>No project selected</p>
              <p className="text-[10px] font-mono tracking-technical uppercase" style={{ color: 'var(--text-muted)' }}>
                Select a project from the sidebar
              </p>
            </div>
          </div>
        ) : (
          <>
            {view === 'dashboard' && (
              <Dashboard
                projects={projects}
                tasks={allTasks}
                onSelectProject={handleSelectProject}
                onProjectCreated={handleProjectCreated}
                onNavigate={(v) => setView(v)}
                onProjectsChanged={handleProjectsChanged}
                onGoToTrash={() => setView('trash')}
                projectsError={projectsError}
                onRetryLoad={loadProjects}
              />
            )}
            {view === 'trash' && (
              <TrashView
                trashedProjects={trashedProjects}
                onProjectsChanged={async () => {
                  await handleProjectsChanged();
                  if (activeProjectId && trashedProjects.some(p => p.id === activeProjectId)) {
                    setActiveProjectId(null);
                  }
                }}
              />
            )}
            {view === 'gantt' && activeProjectId && (
              <GanttView
                projectId={activeProjectId}
                tasks={tasks}
                phases={phases}
                dependencies={dependencies}
                onTasksChanged={handleTasksChanged}
                onEditTask={openEditTask}
                onManagePhases={() => setShowPhaseModal(true)}
              />
            )}
            {view === 'calendar' && activeProjectId && (
              <CalendarView tasks={tasks} onEditTask={(t) => openEditTask(t)} />
            )}
            {view === 'table' && activeProjectId && (
              <TableView
                tasks={tasks}
                phases={phases}
                onEditTask={openEditTask}
                onTasksChanged={handleTasksChanged}
              />
            )}
            {view === 'brief' && activeProjectId && activeProject && (
              <BriefView
                project={activeProject}
                tasks={tasks}
                phases={phases}
                dependencies={dependencies}
              />
            )}
          </>
        )}
      </div>

      {editingTask !== undefined && activeProjectId && (
        <TaskModal
          task={editingTask}
          projectId={activeProjectId}
          phases={phases}
          allTasks={tasks}
          allDependencies={dependencies}
          defaultPhaseId={defaultPhaseId}
          onClose={() => setEditingTask(undefined)}
          onSaved={handleTasksChanged}
        />
      )}

      {showPhaseModal && activeProjectId && (
        <PhaseModal
          projectId={activeProjectId}
          phases={phases}
          onClose={() => setShowPhaseModal(false)}
          onPhasesChanged={handleTasksChanged}
        />
      )}

      {showShareModal && activeProject && (
        <ShareModal
          projectId={activeProject.id}
          projectName={activeProject.name}
          onClose={() => setShowShareModal(false)}
        />
      )}
    </div>
  );
}

function AppInner() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <AuthPage />;
  return (
    <ThemeProvider userId={user.id}>
      <MainApp
        userId={user.id}
        displayName={user.user_metadata?.display_name || user.email?.split('@')[0] || 'User'}
      />
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <FontScaleProvider>
      <Switch>
        <Route path="/share/:token">
          {(params) => <ShareView token={params.token} />}
        </Route>
        <Route>
          <AuthProvider>
            <AppInner />
          </AuthProvider>
        </Route>
      </Switch>
    </FontScaleProvider>
  );
}
