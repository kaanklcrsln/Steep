/** Tüm renk, yazı ve ölçü değerleri burada. Başka yerde sabit renk yazma. */
export const colors = {
  // Arayüz
  night: '#1A1620',
  /** Odanın arkasındaki boşluk (sitenin arka planı). */
  void: '#000000',
  panel: '#251F2C',
  panelRaised: '#2F2737',
  panelBorder: '#3A3143',
  text: '#F4EADF',
  textDim: '#C4B8AA',
  textMuted: '#8C8090',
  accent: '#E8834A',
  accentDim: '#B9643A',
  danger: '#D9564A',
  ok: '#7FB47A',
  water: '#7FB6D9',
  // Oda içi (kil)
  wood: '#A8754F',
  woodDark: '#7A5238',
  woodLight: '#C99A6E',
  cream: '#EDE0CC',
  creamDark: '#D8C6AA',
  wallPaint: '#E3CDB0',
  plaster: '#CDB89C',
  clayRed: '#C8553D',
  clayOrange: '#E8834A',
  clayMustard: '#D9A441',
  clayOlive: '#8A9A5B',
  clayTeal: '#4F8A8B',
  clayNavy: '#3B4A6B',
  clayPlum: '#7B4B6A',
  clayInk: '#2B2530',
  clayWhite: '#F6EFE4',
  screenGlow: '#BFE3D0',
  lampGlow: '#FFC77A',
  invalid: '#E0574A',
  valid: '#9BD18B',
} as const;

export const fonts = {
  // Tüm uygulama tek aile: IBM Plex Serif
  heading: 'IBMPlexSerif_500Medium',
  headingBold: 'IBMPlexSerif_600SemiBold',
  headingRegular: 'IBMPlexSerif_400Regular',
  body: 'IBMPlexSerif_400Regular',
  bodySemi: 'IBMPlexSerif_500Medium',
  bodyBold: 'IBMPlexSerif_600SemiBold',
  italic: 'IBMPlexSerif_400Regular_Italic',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const;
/** Erişilebilirlik: en küçük dokunma hedefi (pt). */
export const MIN_TOUCH = 44;
