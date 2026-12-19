export type ThemeId = 'classic' | 'noir' | 'royal' | 'slate';

export interface ThemeDefinition {
  id: ThemeId;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  themeColor: string;
  swatches: [string, string, string, string];
}

export const THEME_STORAGE_KEY = 'pablo_theme_v1';
export const DEFAULT_THEME_ID: ThemeId = 'classic';

export const THEMES: ThemeDefinition[] = [
  {
    id: 'classic',
    nameAr: 'كلاسيك بابلو',
    nameEn: 'Pablo Classic',
    descriptionAr: 'فحمي وكحلي داكن مع لمسات قرمزية وذهبي هادئ',
    themeColor: '#0E1318',
    swatches: ['#0E1318', '#18212C', '#8B1E24', '#C9A24B'],
  },
  {
    id: 'noir',
    nameAr: 'ليلي / نوير',
    nameEn: 'Midnight Noir',
    descriptionAr: 'أسود نقي وفضي ناصع مع أحمر قرمزي حاد',
    themeColor: '#070709',
    swatches: ['#070709', '#14161D', '#DC2626', '#E2E8F0'],
  },
  {
    id: 'royal',
    nameAr: 'الذهبي الملكي',
    nameEn: 'Royal Gold',
    descriptionAr: 'إسبريسو داكن وعاجي دافئ مع ذهبي ملكي فخم',
    themeColor: '#14110D',
    swatches: ['#14110D', '#241D15', '#D4AF37', '#FAF3E3'],
  },
  {
    id: 'slate',
    nameAr: 'أزرق بارد',
    nameEn: 'Cartel Slate',
    descriptionAr: 'أزرق ليلي عميق وأبيض ثلجي مع لمسات سماوية',
    themeColor: '#0B1528',
    swatches: ['#0B1528', '#132340', '#0284C7', '#38BDF8'],
  },
];

export function isValidThemeId(value: string | null | undefined): value is ThemeId {
  return value === 'classic' || value === 'noir' || value === 'royal' || value === 'slate';
}

export function getThemeDefinition(id: ThemeId): ThemeDefinition {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
