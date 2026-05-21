
/*
  # Fix Infinite RLS Recursion on Projects, Project Share Tokens, and Project Members

  ## Problem
  Infinite recursion caused by circular policy references:
  - `projects` "Public read via share token" queries `project_share_tokens`
  - `project_share_tokens` "Owners can select their project share tokens" queries back into `projects`
  - `project_members` "members_delete" also queries back into `projects`

  ## Solution
  1. Add `owner_id` column to `project_share_tokens` so ownership can be checked without joining `projects`
  2. Rewrite all `project_share_tokens` policies to use `owner_id` directly — no cross-table join
  3. Rewrite `project_members` policies to avoid querying `projects` (use a security definer function)

  ## Changes
  - `project_share_tokens`: add `owner_id uuid` column
  - Drop and recreate all policies on `project_share_tokens` using direct `owner_id` check
  - Drop and recreate `members_delete` policy on `project_members` using a security definer function
*/

-- 1. Add owner_id to project_share_tokens
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'project_share_tokens' AND column_name = 'owner_id'
  ) THEN
    ALTER TABLE project_share_tokens ADD COLUMN owner_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Backfill owner_id from projects table for any existing tokens
UPDATE project_share_tokens t
SET owner_id = p.owner_id
FROM projects p
WHERE p.id = t.project_id
  AND t.owner_id IS NULL;

-- 2. Drop all existing policies on project_share_tokens
DROP POLICY IF EXISTS "Anyone can look up a token by value" ON project_share_tokens;
DROP POLICY IF EXISTS "Owners can select their project share tokens" ON project_share_tokens;
DROP POLICY IF EXISTS "Owners can insert share tokens for their projects" ON project_share_tokens;
DROP POLICY IF EXISTS "Owners can delete share tokens for their projects" ON project_share_tokens;

-- 3. Recreate project_share_tokens policies without cross-table joins
CREATE POLICY "Anyone can read tokens"
  ON project_share_tokens FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Owners can insert share tokens"
  ON project_share_tokens FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Owners can delete share tokens"
  ON project_share_tokens FOR DELETE
  TO authenticated
  USING (owner_id = auth.uid());

-- 4. Create a security definer function to check project ownership
--    without triggering RLS on projects (breaks the recursion for project_members)
CREATE OR REPLACE FUNCTION is_project_owner(p_project_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM projects
    WHERE id = p_project_id AND owner_id = auth.uid()
  );
$$;

-- 5. Fix project_members policies that reference projects directly
DROP POLICY IF EXISTS "members_delete" ON project_members;

CREATE POLICY "members_delete"
  ON project_members FOR DELETE
  TO authenticated
  USING (is_project_owner(project_id));
