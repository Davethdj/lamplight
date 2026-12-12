// Lamplight's look: warm paper, ink, and a lamp-amber accent; a deep night palette in dark mode.

export type Palette = {
  paper: string;
  card: string;
  cardAlt: string;
  ink: string;
  inkSoft: string;
  inkFaint: string;
  lamp: string;
  lampText: string;
  onLamp: string;
  night: string;
  onNight: string;
  done: string;
  danger: string;
  divider: string;
  /** A soft cool gray for quiet outlines, such as the empty group card's dashes. */
  mist: string;
  /** A calm teal accent, used where gold would be too loud. */
  peacock: string;
  /** A completed day, or the part of a day's pie that read, everywhere in the app. */
  complete: string;
  /** Text and check marks on `complete`. */
  onComplete: string;
};

export const light: Palette = {
  paper: '#FAF6EF',
  card: '#FFFFFF',
  cardAlt: '#F2ECE1',
  ink: '#1E2130',
  inkSoft: '#5E5A55',
  inkFaint: '#9A948C',
  lamp: '#F0A93B',
  lampText: '#9A5B00',
  onLamp: '#1E2130',
  night: '#1E2442',
  onNight: '#FFF6E6',
  done: '#3E8B67',
  danger: '#C2412D',
  divider: 'rgba(30,33,48,0.10)',
  mist: '#7D8A96',
  peacock: '#1C7C7D',
  complete: '#1F5A45',
  onComplete: '#FFFFFF',
};

export const dark: Palette = {
  paper: '#11131F',
  card: '#1B1E2E',
  cardAlt: '#232740',
  ink: '#F4EFE6',
  inkSoft: '#B9B2A7',
  inkFaint: '#7D786F',
  lamp: '#F5B550',
  lampText: '#F5B550',
  onLamp: '#11131F',
  night: '#1E2442',
  onNight: '#FFF6E6',
  done: '#5FBF8E',
  danger: '#F07A63',
  divider: 'rgba(244,239,230,0.12)',
  mist: '#C3CCD5',
  peacock: '#4DB6B3',
  complete: '#1F5A45',
  onComplete: '#FFFFFF',
};

/**
 * On the dark green glass sheets: light text, quiet fills, and the sheet's own green where a
 * ring sits between a face or bar and its outline.
 */
export const onGlass: Palette = {
  ...dark,
  paper: '#183D2D',
  card: '#183D2D',
  cardAlt: 'rgba(255,255,255,0.16)',
  ink: '#FFFFFF',
  inkSoft: 'rgba(255,255,255,0.72)',
  inkFaint: '#9A948C',
  lamp: '#F0A93B',
  done: '#6FCF9B',
  divider: 'rgba(255,255,255,0.14)',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 14, lg: 22, pill: 999 } as const;
export const margin = 20;

export const type = {
  title: { fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  heading: { fontSize: 20, fontWeight: '700' },
  body: { fontSize: 16, fontWeight: '400', lineHeight: 22 },
  bodyStrong: { fontSize: 16, fontWeight: '600', lineHeight: 22 },
  caption: { fontSize: 13, fontWeight: '500', lineHeight: 18 },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
  code: { fontSize: 28, fontWeight: '800', letterSpacing: 4, fontVariant: ['tabular-nums'] },
} as const;

export type TypeVariant = keyof typeof type;
