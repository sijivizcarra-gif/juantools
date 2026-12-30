import { lazy } from 'react';
import Home from './pages/Home';
import Focus from './pages/Focus';
import Grades from './pages/Grades';
import Baon from './pages/Baon';

const Recall = lazy(() => import('./pages/Recall'));
const PdfTools = lazy(() => import('./pages/PdfTools'));
const DeadlinePage = lazy(() => import('./pages/DeadlinePage'));
const MathSpace = lazy(() => import('./pages/MathSpace'));
const CompanionGoals = lazy(() => import('./pages/CompanionGoals'));
const Coffee = lazy(() => import('./pages/Coffee'));
const Install = lazy(() => import('./pages/Install'));

export const pages = [
  { key: 'home', label: 'Home', short: 'Home', icon: 'M3 11l9-7 9 7v9H3z', sub: 'Ready to study today?', Page: Home },
  { key: 'focus', label: 'Focus Timer & Tasks', short: 'Focus', icon: 'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z', sub: 'One study block at a time.', Page: Focus },
  { key: 'recall', label: 'Active Recall Studio', short: 'Recall', icon: 'M4 6h13v12H4zM20 8v12H8', sub: 'Flashcards at live quiz.', Page: Recall },
  { key: 'pdf', label: 'PDF Tools', short: 'PDF', icon: 'M6 3h8l4 4v14H6zM14 3v4h4', sub: 'Your files stay on your device.', Page: PdfTools },
  { key: 'grades', label: 'GWA Calculator', short: 'GWA', icon: 'M5 20V10M12 20V4M19 20v-7', sub: 'Check your GWA and target.', Page: Grades },
  { key: 'baon', label: 'Allowance & Expenses', short: 'Allowance', icon: 'M3 7h18v12H3zM16 13h2', sub: 'Where did your allowance go?', Page: Baon },
];

// Opened from Home and the sidebar; not in the bottom tabs, so they stay as they are.
export const mathPage = { key: 'math', label: 'Math Workspace', short: 'Math', icon: 'M5 12h14M12 5v14M4 4h16v16H4z', sub: 'Write and solve on paper.', Page: MathSpace };
export const companionPage = { key: 'companion', label: 'Companion & Goals', short: 'Goals', icon: 'M12 3l2.6 5.3L20 9.1l-4 3.9.9 5.5L12 16l-4.9 2.5.9-5.5-4-3.9 5.4-.8z', sub: 'Puzzle goals, journal notes, and your study pet.', Page: CompanionGoals };
// Opened from the cup button in the header.
export const coffeePage = { key: 'coffee', label: 'Buy Juan a coffee', short: 'Coffee', icon: 'M5 9h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 11h1a3 3 0 0 1 0 6h-1M9 3v3M13 3v3', sub: 'Optional support for JuanTools.', Page: Coffee };
// Binubuksan mula sa Home at More.
export const schedulePage = { key: 'schedule', label: 'Schedule', short: 'Schedule', icon: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4', sub: 'Your classes and exams.', Page: lazy(() => import('./pages/Schedule')) };
// Binubuksan mula sa Deadlines.
export const deadlinePage = { key: 'deadline', label: 'Deadline', short: 'Deadline', icon: 'M5 4h14v17H5z', sub: 'Title, date and time.', Page: DeadlinePage };
// Opened from Customize.
export const installPage = { key: 'install', label: 'Install app', short: 'Install', icon: 'M12 4v11m-5-5l5 5 5-5M5 20h14', sub: 'Keep JuanTools on your home screen.', Page: Install };
