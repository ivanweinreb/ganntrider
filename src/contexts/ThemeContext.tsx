import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { AppTheme, ThemeVariables } from '../lib/database.types';
import { supabase } from '../lib/supabase';

export const PRESET_THEMES: AppTheme[] = [
  {
    id: '00000000-0000-0000-0000-000000000001',
    name: 'Obsidianite',
    is_preset: true,
    user_id: null,
    variables: {
      'bg-primary':       '#0B0C10',
      'bg-secondary':     '#1F2833',
      'bg-tertiary':      '#162029',
      'text-heading':     '#EEFCFF',
      'text-body':        '#9EAAB8',
      'text-muted':       '#5A6878',
      'accent-glow':      '#66FCF1',
      'accent-secondary': '#45A29E',
      'accent-border':    'rgba(102,252,241,0.18)',
      'accent-glow-rgb':  '102,252,241',
      'status-todo':      '#9AA0AD',
      'status-progress':  '#E07B00',
      'status-blocked':   '#FF003C',
      'status-done':      '#4A8A5A',
      'critical-color':   '#66FCF1',
      'stripe-color':     'rgba(102,252,241,0.15)',
    },
  },
  {
    id: '00000000-0000-0000-0000-000000000002',
    name: 'AnuPpuccin',
    is_preset: true,
    user_id: null,
    variables: {
      'bg-primary':       '#1A1026',
      'bg-secondary':     '#241533',
      'bg-tertiary':      '#1E1230',
      'text-heading':     '#F2EEFF',
      'text-body':        '#B8A8D4',
      'text-muted':       '#6E5A8A',
      'accent-glow':      '#D0A0FF',
      'accent-secondary': '#9B6DCC',
      'accent-border':    'rgba(208,160,255,0.18)',
      'accent-glow-rgb':  '208,160,255',
      'status-todo':      '#9AA0AD',
      'status-progress':  '#E07B00',
      'status-blocked':   '#FF003C',
      'status-done':      '#4A8A5A',
      'critical-color':   '#D0A0FF',
      'stripe-color':     'rgba(208,160,255,0.15)',
    },
  },
  {
    id: '00000000-0000-0000-0000-000000000003',
    name: 'Wasp',
    is_preset: true,
    user_id: null,
    variables: {
      'bg-primary':       '#0A0A0A',
      'bg-secondary':     '#141414',
      'bg-tertiary':      '#0F0F0F',
      'text-heading':     '#FFFFFF',
      'text-body':        '#A0A0A0',
      'text-muted':       '#505050',
      'accent-glow':      '#FFB800',
      'accent-secondary': '#CC8800',
      'accent-border':    'rgba(255,184,0,0.18)',
      'accent-glow-rgb':  '255,184,0',
      'status-todo':      '#9AA0AD',
      'status-progress':  '#E07B00',
      'status-blocked':   '#FF003C',
      'status-done':      '#4A8A5A',
      'critical-color':   '#FFB800',
      'stripe-color':     'rgba(255,184,0,0.15)',
    },
  },
  // ── Cyberpunk ───────────────────────────────────────────────────
  {
    id: '00000000-0000-0000-0000-000000000004',
    name: 'Cyberpunk',
    is_preset: true,
    user_id: null,
    variables: {
      'bg-primary':       '#0D001A',
      'bg-secondary':     '#160028',
      'bg-tertiary':      '#0A0015',
      'text-heading':     '#F0E6FF',
      'text-body':        '#C89FE0',
      'text-muted':       '#6B4B8A',
      'accent-glow':      '#FF2D78',
      'accent-secondary': '#BD00FF',
      'accent-border':    'rgba(255,45,120,0.22)',
      'accent-glow-rgb':  '255,45,120',
      'status-todo':      '#8C7AAA',
      'status-progress':  '#BD00FF',
      'status-blocked':   '#FF2D78',
      'status-done':      '#00FFB3',
      'critical-color':   '#FF2D78',
      'stripe-color':     'rgba(255,45,120,0.12)',
    },
  },
  // ── Tron ────────────────────────────────────────────────────────
  {
    id: '00000000-0000-0000-0000-000000000005',
    name: 'Tron',
    is_preset: true,
    user_id: null,
    variables: {
      'bg-primary':       '#000810',
      'bg-secondary':     '#001220',
      'bg-tertiary':      '#000C18',
      'text-heading':     '#E8F8FF',
      'text-body':        '#7AC8E8',
      'text-muted':       '#2A5870',
      'accent-glow':      '#00C8FF',
      'accent-secondary': '#0088BB',
      'accent-border':    'rgba(0,200,255,0.22)',
      'accent-glow-rgb':  '0,200,255',
      'status-todo':      '#4A7A9B',
      'status-progress':  '#00C8FF',
      'status-blocked':   '#FF4400',
      'status-done':      '#00FF9F',
      'critical-color':   '#00C8FF',
      'stripe-color':     'rgba(0,200,255,0.10)',
    },
  },
  // ── Oblivion ────────────────────────────────────────────────────
  {
    id: '00000000-0000-0000-0000-000000000006',
    name: 'Oblivion',
    is_preset: true,
    user_id: null,
    variables: {
      'bg-primary':       '#0A0C0F',
      'bg-secondary':     '#111418',
      'bg-tertiary':      '#0D1014',
      'text-heading':     '#D8E8F0',
      'text-body':        '#7A9CAD',
      'text-muted':       '#3A5060',
      'accent-glow':      '#E8D5A0',
      'accent-secondary': '#B8A070',
      'accent-border':    'rgba(232,213,160,0.18)',
      'accent-glow-rgb':  '232,213,160',
      'status-todo':      '#5A7A8A',
      'status-progress':  '#D4964A',
      'status-blocked':   '#C04040',
      'status-done':      '#608060',
      'critical-color':   '#E8D5A0',
      'stripe-color':     'rgba(232,213,160,0.10)',
    },
  },
  // ── Dracula ─────────────────────────────────────────────────────
  {
    id: '00000000-0000-0000-0000-000000000007',
    name: 'Dracula',
    is_preset: true,
    user_id: null,
    variables: {
      'bg-primary':       '#282A36',
      'bg-secondary':     '#21222C',
      'bg-tertiary':      '#1E1F29',
      'text-heading':     '#F8F8F2',
      'text-body':        '#BDBFCA',
      'text-muted':       '#6272A4',
      'accent-glow':      '#BD93F9',
      'accent-secondary': '#FF79C6',
      'accent-border':    'rgba(189,147,249,0.22)',
      'accent-glow-rgb':  '189,147,249',
      'status-todo':      '#6272A4',
      'status-progress':  '#FFB86C',
      'status-blocked':   '#FF5555',
      'status-done':      '#50FA7B',
      'critical-color':   '#FF79C6',
      'stripe-color':     'rgba(189,147,249,0.12)',
    },
  },
  // ── Nord ────────────────────────────────────────────────────────
  {
    id: '00000000-0000-0000-0000-000000000008',
    name: 'Nord',
    is_preset: true,
    user_id: null,
    variables: {
      'bg-primary':       '#2E3440',
      'bg-secondary':     '#3B4252',
      'bg-tertiary':      '#272C38',
      'text-heading':     '#ECEFF4',
      'text-body':        '#D8DEE9',
      'text-muted':       '#616E88',
      'accent-glow':      '#88C0D0',
      'accent-secondary': '#5E81AC',
      'accent-border':    'rgba(136,192,208,0.22)',
      'accent-glow-rgb':  '136,192,208',
      'status-todo':      '#7B88A1',
      'status-progress':  '#EBCB8B',
      'status-blocked':   '#BF616A',
      'status-done':      '#A3BE8C',
      'critical-color':   '#88C0D0',
      'stripe-color':     'rgba(136,192,208,0.12)',
    },
  },
  // ── Everforest ──────────────────────────────────────────────────
  {
    id: '00000000-0000-0000-0000-000000000009',
    name: 'Everforest',
    is_preset: true,
    user_id: null,
    variables: {
      'bg-primary':       '#1E2326',
      'bg-secondary':     '#272E33',
      'bg-tertiary':      '#1A1F22',
      'text-heading':     '#D3C6AA',
      'text-body':        '#9DA9A0',
      'text-muted':       '#4E5A52',
      'accent-glow':      '#83C092',
      'accent-secondary': '#A7C080',
      'accent-border':    'rgba(131,192,146,0.20)',
      'accent-glow-rgb':  '131,192,146',
      'status-todo':      '#7A8478',
      'status-progress':  '#DBBC7F',
      'status-blocked':   '#E67E80',
      'status-done':      '#A7C080',
      'critical-color':   '#83C092',
      'stripe-color':     'rgba(131,192,146,0.12)',
    },
  },
  // ── Solarized Dark ──────────────────────────────────────────────
  {
    id: '00000000-0000-0000-0000-000000000010',
    name: 'Solarized Dark',
    is_preset: true,
    user_id: null,
    variables: {
      'bg-primary':       '#002B36',
      'bg-secondary':     '#073642',
      'bg-tertiary':      '#001E26',
      'text-heading':     '#FDF6E3',
      'text-body':        '#93A1A1',
      'text-muted':       '#586E75',
      'accent-glow':      '#2AA198',
      'accent-secondary': '#268BD2',
      'accent-border':    'rgba(42,161,152,0.22)',
      'accent-glow-rgb':  '42,161,152',
      'status-todo':      '#657B83',
      'status-progress':  '#CB4B16',
      'status-blocked':   '#DC322F',
      'status-done':      '#859900',
      'critical-color':   '#2AA198',
      'stripe-color':     'rgba(42,161,152,0.12)',
    },
  },
];

