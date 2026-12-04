import type { Metadata, Viewport } from 'next';
import { Outfit } from 'next/font/google';
import type { ReactNode } from 'react';
import AppShell from '@/components/AppShell';
import '../index.css';

// Shrift yig'ish paytida yuklab olinadi va ilova bilan birga beriladi (internetsiz ham ishlaydi)
const outfit = Outfit({ subsets: ['latin', 'latin-ext'], variable: '--font-outfit', display: 'swap' });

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
    <html lang="uz" className={outfit.variable}>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
