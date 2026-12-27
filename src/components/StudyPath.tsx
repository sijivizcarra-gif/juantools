import { useMemo, type CSSProperties } from 'react';
import Card from './Card';
import Mascot, { type Mood } from './Mascot';

const STREAK_KEY = 'juantools-streak';

type StreakData = { count: number; lastDay: string };

const pad2 = (n: number) => String(n).padStart(2, '0');
const todayStamp = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

function bumpStreak(): number {
  const today = todayStamp();
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const yesterday = todayStamp(y);
  try {
    const raw = JSON.parse(localStorage.getItem(STREAK_KEY) ?? 'null') as StreakData | null;
    if (raw && typeof raw.count === 'number' && typeof raw.lastDay === 'string') {
      if (raw.lastDay === today) return raw.count;
      const next = raw.lastDay === yesterday ? raw.count + 1 : 1;
      localStorage.setItem(STREAK_KEY, JSON.stringify({ count: next, lastDay: today }));
      return next;
    }
    localStorage.setItem(STREAK_KEY, JSON.stringify({ count: 1, lastDay: today }));
    return 1;
  } catch {
    return 1;
  }
}

export type StudyStats = {
  streak: number;
  tasksDone: number;
  goalsDone: number;
  journalCount: number;
  xp: number;
  questsDone: number;
};

export function useStudyStats(): StudyStats {
  return useMemo(() => {
    const streak = bumpStreak();
    let tasksDone = 0;
    let goalsDone = 0;
    let journalCount = 0;
    try {
      const tasks = JSON.parse(localStorage.getItem('juantools-tasks') ?? '[]');
      if (Array.isArray(tasks)) tasksDone = tasks.filter((t: { done?: boolean }) => Boolean(t?.done)).length;
    } catch { /* ignore */ }
    try {
      const goals = JSON.parse(localStorage.getItem('juantools-goals') ?? '[]');
      if (Array.isArray(goals)) goalsDone = goals.filter((g: { done?: boolean }) => Boolean(g?.done)).length;
    } catch { /* ignore */ }
    try {
      const notes = JSON.parse(localStorage.getItem('juantools-journal') ?? '[]');
      if (Array.isArray(notes)) journalCount = notes.length;
    } catch { /* ignore */ }

    const xp = tasksDone * 15 + goalsDone * 25 + journalCount * 10 + streak * 5;
    const questsDone = (tasksDone >= 2 ? 1 : 0) + (goalsDone >= 1 ? 1 : 0) + (journalCount >= 1 ? 1 : 0);
    return { streak, tasksDone, goalsDone, journalCount, xp, questsDone };
  }, []);
}

export function StudyStatsBar({ stats }: { stats: StudyStats }) {
  return (
    <div className="stats-strip wide" role="region" aria-label="Study progress">
      <div className="stat-pill">
        <span className="stat-icon" aria-hidden="true">🔥</span>
        <b>{stats.streak}</b>
        <small>day{stats.streak === 1 ? '' : 's'}</small>
      </div>
      <div className="stat-pill">
        <span className="stat-icon" aria-hidden="true">⭐</span>
        <b>{stats.xp}</b>
        <small>XP</small>
      </div>
      <div className="stat-pill">
        <span className="stat-icon" aria-hidden="true">🎯</span>
        <b>{stats.questsDone}/3</b>
        <small>quests</small>
      </div>
    </div>
  );
}

const pathNodes = [
  {
    key: 'recall',
    href: '#recall',
    label: 'Recall Studio',
    sub: 'Flashcards & quiz',
    bg: 'var(--block-lilac)',
    offset: '0px',
    mob: '0px',
    icon: 'M4 6h13v12H4zM20 8v12H8',
    start: true,
  },
  {
    key: 'focus',
    href: '#focus',
    label: 'Focus Timer',
    sub: 'Tasks & Pomodoro',
    bg: 'var(--block-coral)',
    offset: '-46px',
    mob: '-24px',
    icon: 'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z',
  },
  {
    key: 'math',
    href: '#math',
    label: 'Math Workspace',
    sub: 'Sketch & solve',
    bg: 'var(--block-cream)',
    offset: '-58px',
    mob: '-28px',
    icon: 'M5 12h14M12 5v14M4 4h16v16H4z',
  },
  {
    key: 'pdf',
    href: '#pdf',
    label: 'PDF Tools',
    sub: 'Scan & merge',
    bg: 'var(--block-mint)',
    offset: '0px',
    mob: '0px',
    icon: 'M6 3h8l4 4v14H6zM14 3v4h4',
  },
  {
    key: 'companion',
    href: '#companion',
    label: 'Goals & Pet',
    sub: 'Puzzle & journal',
    bg: 'var(--block-lime)',
    offset: '48px',
    mob: '24px',
    icon: 'M12 3l2.6 5.3L20 9.1l-4 3.9.9 5.5L12 16l-4.9 2.5.9-5.5-4-3.9 5.4-.8z',
  },
  {
    key: 'grades',
    href: '#grades',
    label: 'GWA & Allowance',
    sub: 'Track your stats',
    bg: 'var(--block-pink)',
    offset: '22px',
    mob: '12px',
    icon: 'M5 20V10M12 20V4M19 20v-7',
  },
];

