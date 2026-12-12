// Small inline icon set. Icons are decorative; meaning is always carried by adjacent text.
const PATHS: Record<string, string> = {
  check: 'M4 12.5l5 5L20 6.5',
  x: 'M6 6l12 12M18 6L6 18',
  alert: 'M12 3l10 18H2L12 3zm0 7v5m0 3v.5',
  clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zm0 4v5l3 3',
  lock: 'M6 11h12v10H6zM8.5 11V7.5a3.5 3.5 0 017 0V11',
  skip: 'M5 12h14',
  info: 'M12 3a9 9 0 100 18 9 9 0 000-18zm0 8v6m0-9.5V8',
  circle: 'M12 4a8 8 0 100 16 8 8 0 000-16z',
  play: 'M8 5l11 7-11 7z',
  pause: 'M8 5v14M16 5v14',
  reset: 'M4 12a8 8 0 108-8H7m0 0l3-3M7 4l3 3',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  inbox: 'M3 13l3-8h12l3 8v6H3zm0 0h5l1 3h6l1-3h5',
  log: 'M6 3h9l4 4v14H6zM9 9h6M9 13h6M9 17h4',
  book: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zm0 0v16',
  person: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-7 9a7 7 0 0114 0',
  arrowLeft: 'M19 12H5m6-6l-6 6 6 6',
  arrowRight: 'M5 12h14m-6-6l6 6-6 6',
  chevronDown: 'M6 9l6 6 6-6',
  chevronUp: 'M6 15l6-6 6 6',
  sort: 'M8 9l4-4 4 4M8 15l4 4 4-4',
  download: 'M12 4v11m-5-5l5 5 5-5M5 20h14',
  compass: 'M12 3a9 9 0 100 18 9 9 0 000-18zm3.5 5.5l-2 5-5 2 2-5z',
  send: 'M4 12l16-8-6 16-2-6z',
  comment: 'M4 5h16v11H9l-5 4z',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  menu: 'M4 6h16M4 12h16M4 18h16',
  chevronLeft: 'M15 6l-6 6 6 6',
  chevronRight: 'M9 6l6 6-6 6',
  chat: 'M5 5h14v10h-7l-4 4v-4H5zM9 9h6M9 12h4',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zm9 16l-4.5-4.5',
  key: 'M14 4a6 6 0 11-5.2 9H8v2H6v2H4v-3.5l5.6-5.6A6 6 0 0114 4zm2 4h.01',
};

export type IconName = keyof typeof PATHS;

export function iconPath(name: IconName): string {
  return PATHS[name];
}

export function Icon({ name, className = 'icon' }: { name: IconName; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}
