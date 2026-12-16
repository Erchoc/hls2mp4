export const colors = {
  bg: '#FFF6EE',
  card: '#FFFFFF',
  ink: '#2D2440',
  inkSoft: '#8B819C',
  line: '#F1E6DB',
  pink: '#FF8DB0',
  pinkSoft: '#FFE3EC',
  peach: '#FFB27A',
  peachSoft: '#FFEBDA',
  mint: '#6FD9B5',
  mintSoft: '#DDF8EE',
  lilac: '#A995FF',
  lilacSoft: '#ECE7FF',
  sky: '#7CC4FF',
  skySoft: '#DFF1FF',
  danger: '#FF6B7A',
  dangerSoft: '#FFE4E7',
};

export const covers: [string, string][] = [
  ['#FFB3C8', '#FF8DB0'],
  ['#FFD0A8', '#FFB27A'],
  ['#A8EBD2', '#6FD9B5'],
  ['#C9BDFF', '#A995FF'],
  ['#B4DDFF', '#7CC4FF'],
];

export function coverFor(seed: string): [string, string] {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return covers[h % covers.length];
}

export const radius = { sm: 14, md: 22, lg: 30, xl: 40, pill: 999 };

export const font = {
  regular: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  heavy: 'Nunito_900Black',
};

export const shadow = {
  shadowColor: '#C88B6A',
  shadowOpacity: 0.18,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 8 },
  elevation: 6,
} as const;
