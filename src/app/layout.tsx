import type { Metadata, Viewport } from 'next';
import { Outfit } from 'next/font/google';
import type { ReactNode } from 'react';
import AppShell from '@/components/AppShell';
import '../index.css';

// Shrift yig'ish paytida yuklab olinadi va ilova bilan birga beriladi (internetsiz ham ishlaydi)
const outfit = Outfit({ subsets: ['latin', 'latin-ext'], variable: '--font-outfit', display: 'swap' });

export const metadata: Metadata = {
  title: 'StudyCards',
  description: "StudyCards — flashcards, Learn, Test va Match bilan o'rganing.",
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', apple: '/icon.svg' },
};

export const viewport: Viewport = {
  themeColor: '#0a092d',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uz" className={outfit.variable}>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
