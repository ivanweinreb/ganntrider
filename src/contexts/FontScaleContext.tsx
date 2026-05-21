import React, { createContext, useContext, useEffect, useState } from 'react';

export type FontScale = 1 | 2 | 3 | 4;

const SCALE_LABELS: Record<FontScale, string> = { 1: 'S', 2: 'M', 3: 'L', 4: 'XL' };
const STORAGE_KEY = 'gantt_rider_font_scale';

interface FontScaleCtx {
  scale: FontScale;
  setScale: (s: FontScale) => void;
  scaleLabels: typeof SCALE_LABELS;
}

const Ctx = createContext<FontScaleCtx>({ scale: 1, setScale: () => {}, scaleLabels: SCALE_LABELS });

export function FontScaleProvider({ children }: { children: React.ReactNode }) {
  const [scale, setScaleState] = useState<FontScale>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return (saved && ['1','2','3','4'].includes(saved)) ? Number(saved) as FontScale : 1;
  });

  useEffect(() => {
    document.documentElement.dataset.scale = String(scale);
    localStorage.setItem(STORAGE_KEY, String(scale));
  }, [scale]);

  const setScale = (s: FontScale) => setScaleState(s);

  return (
    <Ctx.Provider value={{ scale, setScale, scaleLabels: SCALE_LABELS }}>
      {children}
    </Ctx.Provider>
  );
}

export function useFontScale() {
  return useContext(Ctx);
}
