// Wellspring's look, in one place: one light theme. Every color, gradient, font, size, radius and
// timing the app draws with comes from here. The widget (targets/widget) is native and keeps a copy
// of the few colors it uses in its asset catalog.

export type Palette = {
  /** The page. Two soft glows sit over it: see `glows`. */
  background: string;
  textPrimary: string;
  /** Quieter text. Text is never drawn at lower opacity: it uses this instead. */
  textSecondary: string;
  iconInactive: string;
  /** Icons, links, labels, the leaf, and primary buttons. */
  accent: string;
  onAccent: string;
  /** The only color for done: a completed day, the done part of a pie or bar. */
  complete: string;
  /** The same green, lighter: a week still in progress in the weekly report. */
  completeSoft: string;
  onComplete: string;
  /** What isn't done yet, and empty: always solid. */
  track: string;
  /** "Not done yet" outlines and dashed empty states. */
  statusGray: string;
  /** Cards: translucent white over a blur. */
  card: string;
  border: string;
  /** Fields and secondary buttons. */
  surface: string;
  /** Bottom sheets and pop-outs where Liquid Glass isn't available, over `overlay`. */
  sheet: string;
  /** Mixed into the glass of sheets and pop-outs, so text on them stays readable. */
  sheetTint: string;
  overlay: string;
  /** Behind small controls laid over a photo. */
  scrim: string;
  danger: string;
  /** The camera's viewfinder, its controls, and the frosted chips over the picture. */
  camera: string;
  onCamera: string;
  cameraControl: string;
};

export const palette: Palette = {
  background: '#F3F8F5',
  textPrimary: '#0B2620',
  textSecondary: '#3F5F57',
  iconInactive: '#6B8780',
  accent: '#2F8A63',
  onAccent: '#FFFFFF',
  complete: '#4E9C78',
  completeSoft: '#A6CEBB',
  onComplete: '#FFFFFF',
  track: '#E1E9E5',
  statusGray: '#D3DDD8',
  card: 'rgba(255,255,255,0.72)',
  border: 'rgba(11,38,32,0.08)',
  surface: '#FFFFFF',
  sheet: 'rgba(255,255,255,0.94)',
  sheetTint: 'rgba(255,255,255,0.3)',
  overlay: 'rgba(18,48,42,0.18)',
  scrim: 'rgba(11,38,32,0.55)',
  danger: '#B4412F',
  camera: '#0B1411',
  onCamera: '#FFFFFF',
  cameraControl: 'rgba(255,255,255,0.18)',
};

/** Gradients, as color stops from start to end. */
export const gradients = {
  /** Outlines only, never a fill, with a slow shimmer. */
  gold: ['#B8913E', '#F5DE9A', '#E8C873'],
  /** Only on the camera button. */
  camera: ['#3DDC84', '#18B3A6', '#2563C9'],
  /** The growth tree's trunk, from its base up, and its leaves, from light to deep. */
  trunk: ['#1D4A3C', '#4E9C78'],
  leaves: ['#8FF0D6', '#3DDC84', '#1F8A5B'],
  /** The stream under the tree. */
  stream: ['#8FF0D6', '#18B3A6', '#2563C9'],
  /** The light band that sweeps across a gold outline. */
  shimmer: ['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)'],
} as const;

/** Small colors in the growth tree's art. */
export const treeColors = {
  blossom: '#FFFFFF',
  blossomPink: '#F8DCE4',
  fruit: '#E89B5A',
  ground: '#D3EFE3',
} as const;

/** The page's two glows, as CSS gradients drawn over `background`. */
export const glows = {
  page: [
    'radial-gradient(120% 55% at 50% 0%, #D3EFE3 0%, rgba(211,239,227,0) 100%)',
    'radial-gradient(70% 45% at 100% 100%, rgba(130,175,235,0.20) 0%, rgba(130,175,235,0) 100%)',
  ].join(', '),
  /** Behind the growth tree. */
  tree: 'radial-gradient(50% 50% at 50% 55%, rgba(61,220,132,0.22) 0%, rgba(61,220,132,0) 100%)',
} as const;

/** CSS for a linear gradient through `stops`, at `angle` degrees (90 runs left to right). */
export function linearGradient(stops: readonly string[], angle = 135): string {
  return `linear-gradient(${angle}deg, ${stops.join(', ')})`;
}

/** The profile colors you can choose from in Edit profile, for your initials when there's no photo. */
export const profileColors = ['#2F8A63', '#18B3A6', '#2563C9', '#E89B5A', '#C46A87'] as const;

/** Google Fonts, loaded at start: Newsreader for headings and numbers, Figtree for everything else. */
export const fonts = {
  wordmark: 'Newsreader_500Medium_Italic',
  serif: 'Newsreader_600SemiBold',
  sans: 'Figtree_400Regular',
  sansStrong: 'Figtree_600SemiBold',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const margin = 20;

export const radius = {
  /** Cards, sheets and pop-outs. */
  card: 20,
  /** Rows, fields and buttons. */
  control: 14,
  /** Progress bars. */
  bar: 3,
  /** Fully round: avatars, icon buttons, circles and chips. */
  round: 999,
} as const;

export const sizes = {
  /** The smallest thing you can tap. */
  touch: 44,
  iconButton: 44,
  icon: 22,
  cameraButton: 60,
  button: 50,
  bar: 6,
  /** Gold and gray outlines, and the gap inside them on avatars. */
  ring: 2,
  ringGap: 2,
  tabBar: 64,
} as const;

/** Durations in ms. Everything eases out; nothing bounces. */
export const motion = {
  fade: 300,
  sheet: 350,
  tree: 500,
  /** One pass of the gold shimmer, then a rest before the next. */
  shimmer: 2400,
  shimmerRest: 1800,
} as const;

/** Future days in calendars and weeks. */
export const futureOpacity = 0.4;

const tracking = (px: number, em: number) => px * em;

export const typography = {
  wordmark: { fontFamily: fonts.wordmark, fontSize: 27, lineHeight: 32 },
  /** Page titles. */
  title: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 34, letterSpacing: tracking(28, -0.01) },
  heading: { fontFamily: fonts.serif, fontSize: 20, lineHeight: 26, letterSpacing: tracking(20, -0.01) },
  /** Big numbers in stats. */
  number: { fontFamily: fonts.serif, fontSize: 32, lineHeight: 38, fontVariant: ['tabular-nums'] },
  body: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22.5 },
  /** Names and buttons. */
  bodyStrong: { fontFamily: fonts.sansStrong, fontSize: 15, lineHeight: 22.5 },
  caption: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18 },
  captionStrong: { fontFamily: fonts.sansStrong, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.sansStrong, fontSize: 12, lineHeight: 16, letterSpacing: tracking(12, 0.12), textTransform: 'uppercase' },
  code: { fontFamily: fonts.sansStrong, fontSize: 26, lineHeight: 32, letterSpacing: 4, fontVariant: ['tabular-nums'] },
} as const;

export type TypeVariant = keyof typeof typography;
