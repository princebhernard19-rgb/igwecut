import './tokens.css';
import './globals.css';
import type { Metadata, Viewport } from 'next';

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export const metadata: Metadata = { title: 'IgweCut', description: 'IgweCut by Lightning Prince. Cut videos in your browser with captions, voiceover and speech. No watermark, no credits, no card.' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
