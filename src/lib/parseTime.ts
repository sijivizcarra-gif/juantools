/** "7", "730", "7:30" o "1330" -> "HH:MM"; '' kapag mali. Kapag walang pinili, 7-11 ay AM at 12-6 ay PM. */
export function parseTime(text: string, pm?: boolean): string {
  const d = text.replace(/[:. ]/g, '');
  if (!/^\d{1,4}$/.test(d)) return '';
  let h = Number(d.length > 2 ? d.slice(0, -2) : d);
  const m = d.length > 2 ? Number(d.slice(-2)) : 0;
  if (h > 23 || m > 59 || h === 0) return '';
  if (h <= 12) h = (h % 12) + ((pm ?? (h === 12 || h < 7)) ? 12 : 0);
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}
