export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; display_name: string; avatar_url: string | null; created_at: string };
        Insert: { id: string; display_name?: string; avatar_url?: string | null };
        Update: { display_name?: string; avatar_url?: string | null };
      };
      projects: {
        Row: { id: string; owner_id: string; name: string; description: string; color: string; status: string; created_at: string; updated_at: string; deleted_at: string | null };
        Insert: { owner_id: string; name: string; description?: string; color?: string; status?: string; deleted_at?: string | null };
        Update: { name?: string; description?: string; color?: string; status?: string; deleted_at?: string | null };
      };
      project_members: {
        Row: { id: string; project_id: string; user_id: string; role: string; joined_at: string };
        Insert: { project_id: string; user_id: string; role?: string };
        Update: { role?: string };
      };
      phases: {
        Row: { id: string; project_id: string; name: string; color: string; sort_order: number; created_at: string };
        Insert: { project_id: string; name: string; color?: string; sort_order?: number };
        Update: { name?: string; color?: string; sort_order?: number };
      };
      tasks: {
        Row: {
          id: string; project_id: string; phase_id: string | null; name: string;
          assignee: string; start_date: string; end_date: string;
          status: string; progress: number;
          technical_objective: string; risk_note: string; resource_intent: string;
          sort_order: number; created_at: string; updated_at: string;
        };
        Insert: {
          project_id: string; phase_id?: string | null; name: string;
          assignee?: string; start_date: string; end_date: string;
          status?: string; progress?: number;
          technical_objective?: string; risk_note?: string; resource_intent?: string;
          sort_order?: number;
        };
        Update: {
          phase_id?: string | null; name?: string; assignee?: string;
          start_date?: string; end_date?: string; status?: string; progress?: number;
          technical_objective?: string; risk_note?: string; resource_intent?: string;
          sort_order?: number;
        };
      };
      task_dependencies: {
        Row: { id: string; project_id: string; predecessor_id: string; successor_id: string; lag_days: number; created_at: string };
        Insert: { project_id: string; predecessor_id: string; successor_id: string; lag_days?: number };
        Update: { lag_days?: number };
      };
      themes: {
        Row: { id: string; user_id: string | null; name: string; variables: ThemeVariables; is_preset: boolean; created_at: string };
        Insert: { user_id?: string | null; name: string; variables: ThemeVariables; is_preset?: boolean };
        Update: { name?: string; variables?: ThemeVariables };
      };
      user_preferences: {
        Row: { user_id: string; active_theme_id: string | null; font_scale: number; updated_at: string };
        Insert: { user_id: string; active_theme_id?: string | null; font_scale?: number };
        Update: { active_theme_id?: string | null; font_scale?: number; updated_at?: string };
      };
      project_share_tokens: {
        Row: { id: string; project_id: string; owner_id: string; token: string; label: string; created_at: string; expires_at: string | null };
        Insert: { project_id: string; owner_id: string; label?: string; expires_at?: string | null };
        Update: { label?: string; expires_at?: string | null };
      };
    };
  };
}

export interface ThemeVariables {
  'bg-primary': string;
  'bg-secondary': string;
  'bg-tertiary': string;
  'text-heading': string;
  'text-body': string;
  'text-muted': string;
  'accent-glow': string;
  'accent-secondary': string;
  'accent-border': string;
  'accent-glow-rgb': string;
  'status-todo': string;
  'status-progress': string;
  'status-blocked': string;
  'status-done': string;
  'critical-color': string;
  'stripe-color': string;
}

export interface AppTheme {
  id: string;
  name: string;
  variables: ThemeVariables;
  is_preset: boolean;
  user_id: string | null;
}

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Project = Database['public']['Tables']['projects']['Row'];
export type Phase = Database['public']['Tables']['phases']['Row'];
export type Task = Database['public']['Tables']['tasks']['Row'];
export type TaskDependency = Database['public']['Tables']['task_dependencies']['Row'];
