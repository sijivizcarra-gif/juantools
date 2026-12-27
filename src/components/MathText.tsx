import katex from 'katex';
import 'katex/dist/katex.min.css';

// $$…$$, \[…\], \(…\), o $…$ (walang space sa loob ng gilid, para hindi mapagkamalang pera).
const MATH = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)(?:\\.|[^$\\\n])+?(?<!\s)\$(?!\d))/g;

// Para sa math na walang $...$ (hal. b^2 = a^2 - c^2): gawing superscript ang ^.
const POWER = /(?<=[A-Za-z0-9)\]])\^(\{[^{}]*\}|\([^()]*\)|-?(?:\d+|[A-Za-z]))/g;
const powers = (text: string) => text.split(POWER).map((x, i) => (i % 2 ? <sup key={i}>{x.replace(/^[{(]|[})]$/g, '')}</sup> : x));

/** Ipinapakita ang teksto, at nire-render ang math na nasa loob nito. */
export default function MathText({ text = '' }: { text?: string }) {
  return <>{text.split(MATH).map((part, i) => {
    if (i % 2 === 0) return <span key={i}>{powers(part)}</span>;
    const block = part.startsWith('$$') || part.startsWith('\\[');
    const tex = part.startsWith('$') && !part.startsWith('$$') ? part.slice(1, -1) : part.slice(2, -2);
    // trust: false (default): hindi puwedeng maglagay ng link o HTML ang AI.
    return <span key={i} className="math" dangerouslySetInnerHTML={{ __html: katex.renderToString(tex, { displayMode: block, throwOnError: false, strict: 'ignore' }) }} />;
  })}</>;
}
