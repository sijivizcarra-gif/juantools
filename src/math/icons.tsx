const paths = {
  pen: 'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3',
  hi: 'M9 15l-3 3v2h4l2-2M9 15l8-11 4 3-9 11zM4 22h16',
  eraser: 'M8 20L3 15 14 4l7 7-9 9zM8 20h13M9 9l7 7',
  lasso: 'M12 4c5 0 9 2.5 9 6s-4 6-9 6-9-2.500-9-6 4-6 9-6zM7 15c-2 1-2 3 0 4s2 2 1 3',
  text: 'M5 7V4h14v3M12 4v16M9 20h6',
  shape: 'M4 13h7v7H4zM17 13a3.500 3.500 0 110 7 3.500 3.500 0 010-7zM12 3l4 7H8z',
  hand: 'M8 13V5a1.500 1.500 0 013 0v6-7a1.500 1.500 0 013 0v7-5a1.500 1.500 0 013 0v9c0 4-2 7-6 7-3 0-4-1-6-4l-2-4c1-2 3-1 5 1',
  undo: 'M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3',
  redo: 'M15 14l5-5-5-5M20 9H9a5 5 0 000 10h3',
  back: 'M19 12H5M11 6l-6 6 6 6',
  pages: 'M8 3h12v14H8zM4 7v14h12',
  more: 'M12 5h.01M12 12h.01M12 19h.01',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  copy: 'M9 9h11v11H9zM15 5H4v11h1',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14',
  fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  calc: 'M5 3h14v18H5zM8 7h8M8 12h.01M12 12h.01M16 12h.01M8 17h.01M12 17h.01M16 17h.01',
  line: 'M5 19L19 5', rect: 'M4 6h16v12H4z', ellipse: 'M12 4a8 8 0 110 16 8 8 0 010-16z', triangle: 'M12 4l9 16H3z',
};
export type IconName = keyof typeof paths;
export default function Icon({ name }: { name: IconName }) {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={name === 'more' ? 3 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
