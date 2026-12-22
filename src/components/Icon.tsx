type IconName =
  | 'play'
  | 'pause'
  | 'reset'
  | 'plus'
  | 'minus'
  | 'center'
  | 'rotation'
  | 'reflection'
  | 'scale'
  | 'shear'
  | 'singular'
  | 'share'
  | 'book'
  | 'close'
  | 'grid';
const paths: Record<IconName, React.ReactNode> = {
  play: <path d="m9 5 11 7-11 7z" />,
  pause: (
    <>
      <path d="M8 5v14M16 5v14" />
    </>
  ),
  reset: (
    <>
      <path d="M4 10a8 8 0 1 1 1.5 7M4 4v6h6" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  center: (
    <>
      <path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  rotation: (
    <>
      <path d="M5 9a7 7 0 1 1 0 7M5 3v6h6" />
    </>
  ),
  reflection: (
    <>
      <path d="M12 3v18M3 17l5-10v10zm18 0L16 7v10z" />
    </>
  ),
  scale: (
    <>
      <path d="M3 14h7v7H3zM3 10V3h18v18h-7" />
      <path d="m14 10 6-6m-6 0h6v6" />
    </>
  ),
  shear: (
    <>
      <path d="M8 4h13l-5 16H3z" />
      <path d="M8 4v16" strokeDasharray="2 3" />
    </>
  ),
  singular: (
    <>
      <path d="m4 20 16-16M5 5l5 5m9 9-5-5M5 5h4M5 5v4m14 10v-4m0 4h-4" />
    </>
  ),
  share: <path d="M12 15V3m-4 4 4-4 4 4M6 10H4v11h16V10h-2" />,
  book: (
    <>
      <path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1zm0 0v15" />
    </>
  ),
  close: <path d="m6 6 12 12M6 18 18 6" />,
  grid: (
    <>
      <path d="m7 3 14 4-4 14L3 17zM5 10l14 4M14 5l-4 14" />
    </>
  ),
};
export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
export type { IconName };
