import type { Metadata, Viewport } from 'next';
import '@fontsource/cairo/400.css';
import '@fontsource/cairo/600.css';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/800.css';
import '@fontsource/tajawal/400.css';
import '@fontsource/tajawal/500.css';
import '@fontsource/tajawal/700.css';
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className="dark">
      <body className="cartel-backdrop min-h-dvh text-[#F4EFE6] antialiased selection:bg-[#8B1E24] selection:text-[#F4EFE6]">
        {children}
      </body>
    </html>
  );
}
