import { addWidget, isAndroid } from '../lib/widget';

/** Android lang: ipinapadala ang data sa widget app at inaalok na ilagay ang widget. */
export default function WidgetButton({ pin = 'tasks' }: { pin?: 'tasks' | 'cal' }) {
  if (!isAndroid()) return null;
  return <button type="button" className="widget-btn" onClick={() => { addWidget(pin); }}>＋ Add to widget</button>;
}