export function StudyPath({ mood }: { mood: Mood }) {
  return (
    <section className="path-wrap" aria-label="Daily study path">
      <div className="unit-banner">
        <div className="unit-copy">
          <span className="unit-tag">Unit 1 · Daily Study Route</span>
          <h2>One step at a time</h2>
          <p>Tap a stepping stone to jump straight in.</p>
        </div>
        <a className="unit-go" href="#recall">Start</a>
      </div>

      <div className="path-canvas">
        <div className="path-mascot">
          <Mascot size={82} mood={mood} interactive />
        </div>
        <div className="path-trail">
          {pathNodes.map((node, i) => (
            <div
              key={node.key}
              className="path-step"
              style={{ '--offset': node.offset, '--mob': node.mob, '--i': i } as CSSProperties}
            >
              {node.start && <span className="node-callout" aria-hidden="true">START</span>}
              <a
                href={node.href}
                className={`path-node${node.start ? ' active' : ''}`}
                style={{ '--node-bg': node.bg } as CSSProperties}
                aria-label={`${node.label} — ${node.sub}`}
              >
                <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={node.icon} />
                </svg>
              </a>
              <div className="node-meta">
                <b>{node.label}</b>
                {node.key === 'grades' ? (
                  <small><a href="#baon" className="node-sublink">Open Allowance →</a></small>
                ) : (
                  <small>{node.sub}</small>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function DailyQuestsCard({ stats }: { stats: StudyStats }) {
  const quests = [
    {
      label: 'Complete 2 tasks',
      cur: Math.min(stats.tasksDone, 2),
      max: 2,
      href: '#focus',
      bg: 'var(--block-coral)',
      reward: '+30 XP',
    },
    {
      label: 'Snap 1 goal puzzle piece',
      cur: Math.min(stats.goalsDone, 1),
      max: 1,
      href: '#companion',
      bg: 'var(--block-lime)',
      reward: '+25 XP',
    },
    {
      label: 'Write 1 companion note',
      cur: Math.min(stats.journalCount, 1),
      max: 1,
      href: '#companion',
      bg: 'var(--block-lilac)',
      reward: '+10 XP',
    },
  ];

  return (
    <Card className="quests-card">
      <div className="quests-head">
        <h2>Daily Quests</h2>
        <a href="#focus" className="quests-link">Go to Focus</a>
      </div>
      <div className="quest-list">
        {quests.map(q => {
          const done = q.cur >= q.max;
          const pct = Math.round((q.cur / q.max) * 100);
          return (
            <a key={q.label} href={q.href} className={`quest-row${done ? ' done' : ''}`}>
              <div className="quest-top">
                <b>{q.label}</b>
                <span className="quest-reward">{done ? '✓ Done' : q.reward}</span>
              </div>
              <div className="quest-bar-wrap">
                <div className="quest-bar">
                  <span style={{ width: `${pct}%`, background: q.bg }} />
                </div>
                <small>{q.cur}/{q.max}</small>
              </div>
            </a>
          );
        })}
      </div>
    </Card>
  );
}

export function StudyLeagueCard({ stats }: { stats: StudyStats }) {
  const unlocked = stats.xp >= 50;
  const tier = stats.xp >= 300 ? 'Gold Carabao' : stats.xp >= 150 ? 'Silver Carabao' : 'Bronze Carabao';
  const nextGoal = stats.xp >= 300 ? 300 : stats.xp >= 150 ? 300 : stats.xp >= 50 ? 150 : 50;
  const pct = Math.min(100, Math.round((stats.xp / nextGoal) * 100));

  return (
    <Card className={`league-card${unlocked ? ' unlocked' : ''}`}>
      <div className="league-row">
        <span className="league-shield" aria-hidden="true">{unlocked ? '🏆' : '🔒'}</span>
        <div className="league-copy">
          <h2>{unlocked ? `Study League · ${tier}` : 'Unlock Study League'}</h2>
          <p>
            {unlocked
              ? stats.xp >= 300
                ? `Top tier reached with ${stats.xp} XP! Keep shining.`
                : `${stats.xp}/${nextGoal} XP toward the next carabao tier.`
              : `Earn ${50 - stats.xp} more XP from tasks, goals, or notes to unlock Bronze Carabao!`}
          </p>
        </div>
      </div>
      <div className="quest-bar league-bar">
        <span style={{ width: `${pct}%`, background: unlocked ? 'var(--block-lime)' : 'var(--brand)' }} />
      </div>
    </Card>
  );
}
