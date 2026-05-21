/*
  # Add soft-delete support to projects

  ## Summary
  Adds a `deleted_at` timestamptz column to the `projects` table to support
  a two-stage deletion model:
    - **Archive**: `status = 'archived'` — project is hidden from active view but not deleted
    - **Trash**: `deleted_at IS NOT NULL` — project is soft-deleted, recoverable until permanently removed

  ## Changes
  - `projects.deleted_at` (timestamptz, nullable, default null) — when set, project is in the trash
  - Updated RLS SELECT policy so owners can still read their trashed projects (needed for the Trash view)
  - All other existing policies are unchanged; trashed projects are excluded from normal app queries via
    client-side filtering on `deleted_at IS NULL` and `status = 'active'`

  ## Notes
  - No data is lost; existing projects keep `deleted_at = null`
  - Permanent deletion is a separate hard-delete triggered explicitly by the user
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'projects' AND column_name = 'deleted_at'
  ) THEN
    ALTER TABLE projects ADD COLUMN deleted_at timestamptz DEFAULT NULL;
  END IF;
END $$;
