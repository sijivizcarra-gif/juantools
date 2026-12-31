/** Iisang arrow para sa lahat ng back, previous at next. */
export default function Chevron({ right }: { right?: boolean }) {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={right ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'} /></svg>;
}
