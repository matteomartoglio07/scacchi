const PATHS = {
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  games: 'M4 4h16v16H4zM4 12h16M12 4v16M4 4h8v8H4zM12 12h8v8h-8z',
  tactics: 'M13 3 5 14h6l-1 7 9-12h-6z',
  book: 'M12 6c-2-1.6-5-2-8-1.6V19c3-.4 6 0 8 1.6 2-1.600 5-2 8-1.600V4.400C17 4 14 4.400 12 6zM12 6v14.600',
  profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20c.8-3.600 3.800-5.500 7.500-5.500s6.700 1.900 7.500 5.500z',
  camera: 'M4 7h4l1.500-2.500h5L16 7h4v12H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z',
  first: 'M7 5v14M18 5l-8 7 8 7z', prev: 'M16 5l-8 7 8 7z', next: 'M8 5l8 7-8 7z', last: 'M17 5v14M6 5l8 7-8 7z',
  back: 'M15 5l-7 7 7 7',
}
export type IconName = keyof typeof PATHS
export const Icon = ({ name }: { name: IconName }) => (
  <svg class={`icon icon-${name}`} viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>
)
