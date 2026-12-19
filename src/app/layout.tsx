import type { Metadata, Viewport } from 'next';
import '@fontsource/cairo/400.css';
import '@fontsource/cairo/600.css';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/800.css';
import '@fontsource/tajawal/400.css';
import '@fontsource/tajawal/500.css';
import '@fontsource/tajawal/700.css';
import { ThemeProvider } from '@/components/ThemeProvider';
import './globals.css';

export const metadata: Metadata = {
  title: 'بابلو | PABLO — لعبة الاستنتاج الاجتماعي المباشرة',
  description:
    'لعبة استنتاج اجتماعي عربية مباشرة بالصوت والفيديو — عصابة بابلو ضد أهل المدينة مع مزامنة سحابية فورية.',
  manifest: '/manifest.json',
  applicationName: 'بابلو | PABLO',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'بابلو',
  },
  icons: {
    icon: [
      { url: '/icons/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#0E1318',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

const THEME_INIT_SCRIPT = `(function(){try{var m=localStorage.getItem('pablo_mode_v1');var t=m==='girls'?localStorage.getItem('pablo_girls_theme_v1'):localStorage.getItem('pablo_theme_v1');var validClassic={classic:1,noir:1,royal:1,slate:1};var validGirls={rose_velvet:1,midnight_lavender:1,warm_mocha:1,pearl_white:1};var finalTheme=m==='girls'?(validGirls[t]?t:'rose_velvet'):(validClassic[t]?t:'classic');document.documentElement.dataset.theme=finalTheme;if(finalTheme==='pearl_white'){document.documentElement.classList.remove('dark');}}catch(e){document.documentElement.dataset.theme='classic';}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className="dark" data-theme="classic" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="cartel-backdrop min-h-dvh text-[var(--theme-text)] antialiased selection:bg-[var(--theme-primary)] selection:text-[var(--theme-primary-text)]">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
