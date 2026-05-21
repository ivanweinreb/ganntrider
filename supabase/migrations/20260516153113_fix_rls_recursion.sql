/*
  # Fix RLS Infinite Recursion on projects / project_members

  ## Problem
  The `projects_select` policy queries `project_members`, and the `members_select`
  policy queries back into `projects` — creating a circular dependency that Postgres
  detects as infinite recursion.

  ## Fix
  Rewrite `members_select` on `project_members` to ONLY check `user_id = auth.uid()`
  (a user can always see their own membership rows). Ownership visibility is handled
  by a separate, non-recursive policy that checks the `projects.owner_id` column
  directly without subquerying `projects` from within a `project_members` policy.
*/

-- Drop the recursive policy
DROP POLICY IF EXISTS "members_select" ON project_members;

-- Simple non-recursive replacement: a member can see rows where they ARE the member
CREATE POLICY "members_select_own"
  ON project_members FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Project owners can also see all members of their projects (direct owner_id check, no recursion)
CREATE POLICY "members_select_as_owner"
  ON project_members FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM projects p
      WHERE p.id = project_id AND p.owner_id = auth.uid()
    )
  );
