/*
  # Fix infinite recursion on projects "Public read via share token" policy

  ## Problem
  The "Public read via share token" policy on `projects` does:
    EXISTS (SELECT 1 FROM project_share_tokens WHERE ...)
  
  Postgres evaluates RLS on `project_share_tokens` during that subquery,
  which in turn triggers the `projects` SELECT policy again → infinite recursion.

  ## Fix
  Wrap the token lookup in a SECURITY DEFINER function that bypasses RLS,
  then rewrite the projects policy to call that function instead.
*/

-- Helper: check if a project has a valid (non-expired) share token
-- SECURITY DEFINER bypasses RLS on project_share_tokens, breaking the cycle
CREATE OR REPLACE FUNCTION project_has_valid_token(p_project_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM project_share_tokens
    WHERE project_id = p_project_id
      AND (expires_at IS NULL OR expires_at > now())
  );
$$;

-- Replace the recursive policy with one that calls the safe function
DROP POLICY IF EXISTS "Public read via share token" ON projects;

CREATE POLICY "Public read via share token"
  ON projects FOR SELECT
  TO anon, authenticated
  USING (project_has_valid_token(id));
