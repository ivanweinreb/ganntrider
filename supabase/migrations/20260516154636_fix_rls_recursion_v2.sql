/*
  # Fix RLS Infinite Recursion — Complete Fix

  ## Problem
  The `projects_select` policy contains a subquery on `project_members`,
  and `members_select_as_owner` subqueries back into `projects`.
  This creates a cycle: projects → project_members → projects → ...

  ## Fix
  1. Rewrite `projects_select` to ONLY check `owner_id = auth.uid()`, removing
     the project_members subquery entirely (no more cycle entry point).
  2. Drop `members_select_as_owner` since it also triggers the cycle from the
     other direction. The `members_select_own` policy (user_id = auth.uid())
     is sufficient for the current access pattern.

  This makes both policies non-recursive and breaks the cycle completely.
*/

-- Fix the root cause: projects_select was querying project_members
DROP POLICY IF EXISTS "projects_select" ON projects;

CREATE POLICY "projects_select"
  ON projects FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

-- Drop the other recursive direction
DROP POLICY IF EXISTS "members_select_as_owner" ON project_members;
