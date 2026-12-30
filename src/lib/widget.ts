// Hands deadlines, tasks and goal progress to the Android widget app, inside the phone. Nothing goes to a server.
const APP = 'ph.juantools.widget';
export const DOWNLOAD = 'https://github.com/sijivizcarra-gif/juantools-widget/releases/latest/download/juantools-widget.apk';
export type Pin = 'tasks' | 'cal';
export const WIDGET_EVENT = 'juantools-widget';
const READY = 'juantools-widget-ready';
/** Sinasabi kung bukas ang install page, para hindi magpatong ang ibang pop-up. */
export const WIDGET_PAGE = 'juantools-widget-page';
/** Idinudugtong sa kasalukuyang #page kapag wala pang widget app: pagbabago lang ng hash, kaya walang reload. */
export const HELP = '~widget-help';

export const rememberWidget = (ready: boolean) => {
  try { if (ready) localStorage.setItem(READY, '1'); else localStorage.removeItem(READY); } catch { /* walang storage */ }
};
export const showWidgetPage = (pin: Pin = 'tasks') => { dispatchEvent(new CustomEvent(WIDGET_EVENT, { detail: pin })); };
/** Unang beses: paliwanag muna. Pagkatapos noon, diretso na sa widget app. */
export const addWidget = (pin: Pin = 'tasks') => {
  let ready = false;
  try { ready = localStorage.getItem(READY) === '1'; } catch { /* walang storage */ }
  if (ready) location.href = widgetLink(pin); else showWidgetPage(pin);
};
export const isAndroid = () => /Android/i.test(navigator.userAgent);

const list = (key: string): Record<string, unknown>[] => {
  try { const v = JSON.parse(localStorage.getItem(key) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
};

export function widgetLink(pin?: 'tasks' | 'cal'): string {
  const goals = list('juantools-goals');
  const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
  let notes: Record<string, string> = {};
  try { notes = JSON.parse(localStorage.getItem('juantools-cal-notes') ?? '{}') ?? {}; } catch { /* walang notes */ }
  const c = Object.fromEntries(Object.entries(notes).filter(([date]) => date >= today.slice(0, 8) + '01')
    // mga paparating muna, saka ang pinakabagong lumipas, para hindi matanggal ang darating
    .sort(([a], [b]) => Number(a < today) - Number(b < today) || (a < today ? b.localeCompare(a) : a.localeCompare(b)))
    .slice(0, 20).map(([date, text]) => [date, String(text).slice(0, 60)]));
  const data = {
    c,
    d: list('juantools-deadlines').concat(list('juantools-exams').map(x => ({ name: `${x.type}: ${x.subject}`, date: x.date, time: x.time }))).filter(x => String(x.date) >= today).sort((a, b) => String(a.date).localeCompare(String(b.date)))
      .slice(0, 30).map(x => [String(x.name).slice(0, 60), x.date, String(x.time ?? '')]),
    t: list('juantools-tasks').filter(x => !x.done).slice(0, 30).map(x => String(x.text).slice(0, 60)),
    g: [goals.filter(x => x.done).length, goals.length],
  };
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  const code = btoa(Array.from(bytes, b => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_');
  return `intent://update?d=${encodeURIComponent(code)}${pin ? `&pin=${pin}` : ''}#Intent;scheme=juantools;package=${APP};S.browser_fallback_url=${encodeURIComponent(`${location.origin}${location.pathname}${location.search}${location.hash.split('~')[0] || '#home'}${HELP}`)};end`;
}
