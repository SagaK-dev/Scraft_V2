export interface Settings {
  fov: number;
  sensitivity: number;
  viewBob: boolean;
}
export const DEFAULT_SETTINGS: Readonly<Settings> = { fov: 75, sensitivity: 1, viewBob: true };
const KEY = 'scraft-v2:settings:v1';
export function normalizeSettings(value: unknown): Settings {
  const data = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const finite = (key: string, fallback: number, min: number, max: number): number => {
    const v = data[key];
    return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
  };
  return {
    fov: finite('fov', 75, 50, 110),
    sensitivity: finite('sensitivity', 1, 0.2, 3),
    viewBob: typeof data.viewBob === 'boolean' ? data.viewBob : true,
  };
}
export function loadSettings(): Settings {
  try { return normalizeSettings(JSON.parse(localStorage.getItem(KEY) ?? 'null')); }
  catch { return { ...DEFAULT_SETTINGS }; }
}
export function saveSettings(settings: Settings): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); return true; }
  catch { return false; }
}
