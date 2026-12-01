import { createContext, useContext } from 'react';

const standardColors = {
  primary: '#593997',
  primaryHover: '#4D3186',
  primaryPressed: '#40266F',
  primarySubtle: '#EEE8FA',
  background: '#F7F5FA',
  surface: '#FFFFFF',
  surfaceSecondary: '#F3EFF9',
  border: '#DDD5E8',
  controlBorder: '#81748F',
  text: '#241C36',
  secondary: '#51465F',
  muted: '#655871',
  onPrimary: '#FFFFFF',
  focus: '#46277D',
  success: '#225D45',
  successSubtle: '#EAF6EE',
  warning: '#664607',
  warningSubtle: '#FFF3D9',
  error: '#9A303D',
  errorSubtle: '#FCEEF0',
  information: '#345379',
  informationSubtle: '#ECF3FC',
  disabled: '#EAE5EF',
  overlay: '#241C367A',
  mapPath: '#C9B7EF',
  mapDeep: '#342451',
  mapGrid: '#4D3A68',
  mapLabel: '#FFFFFF',
  mapCampus: '#28505C',
  mapWalk: '#80E5F4',
};

const highContrastColors: typeof standardColors = {
  primary: '#FFDD55',
  primaryHover: '#FFE987',
  primaryPressed: '#FFC928',
  primarySubtle: '#302807',
  background: '#000000',
  surface: '#151515',
  surfaceSecondary: '#222222',
  border: '#AAAAAA',
  controlBorder: '#FFFFFF',
  text: '#FFFFFF',
  secondary: '#FFFFFF',
  muted: '#DDDDDD',
  onPrimary: '#000000',
  focus: '#7CECFD',
  success: '#A8FFCC',
  successSubtle: '#12281C',
  warning: '#FFDD55',
  warningSubtle: '#302807',
  error: '#FFBBC4',
  errorSubtle: '#341720',
  information: '#BCE7FF',
  informationSubtle: '#112536',
  disabled: '#333333',
  overlay: '#000000CC',
  mapPath: '#FFDD55',
  mapDeep: '#151515',
  mapGrid: '#666666',
  mapLabel: '#FFFFFF',
  mapCampus: '#18352F',
  mapWalk: '#7CECFD',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, section: 32, spread: 40, wide: 48 };
export const radius = { small: 8, control: 12, card: 16, panel: 24, pill: 999 };
const baseType = {
  hero: { fontSize: 34, lineHeight: 40, fontWeight: '700', letterSpacing: -1.1 },
  page: { fontSize: 28, lineHeight: 35, fontWeight: '700', letterSpacing: -0.65 },
  section: { fontSize: 20, lineHeight: 27, fontWeight: '700' },
  component: { fontSize: 17, lineHeight: 24, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24 },
  secondary: { fontSize: 14, lineHeight: 21 },
  auxiliary: { fontSize: 13, lineHeight: 19 },
  label: { fontSize: 15, lineHeight: 22, fontWeight: '700' },
} as const;
export const minTarget = 48;

function scaleText<T extends { fontSize: number; lineHeight: number }>(token: T, scale: number) {
  return { ...token, fontSize: token.fontSize * scale, lineHeight: token.lineHeight * scale };
}

export function createTheme(fontSize: number, highContrast: boolean) {
  const scale = fontSize / 100;
  return {
    scale,
    highContrast,
    colors: highContrast ? highContrastColors : standardColors,
    type: {
      hero: scaleText(baseType.hero, scale),
      page: scaleText(baseType.page, scale),
      section: scaleText(baseType.section, scale),
      component: scaleText(baseType.component, scale),
      body: scaleText(baseType.body, scale),
      secondary: scaleText(baseType.secondary, scale),
      auxiliary: scaleText(baseType.auxiliary, scale),
      label: scaleText(baseType.label, scale),
    },
  };
}

type Theme = ReturnType<typeof createTheme>;
export const ThemeContext = createContext(createTheme(100, false));

export function useTheme() {
  return useContext(ThemeContext);
}

export function createThemedStyles<Styles>(createStyles: (theme: Theme) => Styles) {
  const cache = new WeakMap<Theme, Styles>();
  return function useThemedStyles() {
    const theme = useTheme();
    const cached = cache.get(theme);
    if (cached !== undefined) return cached;
    const styles = createStyles(theme);
    cache.set(theme, styles);
    return styles;
  };
}
