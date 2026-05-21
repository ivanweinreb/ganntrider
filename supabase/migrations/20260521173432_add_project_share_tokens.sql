/*
  # Add Project Share Tokens

  ## Summary
  Implements a token-based public sharing system for projects. Project owners can
  generate shareable links that give anyone with the link read-only access to a
  specific project, without requiring authentication.

  ## New Tables
  - `project_share_tokens`
    - `id` (uuid, PK) — unique row identifier
    - `project_id` (uuid, FK → projects.id) — which project is being shared
    - `token` (uuid, unique) — the secret token used in the URL
    - `label` (text) — human-readable name for the link (e.g. "Client review")
    - `created_at` (timestamptz)
    - `expires_at` (timestamptz, nullable) — null means never expires

  ## Security
  - RLS enabled on `project_share_tokens`
  - Owners can select/insert/delete their own project's tokens
  - Anon and authenticated users can SELECT a token row by token value (needed for public link validation)

  ## New RLS Policies on Existing Tables
  - `projects`, `tasks`, `phases`, `task_dependencies` all get a new SELECT policy
    allowing reads when a valid (unexpired) share token for that project exists

  ## New Functions
  - `get_shared_project(p_token uuid)` — SECURITY DEFINER RPC that returns full
    project + phases + tasks + dependencies for a valid share token. Returns null/empty
    if token is invalid or expired. Safe for public (anon) access.
*/

-- ============================================================
-- 1. Share tokens table
-- ============================================================
CREATE TABLE IF NOT EXISTS project_share_tokens (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  token       uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  label       text NOT NULL DEFAULT 'Share link',
  created_at  timestamptz DEFAULT now(),
  expires_at  timestamptz DEFAULT NULL
);

ALTER TABLE project_share_tokens ENABLE ROW LEVEL SECURITY;

-- Owners can see their tokens
CREATE POLICY "Owners can select their project share tokens"
  ON project_share_tokens FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM projects p
      WHERE p.id = project_share_tokens.project_id
        AND p.owner_id = auth.uid()
    )
  );

-- Owners can create tokens
CREATE POLICY "Owners can insert share tokens for their projects"
  ON project_share_tokens FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM projects p
      WHERE p.id = project_share_tokens.project_id
        AND p.owner_id = auth.uid()
    )
  );

-- Owners can delete tokens
CREATE POLICY "Owners can delete share tokens for their projects"
  ON project_share_tokens FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM projects p
      WHERE p.id = project_share_tokens.project_id
        AND p.owner_id = auth.uid()
    )
  );

-- Anyone (including anon) can look up a token by its value — needed for public link resolution
CREATE POLICY "Anyone can look up a token by value"
  ON project_share_tokens FOR SELECT
  TO anon, authenticated
  USING (true);

-- ============================================================
-- 2. Helper: check if a token grants access to a project
-- ============================================================
CREATE OR REPLACE FUNCTION is_valid_share_token(p_token uuid, p_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM project_share_tokens t
    WHERE t.token = p_token
      AND t.project_id = p_project_id
      AND (t.expires_at IS NULL OR t.expires_at > now())
  );
$$;

-- ============================================================
-- 3. RLS: allow public SELECT via valid share token
-- ============================================================

-- Projects
CREATE POLICY "Public read via share token"
  ON projects FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM project_share_tokens t
      WHERE t.project_id = projects.id
        AND (t.expires_at IS NULL OR t.expires_at > now())
    )
  );

-- Phases
CREATE POLICY "Public read via share token"
  ON phases FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM project_share_tokens t
      WHERE t.project_id = phases.project_id
        AND (t.expires_at IS NULL OR t.expires_at > now())
    )
  );

-- Tasks
CREATE POLICY "Public read via share token"
  ON tasks FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM project_share_tokens t
      WHERE t.project_id = tasks.project_id
        AND (t.expires_at IS NULL OR t.expires_at > now())
    )
  );

-- Task dependencies
CREATE POLICY "Public read via share token"
  ON task_dependencies FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM project_share_tokens t
      WHERE t.project_id = task_dependencies.project_id
        AND (t.expires_at IS NULL OR t.expires_at > now())
    )
  );

-- ============================================================
-- 4. RPC function: fetch all shared project data by token
-- ============================================================
CREATE OR REPLACE FUNCTION get_shared_project(p_token uuid)
RETURNS json
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_project_id uuid;
  v_result     json;
BEGIN
  -- Resolve token → project_id (must be valid and not expired)
  SELECT t.project_id INTO v_project_id
  FROM project_share_tokens t
  WHERE t.token = p_token
    AND (t.expires_at IS NULL OR t.expires_at > now())
  LIMIT 1;

  IF v_project_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT json_build_object(
    'project',      row_to_json(p),
    'phases',       (SELECT json_agg(ph ORDER BY ph.sort_order) FROM phases ph WHERE ph.project_id = v_project_id),
    'tasks',        (SELECT json_agg(tk ORDER BY tk.sort_order) FROM tasks tk WHERE tk.project_id = v_project_id),
    'dependencies', (SELECT json_agg(d)  FROM task_dependencies d WHERE d.project_id = v_project_id)
  )
  INTO v_result
  FROM projects p
  WHERE p.id = v_project_id;

  RETURN v_result;
END;
$$;

-- Grant execute to anon and authenticated so the RPC is callable without auth
GRANT EXECUTE ON FUNCTION get_shared_project(uuid) TO anon, authenticated;
