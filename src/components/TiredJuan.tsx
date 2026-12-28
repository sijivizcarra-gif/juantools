// Juan, out of energy: slumped on his desk beside an empty mug.
const line = { fill: 'none', stroke: '#2e201b', strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export default function TiredJuan() {
  return (
    <svg className="tired-juan" viewBox="0 0 260 180" width="100%" role="img" aria-label="Juan the carabao, very tired, beside an empty coffee mug">
      <ellipse cx="130" cy="160" rx="118" ry="14" fill="currentColor" opacity=".07" />
      {/* low battery */}
      <g>
        <rect x="14" y="24" width="38" height="20" rx="5" fill="none" stroke="currentColor" strokeWidth="2.5" opacity=".55" />
        <rect x="54" y="30" width="4" height="8" rx="2" fill="currentColor" opacity=".55" />
        <rect className="tj-low" x="18" y="28" width="7" height="12" rx="2" fill="#e5484d" />
      </g>
      {/* slumped body */}
      <path d="M52 158q4-62 68-62t68 62Z" fill="#96735e" />
      <g className="tj-head">
        <g transform="translate(58 30) rotate(-7 60 70)">
          <path d="M32 54C10 66 0 56 2 36q12 18 33 8ZM88 54c22 12 32 2 30-18q-12 18-33 8Z" fill="#6d5a50" />
          <path d="M30 60Q8 68 6 90q18 2 30-16ZM90 60q22 8 24 30-18 2-30-16Z" fill="#a9826b" />
          <rect x="26" y="34" width="68" height="84" rx="34" fill="#a9826b" />
          <ellipse cx="60" cy="94" rx="30" ry="22" fill="#f3cbb8" />
          <ellipse cx="50" cy="86" rx="3" ry="3.5" fill="#9a6255" /><ellipse cx="70" cy="86" rx="3" ry="3.5" fill="#9a6255" />
          {/* heavy eyelids and eye bags */}
          <path d="M39 65a6 6 0 0 0 12 0ZM69 65a6 6 0 0 0 12 0Z" fill="#2e201b" />
          <circle cx="47" cy="67.500" r="1.600" fill="#fff" /><circle cx="77" cy="67.500" r="1.600" fill="#fff" />
          <path d="M37 64h16M67 64h16M36 57l14-6M84 57l-14-6" {...line} />
          <path d="M40 75q5 3 10 0M70 75q5 3 10 0" {...line} stroke="#7d5c4b" strokeWidth={2} />
          <path d="M49 104q5-6 11-2t11-2" {...line} />
          <path className="tj-tear" d="M86 70q8 11 0 14t0-14Z" fill="#7cc4f5" />
          {/* hat slipping off */}
          <g transform="rotate(13 60 30) translate(6 1)">
            <path d="M60 8Q86 20 108 42Q60 30 12 42Q34 20 60 8Z" fill="#f0c56e" stroke="#9a6d28" strokeWidth="2.5" strokeLinejoin="round" />
          </g>
        </g>
      </g>
      {/* desk and hooves */}
      <rect x="20" y="144" width="220" height="14" rx="7" fill="#c99b6b" />
      <path d="M66 146q0-18 20-18t20 18ZM140 146q0-18 20-18t20 18Z" fill="#a9826b" />
      <path d="M86 137v9M160 137v9" {...line} stroke="#6d5a50" strokeWidth={2.500} />
      {/* empty mug */}
      <g transform="translate(196 108)">
        <path d="M2 6h30v24a12 12 0 0 1-12 12h-6A12 12 0 0 1 2 30Z" fill="#fff" stroke="#6353e5" strokeWidth="3" />
        <path d="M32 13h4a8 8 0 0 1 0 16h-5" fill="none" stroke="#6353e5" strokeWidth="3" />
        <ellipse cx="17" cy="7" rx="15" ry="4" fill="#e9e6f7" stroke="#6353e5" strokeWidth="2" />
        <path d="M10 24q7-6 14 0" {...line} stroke="#6353e5" strokeWidth={2} />
      </g>
    </svg>
  );
}
