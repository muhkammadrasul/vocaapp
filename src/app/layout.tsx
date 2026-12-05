import type { Metadata, Viewport } from 'next';
import { Jost, Outfit } from 'next/font/google';
import type { ReactNode } from 'react';
import AppShell from '@/components/AppShell';
import '../index.css';
import { THEME_SCRIPT } from '@/lib/theme';

// Shrift yig'ish paytida yuklab olinadi va ilova bilan birga beriladi (internetsiz ham ishlaydi)
// adjustFontFallback o'chiq: aks holda "Outfit Fallback" (Arial) kirill harflarini o'zi chizib, keyingi shriftga yetmaydi
const outfit = Outfit({ subsets: ['latin', 'latin-ext'], variable: '--font-outfit', display: 'swap', adjustFontFallback: false });
// Outfit'da kirill harflari yo'q: ruscha matn shunga o'xshash geometrik shriftda
const cyrillic = Jost({ subsets: ['cyrillic'], variable: '--font-cyrillic', display: 'swap' });

export const metadata: Metadata = {
  title: 'VocaApp',
  applicationName: 'VocaApp',
  description: "VocaApp — flashcards, Learn, Test va Match bilan o'rganing.",
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/favicon-48.png', sizes: '48x48', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
  appleWebApp: { title: 'VocaApp' },
};

export const viewport: Viewport = {
  themeColor: '#0a092d',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uz" className={`${outfit.variable} ${cyrillic.variable}`} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
