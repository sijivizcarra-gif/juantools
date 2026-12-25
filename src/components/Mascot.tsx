// Juan the carabao
export type Mood = 'happy' | 'excited' | 'thinking' | 'sleepy' | 'sad';

const eyes = (y: number) => [45, 75].map(x => (
  <g key={x}><ellipse cx={x} cy={y} rx="5" ry="6" fill="#2e201b" /><circle cx={x + 2} cy={y - 2.5} r="2" fill="#fff" /></g>
));
const line = { fill: 'none', stroke: '#2e201b', strokeWidth: 3, strokeLinecap: 'round' as const };

const faces = {
  happy: <>{eyes(60)}<path d="M50 90q10 9 20 0" {...line} /></>,
  excited: <><path d="M39 63q6-10 12 0M69 63q6-10 12 0" {...line} /><path d="M48 88h24q-2 14-12 14T48 88Z" fill="#7a2f35" /></>,
  thinking: <>{eyes(57)}<path d="M38 46l13-3M70 46h12M52 93q8-4 16 1" {...line} /><text x="100" y="34" fontSize="24" fontWeight="900" fill="#5b4bd6">?</text></>,
  sleepy: <><path d="M39 60q6 6 12 0M69 60q6 6 12 0" {...line} /><ellipse cx="60" cy="93" rx="4" ry="5" fill="#7a2f35" /><text x="96" y="34" fontSize="18" fontWeight="900" fill="#5b4bd6">Zz</text></>,
  sad: <>{eyes(62)}<path d="M38 50l12-5M82 50l-12-5M50 96q10-9 20 0" {...line} /><path d="M80 68q7 10 0 12t0-12Z" fill="#7cc4f5" /></>,
};

export default function Mascot({ size, mood = 'happy' }: { size: number; mood?: Mood }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={`Juan the carabao, ${mood}`}>
      <path d="M32 50C12 56 0 42 6 22q10 20 32 14ZM88 50c20 6 32-8 26-28q-10 20-32 14Z" fill="#6d5a50" />
      <path d="M28 58Q8 54 8 68q14 8 24 0ZM92 58q20-4 20 10-14 8-24 0Z" fill="#a9826b" />
      <rect x="26" y="34" width="68" height="78" rx="34" fill="#a9826b" />
      <ellipse cx="60" cy="90" rx="29" ry="21" fill="#f3cbb8" />
      <ellipse cx="50" cy="81" rx="3" ry="4" fill="#9a6255" /><ellipse cx="70" cy="81" rx="3" ry="4" fill="#9a6255" />
      <g fill="#ef9a9a" opacity=".6"><circle cx="34" cy="73" r="6" /><circle cx="86" cy="73" r="6" /></g>
      <path d="M60 8Q86 20 108 42Q60 30 12 42Q34 20 60 8Z" fill="#f0c56e" stroke="#9a6d28" strokeWidth="2.5" strokeLinejoin="round" />
      {faces[mood]}
    </svg>
  );
}
