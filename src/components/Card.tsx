import type { ReactNode } from 'react';

export default function Card({
  title,
  wide,
  className,
  children,
}: {
  title?: string;
  wide?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const cls = ['card', wide ? 'wide' : '', className ?? ''].filter(Boolean).join(' ');
  return <section className={cls}>{title && <h2>{title}</h2>}{children}</section>;
}
