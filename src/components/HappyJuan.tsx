// Juan, full of energy: hopping with a phone in his hoof.
const line = { fill: 'none', stroke: '#2e201b', strokeWidth: 3.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export default function HappyJuan() {
  return (
    <svg className="happy-juan" viewBox="0 0 260 210" width="100%" role="img" aria-label="Juan the carabao, happily jumping while holding a phone">
      <ellipse className="hj-shadow" cx="130" cy="196" rx="62" ry="9" fill="currentColor" opacity=".1" />
      <g className="hj-bits" strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M34 50l10 8M28 108h13M222 36l-9 11M236 96l-13 3" stroke="#f0c56e" />
        <path d="M58 22l3 12M196 162l12 7" stroke="#6353e5" />
        <path d="M44 156l11-6M214 66l12-5" stroke="#e5798a" />
      </g>
      <g className="hj-body">
        {/* feet and body */}
        <path d="M104 168v16M152 168v16" stroke="#6d5a50" strokeWidth="18" strokeLinecap="round" />
        <rect x="88" y="112" width="80" height="66" rx="34" fill="#96735e" />
        {/* raised arm */}
        <path d="M96 132Q66 122 58 92" stroke="#a9826b" strokeWidth="17" strokeLinecap="round" fill="none" />
        <circle cx="57" cy="89" r="11" fill="#6d5a50" />
        {/* head */}
        <path d="M100 50C76 62 66 50 70 28q12 20 34 10ZM156 50c24 12 34 0 30-22q-12 20-34 10Z" fill="#6d5a50" />
        <path d="M98 66Q74 54 68 74q14 14 32 6ZM158 66q24-12 30 8-14 14-32 6Z" fill="#a9826b" />
        <rect x="92" y="36" width="72" height="90" rx="36" fill="#a9826b" />
        <ellipse cx="128" cy="100" rx="33" ry="23" fill="#f3cbb8" />
        <ellipse cx="117" cy="90" rx="3" ry="3.5" fill="#9a6255" /><ellipse cx="139" cy="90" rx="3" ry="3.5" fill="#9a6255" />
        <path d="M106 71q7-10 14 0M136 71q7-10 14 0" {...line} />
        <path d="M113 100q15 3 30 0q-3 17-15 17t-15-17Z" fill="#7d2f33" />
        <ellipse cx="103" cy="82" rx="7" ry="4.500" fill="#e5798a" opacity=".55" /><ellipse cx="153" cy="82" rx="7" ry="4.500" fill="#e5798a" opacity=".55" />
        <path d="M128 10q30 12 56 36q-56-14-112 0q26-24 56-36Z" fill="#f0c56e" stroke="#9a6d28" strokeWidth="2.500" strokeLinejoin="round" />
        {/* arm with the phone: the hoof holds it from behind, under the screen */}
        <path d="M160 134q14 18 36 10" stroke="#a9826b" strokeWidth="17" strokeLinecap="round" fill="none" />
        <circle cx="195" cy="142" r="13" fill="#6d5a50" />
        <g transform="rotate(10 204 112)">
          <rect x="185" y="80" width="38" height="64" rx="8" fill="#2e2a44" />
          <rect x="189" y="86" width="30" height="50" rx="4" fill="#ece9ff" />
          <path d="M204 98v18m-8-8l8 8 8-8M195 126h18" {...line} stroke="#6353e5" />
        </g>
      </g>
    </svg>
  );
}
