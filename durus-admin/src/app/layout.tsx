import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Durus Admin — Noor Al-Huda | دروس — نور الهدى',
  description:
    'Administrative content management dashboard for Durus Islamic Learning Platform.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-cream text-ink antialiased">{children}</body>
    </html>
  );
}
