import type { GameMode } from '@/types/game';

export type ClassicThemeId = 'classic' | 'noir' | 'royal' | 'slate';
export type GirlsThemeId = 'rose_velvet' | 'midnight_lavender' | 'warm_mocha' | 'pearl_white';
export type ThemeId = ClassicThemeId | GirlsThemeId;

export interface ThemeDefinition {
  id: ThemeId;
  mode: GameMode;
  isLight?: boolean;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  themeColor: string;
  swatches: [string, string, string, string];
}

export const MODE_STORAGE_KEY = 'pablo_mode_v1';
export const CLASSIC_THEME_STORAGE_KEY = 'pablo_theme_v1';
export const GIRLS_THEME_STORAGE_KEY = 'pablo_girls_theme_v1';

export const DEFAULT_CLASSIC_THEME_ID: ClassicThemeId = 'classic';
export const DEFAULT_GIRLS_THEME_ID: GirlsThemeId = 'rose_velvet';

export const CLASSIC_THEMES: ThemeDefinition[] = [
  {
    id: 'classic',
    mode: 'classic',
    nameAr: 'كلاسيك بابلو',
    nameEn: 'Pablo Classic',
    descriptionAr: 'فحمي وكحلي داكن مع لمسات قرمزية وذهبي هادئ',
    themeColor: '#0E1318',
    swatches: ['#0E1318', '#18212C', '#8B1E24', '#C9A24B'],
  },
  {
    id: 'noir',
    mode: 'classic',
    nameAr: 'ليلي / نوير',
    nameEn: 'Midnight Noir',
    descriptionAr: 'أسود نقي وفضي ناصع مع أحمر قرمزي حاد',
    themeColor: '#070709',
    swatches: ['#070709', '#14161D', '#DC2626', '#E2E8F0'],
  },
  {
    id: 'royal',
    mode: 'classic',
    nameAr: 'الذهبي الملكي',
    nameEn: 'Royal Gold',
    descriptionAr: 'إسبريسو داكن وعاجي دافئ مع ذهبي ملكي فخم',
    themeColor: '#14110D',
    swatches: ['#14110D', '#241D15', '#D4AF37', '#FAF3E3'],
  },
  {
    id: 'slate',
    mode: 'classic',
    nameAr: 'أزرق بارد',
    nameEn: 'Cartel Slate',
    descriptionAr: 'أزرق ليلي عميق وأبيض ثلجي مع لمسات سماوية',
    themeColor: '#0B1528',
    swatches: ['#0B1528', '#132340', '#0284C7', '#38BDF8'],
  },
];

export const GIRLS_THEMES: ThemeDefinition[] = [
  {
    id: 'rose_velvet',
    mode: 'girls',
    nameAr: 'مخملي ليلي',
    nameEn: 'Rose Velvet',
    descriptionAr: 'برقوقي داكن وموف مخملي مع روز غولد ووردي هادئ',
    themeColor: '#1A1019',
    swatches: ['#1A1019', '#261724', '#E879A9', '#D4A5A5'],
  },
  {
    id: 'midnight_lavender',
    mode: 'girls',
    nameAr: 'لافندر السهرة',
    nameEn: 'Midnight Lavender',
    descriptionAr: 'نيلي سهرة عميق مع لافندر ناعم ولمسات فضية',
    themeColor: '#141224',
    swatches: ['#141224', '#1E1B36', '#A78BFA', '#F3F0FF'],
  },
  {
    id: 'warm_mocha',
    mode: 'girls',
    nameAr: 'إسبريسو وذهب',
    nameEn: 'Warm Mocha',
    descriptionAr: 'إسبريسو دافئ وموكا غني مع ذهبي شامبانيا وبيج',
    themeColor: '#1C1411',
    swatches: ['#1C1411', '#2A1E19', '#D4AF6A', '#FAF3E8'],
  },
  {
    id: 'pearl_white',
    mode: 'girls',
    isLight: true,
    nameAr: 'أبيض لؤلؤي',
    nameEn: 'Pearl White',
    descriptionAr: 'وضع نهاري فاتح لؤلؤي ناصع مع روز غولد وبرغندي هادئ',
    themeColor: '#FAF8F5',
    swatches: ['#FAF8F5', '#FFFFFF', '#B76E79', '#8B3A52'],
  },
];

export const ALL_THEMES: ThemeDefinition[] = [...CLASSIC_THEMES, ...GIRLS_THEMES];

export function getThemesForMode(mode: GameMode): ThemeDefinition[] {
  return mode === 'girls' ? GIRLS_THEMES : CLASSIC_THEMES;
}

export function getDefaultThemeForMode(mode: GameMode): ThemeId {
  return mode === 'girls' ? DEFAULT_GIRLS_THEME_ID : DEFAULT_CLASSIC_THEME_ID;
}

export function isValidClassicTheme(value: string | null | undefined): value is ClassicThemeId {
  return value === 'classic' || value === 'noir' || value === 'royal' || value === 'slate';
}

export function isValidGirlsTheme(value: string | null | undefined): value is GirlsThemeId {
  return (
    value === 'rose_velvet' ||
    value === 'midnight_lavender' ||
    value === 'warm_mocha' ||
    value === 'pearl_white'
  );
}

export function isValidThemeId(value: string | null | undefined): value is ThemeId {
  return isValidClassicTheme(value) || isValidGirlsTheme(value);
}

export function getThemeDefinition(id: ThemeId): ThemeDefinition {
  return ALL_THEMES.find((t) => t.id === id) ?? CLASSIC_THEMES[0];
}
