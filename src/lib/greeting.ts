/** Greeting ayon sa oras ng device. Tagalog kapag Philippine time zone, English sa iba (walang location permission). */
export function greeting(name: string, now = new Date()): string {
  const h = now.getHours();
  const ph = Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Manila';
  const night = h < 5 || h >= 18;
  const text = ph
    ? night ? 'Magandang gabi' : h < 12 ? 'Magandang umaga' : h < 13 ? 'Magandang tanghali' : 'Magandang hapon'
    : night ? 'Good evening' : h < 12 ? 'Good morning' : 'Good afternoon';
  return `${text}, ${name.trim().split(/\s+/)[0] || 'Juan'}!`;
}
