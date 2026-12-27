// Hands deadlines, tasks and goal progress to the Android widget app, inside the phone. Nothing goes to a server.
const APP = 'ph.juantools.widget';
export const DOWNLOAD = 'https://github.com/sijivizcarra-gif/juantools-widget/releases/latest';
export const isAndroid = () => /Android/i.test(navigator.userAgent);

const list = (key: string): Record<string, unknown>[] => {
  try { const v = JSON.parse(localStorage.getItem(key) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
};

export function widgetLink(): string {
  const goals = list('juantools-goals');
  const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
  const data = {
    d: list('juantools-deadlines').filter(x => String(x.date) >= today).sort((a, b) => String(a.date).localeCompare(String(b.date)))
      .slice(0, 6).map(x => [String(x.name).slice(0, 60), x.date]),
    t: list('juantools-tasks').filter(x => !x.done).slice(0, 3).map(x => String(x.text).slice(0, 60)),
    g: [goals.filter(x => x.done).length, goals.length],
  };
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  const code = btoa(Array.from(bytes, b => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_');
  return `intent://update?d=${encodeURIComponent(code)}#Intent;scheme=juantools;package=${APP};S.browser_fallback_url=${encodeURIComponent(DOWNLOAD)};end`;
}
