import { useEffect, useMemo, useState } from 'react';
import WidgetButton from './WidgetButton';
import Card from './Card';
import type { Deadline } from '../lib/deadlines';

const OPEN_KEY = 'juantools-cal-open';
const NOTES_KEY = 'juantools-cal-notes';
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad2 = (n: number) => String(n).padStart(2, '0');
const fmtKey = (y: number, m: number, d: number) => `${y}-${pad2(m + 1)}-${pad2(d)}`;

const loadOpen = () => {
  try {
    const v = localStorage.getItem(OPEN_KEY);
    return v === null ? true : v === '1';
  } catch {
    return true;
  }
};

const loadNotes = (): Record<string, string> => {
  try {
    const raw = JSON.parse(localStorage.getItem(NOTES_KEY) ?? '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
};

export default function CalendarCard({ deadlines }: { deadlines: Deadline[] }) {
  const now = new Date();
  const todayKey = fmtKey(now.getFullYear(), now.getMonth(), now.getDate());
  const [open, setOpen] = useState(loadOpen);
  const [view, setView] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [selected, setSelected] = useState(todayKey);
  const [notes, setNotes] = useState<Record<string, string>>(loadNotes);
  const [draft, setDraft] = useState(() => loadNotes()[todayKey] ?? '');
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    try { localStorage.setItem(OPEN_KEY, open ? '1' : '0'); } catch { /* walang storage */ }
  }, [open]);

  useEffect(() => {
    try { localStorage.setItem(NOTES_KEY, JSON.stringify(notes)); } catch { /* walang storage */ }
  }, [notes]);

  useEffect(() => {
    setDraft(notes[selected] ?? '');
    setSavedFlag(false);
  }, [selected, notes]);

  const deadlineMap = useMemo(() => {
    const map: Record<string, Deadline[]> = {};
    for (const d of deadlines) {
      if (!map[d.date]) map[d.date] = [];
      map[d.date].push(d);
    }
    return map;
  }, [deadlines]);

  const firstDay = new Date(view.y, view.m, 1).getDay();
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
  const monthLabel = new Date(view.y, view.m, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const cells: (number | null)[] = [
    ...Array.from({ length: firstDay }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const shiftMonth = (delta: number) => {
    const next = new Date(view.y, view.m + delta, 1);
    setView({ y: next.getFullYear(), m: next.getMonth() });
  };

  const goToday = () => {
    setView({ y: now.getFullYear(), m: now.getMonth() });
    setSelected(todayKey);
  };

  const saveNote = () => {
    const trimmed = draft.trim();
    setNotes(prev => {
      const next = { ...prev };
      if (trimmed) next[selected] = trimmed;
      else delete next[selected];
      return next;
    });
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 1600);
  };

  const clearNote = () => {
    setDraft('');
    setNotes(prev => {
      const next = { ...prev };
      delete next[selected];
      return next;
    });
  };

  const selectedLabel = (() => {
    const [y, m, d] = selected.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  })();
  const selectedDeadlines = deadlineMap[selected] ?? [];

  return (
    <Card className="cal-card">
      <WidgetButton pin="cal" />
      <div className="cal-head">
        <div>
          <h2>Study Calendar</h2>
          {!open && <small className="cal-sub">{monthLabel} · Tap to expand notes & deadlines</small>}
        </div>
        <button
          type="button"
          className="cal-toggle"
          aria-expanded={open}
          aria-controls="study-calendar-body"
          onClick={() => setOpen(!open)}
        >
          {open ? 'Hide' : 'Show'}
        </button>
      </div>

      {open && (
        <div id="study-calendar-body" className="cal-body">
          <div className="cal-nav">
            <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => shiftMonth(-1)}>‹</button>
            <b className="cal-month">{monthLabel}</b>
            <div className="cal-nav-right">
              <button type="button" className="cal-today-btn" onClick={goToday}>Today</button>
              <button type="button" className="icon-btn" aria-label="Next month" onClick={() => shiftMonth(1)}>›</button>
            </div>
          </div>

          <div className="cal-grid" role="grid" aria-label={monthLabel}>
            {weekdays.map(w => <div key={w} className="cal-wd" aria-hidden="true">{w}</div>)}
            {cells.map((day, idx) => {
              if (!day) return <div key={`e-${idx}`} className="cal-cell empty" aria-hidden="true" />;
              const key = fmtKey(view.y, view.m, day);
              const note = notes[key];
              const items = deadlineMap[key] ?? [];
              const isToday = key === todayKey;
              const isSel = key === selected;
              return (
                <button
                  key={key}
                  type="button"
                  className={`cal-cell${isToday ? ' is-today' : ''}${isSel ? ' sel' : ''}${note ? ' has-note' : ''}${items.length ? ' has-due' : ''}`}
                  aria-pressed={isSel}
                  aria-label={`${key}${items.length ? `, ${items.length} deadline${items.length > 1 ? 's' : ''}` : ''}${note ? `, note: ${note}` : ''}`}
                  onClick={() => setSelected(key)}
                >
                  <span className="cal-num">{day}</span>
                  {(note || items.length > 0) && (
                    <span className="cal-mini">
                      {items.length > 0 && <i className="cal-dot due" title={items.map(x => x.name).join(', ')} />}
                      {note && <i className="cal-dot note" title={note} />}
                    </span>
                  )}
                  {note && <span className="cal-preview">{note}</span>}
                </button>
              );
            })}
          </div>

          <div className="cal-editor">
            <div className="cal-editor-head">
              <b>{selectedLabel}</b>
              {savedFlag && <span className="cal-saved" role="status">Saved!</span>}
            </div>
            {selectedDeadlines.length > 0 && (
              <div className="cal-due-list">
                {selectedDeadlines.map(d => (
                  <span key={d.id} className="cal-due-pill">{d.name}</span>
                ))}
              </div>
            )}
            <textarea
              rows={2}
              aria-label={`Notes and reminders for ${selectedLabel}`}
              placeholder="Write a note or reminder for this day…"
              value={draft}
              onChange={e => setDraft(e.target.value)}
            />
            <div className="row">
              <button type="button" className="main" onClick={saveNote}>Save note</button>
              {(notes[selected] || draft) && (
                <button type="button" onClick={clearNote}>Clear</button>
              )}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
