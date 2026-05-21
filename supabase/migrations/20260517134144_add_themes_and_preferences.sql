/*
  # Add Themes and User Preferences Tables

  1. New Tables
    - `themes`
      - `id` (uuid, primary key)
      - `user_id` (uuid, nullable — null means preset/system theme)
      - `name` (text)
      - `variables` (jsonb — stores all CSS variable values)
      - `is_preset` (boolean — true for built-in themes)
      - `created_at` (timestamptz)
    - `user_preferences`
      - `user_id` (uuid, primary key, references auth.users)
      - `active_theme_id` (uuid, nullable)
      - `font_scale` (integer, default 2)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on both tables
    - Preset themes (is_preset=true) are readable by all authenticated users
    - Users can only read/write their own custom themes
    - Users can only read/write their own preferences

  3. Seed built-in preset themes
    - Obsidianite (default)
    - AnuPpuccin
    - Wasp
*/

CREATE TABLE IF NOT EXISTS themes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  variables jsonb NOT NULL DEFAULT '{}',
  is_preset boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  active_theme_id uuid REFERENCES themes(id) ON DELETE SET NULL,
  font_scale integer NOT NULL DEFAULT 2,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE themes ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

-- Preset themes are readable by all authenticated users
CREATE POLICY "Authenticated users can read preset themes"
  ON themes FOR SELECT
  TO authenticated
  USING (is_preset = true);

-- Users can read their own custom themes
CREATE POLICY "Users can read own themes"
  ON themes FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can insert their own custom themes
CREATE POLICY "Users can create own themes"
  ON themes FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND is_preset = false);

-- Users can update their own custom themes
CREATE POLICY "Users can update own themes"
  ON themes FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND is_preset = false)
  WITH CHECK (auth.uid() = user_id AND is_preset = false);

-- Users can delete their own custom themes
CREATE POLICY "Users can delete own themes"
  ON themes FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id AND is_preset = false);

-- Users can read their own preferences
CREATE POLICY "Users can read own preferences"
  ON user_preferences FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can insert their own preferences
CREATE POLICY "Users can create own preferences"
  ON user_preferences FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own preferences
CREATE POLICY "Users can update own preferences"
  ON user_preferences FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Seed preset themes (no user_id = system-level, readable via separate policy)
-- We use a special insert that bypasses user_id requirement for presets
-- by inserting via service role during migration

INSERT INTO themes (id, user_id, name, variables, is_preset) VALUES
(
  '00000000-0000-0000-0000-000000000001',
  NULL,
  'Obsidianite',
  '{
    "bg-primary": "#0B0C10",
    "bg-secondary": "#1F2833",
    "bg-tertiary": "#162029",
    "text-heading": "#EEFCFF",
    "text-body": "#9EAAB8",
    "text-muted": "#5A6878",
    "accent-glow": "#66FCF1",
    "accent-secondary": "#45A29E",
    "accent-border": "rgba(102,252,241,0.18)",
    "accent-glow-rgb": "102,252,241",
    "status-todo": "#9AA0AD",
    "status-progress": "#E07B00",
    "status-blocked": "#FF003C",
    "status-done": "#4A8A5A",
    "critical-color": "#66FCF1",
    "stripe-color": "rgba(102,252,241,0.15)"
  }',
  true
),
(
  '00000000-0000-0000-0000-000000000002',
  NULL,
  'AnuPpuccin',
  '{
    "bg-primary": "#1A1026",
    "bg-secondary": "#241533",
    "bg-tertiary": "#1E1230",
    "text-heading": "#F2EEFF",
    "text-body": "#B8A8D4",
    "text-muted": "#6E5A8A",
    "accent-glow": "#D0A0FF",
    "accent-secondary": "#9B6DCC",
    "accent-border": "rgba(208,160,255,0.18)",
    "accent-glow-rgb": "208,160,255",
    "status-todo": "#9AA0AD",
    "status-progress": "#E07B00",
    "status-blocked": "#FF003C",
    "status-done": "#4A8A5A",
    "critical-color": "#D0A0FF",
    "stripe-color": "rgba(208,160,255,0.15)"
  }',
  true
),
(
  '00000000-0000-0000-0000-000000000003',
  NULL,
  'Wasp',
  '{
    "bg-primary": "#0A0A0A",
    "bg-secondary": "#141414",
    "bg-tertiary": "#0F0F0F",
    "text-heading": "#FFFFFF",
    "text-body": "#A0A0A0",
    "text-muted": "#505050",
    "accent-glow": "#FFB800",
    "accent-secondary": "#CC8800",
    "accent-border": "rgba(255,184,0,0.18)",
    "accent-glow-rgb": "255,184,0",
    "status-todo": "#9AA0AD",
    "status-progress": "#E07B00",
    "status-blocked": "#FF003C",
    "status-done": "#4A8A5A",
    "critical-color": "#FFB800",
    "stripe-color": "rgba(255,184,0,0.15)"
  }',
  true
)
ON CONFLICT (id) DO NOTHING;
