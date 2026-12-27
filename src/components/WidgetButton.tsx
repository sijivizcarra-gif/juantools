import { isAndroid, widgetLink } from '../lib/widget';

/** Android lang: ipinapadala ang data sa widget app at inaalok na ilagay ang widget. */
export default function WidgetButton({ pin = 'tasks' }: { pin?: 'tasks' | 'cal' }) {
  if (!isAndroid()) return null;
  return <button type="button" className="widget-btn" onClick={() => { location.href = widgetLink(pin); }}>＋ Add to widget</button>;
}
