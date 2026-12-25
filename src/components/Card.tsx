import type { ReactNode } from 'react';

export default function Card({ title, wide, children }: { title?: string; wide?: boolean; children: ReactNode }) {
  return <section className={wide ? 'card wide' : 'card'}>{title && <h2>{title}</h2>}{children}</section>;
}