function applyTheme(vars: ThemeVariables) {
  const root = document.documentElement;
  (Object.keys(vars) as (keyof ThemeVariables)[]).forEach(key => {
    root.style.setProperty(`--${key}`, vars[key]);
  });
}

interface ThemeContextValue {
  activeTheme: AppTheme;
  themes: AppTheme[];
  setTheme: (theme: AppTheme) => void;
  saveCustomTheme: (name: string, variables: ThemeVariables) => Promise<AppTheme | null>;
  updateCustomTheme: (id: string, name: string, variables: ThemeVariables) => Promise<AppTheme | null>;
  deleteCustomTheme: (id: string) => Promise<void>;
  loading: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
  activeTheme: PRESET_THEMES[0],
  themes: PRESET_THEMES,
  setTheme: () => {},
  saveCustomTheme: async () => null,
  updateCustomTheme: async () => null,
  deleteCustomTheme: async () => {},
  loading: false,
});

export function useTheme() {
  return useContext(ThemeContext);
}

const LS_THEME_KEY = 'gantt_rider_theme';

export function ThemeProvider({ children, userId }: { children: React.ReactNode; userId?: string }) {
  const [activeTheme, setActiveTheme] = useState<AppTheme>(() => {
    try {
      const stored = localStorage.getItem(LS_THEME_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as AppTheme;
        applyTheme(parsed.variables);
        return parsed;
      }
    } catch {}
    applyTheme(PRESET_THEMES[0].variables);
    return PRESET_THEMES[0];
  });
  const [customThemes, setCustomThemes] = useState<AppTheme[]>([]);
  const [loading, setLoading] = useState(false);

  // Load user custom themes + saved preference
  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    Promise.all([
      supabase.from('themes').select('*').eq('user_id', userId),
      supabase.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
    ]).then(([{ data: customData }, { data: prefData }]) => {
      const customs = (customData ?? []).map(t => ({
        id: t.id,
        name: t.name,
        variables: t.variables as ThemeVariables,
        is_preset: false,
        user_id: t.user_id,
      }));
      setCustomThemes(customs);

      if (prefData?.active_theme_id) {
        const allThemes = [...PRESET_THEMES, ...customs];
        const saved = allThemes.find(t => t.id === prefData.active_theme_id);
        if (saved) {
          setActiveTheme(saved);
          applyTheme(saved.variables);
          localStorage.setItem(LS_THEME_KEY, JSON.stringify(saved));
        }
      }
    }).finally(() => setLoading(false));
  }, [userId]);

  const setTheme = useCallback((theme: AppTheme) => {
    setActiveTheme(theme);
    applyTheme(theme.variables);
    localStorage.setItem(LS_THEME_KEY, JSON.stringify(theme));

    if (userId) {
      supabase.from('user_preferences')
        .upsert({ user_id: userId, active_theme_id: theme.id, updated_at: new Date().toISOString() })
        .then(() => {});
    }
  }, [userId]);

  const saveCustomTheme = useCallback(async (name: string, variables: ThemeVariables): Promise<AppTheme | null> => {
    if (!userId) return null;
    const { data, error } = await supabase.from('themes')
      .insert({ user_id: userId, name, variables, is_preset: false })
      .select()
      .maybeSingle();
    if (error || !data) return null;
    const newTheme: AppTheme = {
      id: data.id,
      name: data.name,
      variables: data.variables as ThemeVariables,
      is_preset: false,
      user_id: data.user_id,
    };
    setCustomThemes(prev => [...prev, newTheme]);
    return newTheme;
  }, [userId]);

  const updateCustomTheme = useCallback(async (id: string, name: string, variables: ThemeVariables): Promise<AppTheme | null> => {
    if (!userId) return null;
    const { data, error } = await supabase.from('themes')
      .update({ name, variables })
      .eq('id', id)
      .eq('user_id', userId)
      .select()
      .maybeSingle();
    if (error || !data) return null;
    const updated: AppTheme = {
      id: data.id,
      name: data.name,
      variables: data.variables as ThemeVariables,
      is_preset: false,
      user_id: data.user_id,
    };
    setCustomThemes(prev => prev.map(t => t.id === id ? updated : t));
    return updated;
  }, [userId]);

  const deleteCustomTheme = useCallback(async (id: string) => {
    if (!userId) return;
    await supabase.from('themes').delete().eq('id', id).eq('user_id', userId);
    setCustomThemes(prev => prev.filter(t => t.id !== id));
    if (activeTheme.id === id) setTheme(PRESET_THEMES[0]);
  }, [userId, activeTheme.id, setTheme]);

  const themes = [...PRESET_THEMES, ...customThemes];

  return (
    <ThemeContext.Provider value={{ activeTheme, themes, setTheme, saveCustomTheme, updateCustomTheme, deleteCustomTheme, loading }}>
      {children}
    </ThemeContext.Provider>
  );
}
