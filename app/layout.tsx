import type { Metadata } from 'next';
import { Instrument_Serif, Inter_Tight, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/etrace/Providers';

const instrumentSerif = Instrument_Serif({
  weight: ['400'],
  style: ['normal', 'italic'],
  subsets: ['latin'],
  variable: '--font-serif',
  display: 'swap',
});

const interTight = Inter_Tight({
  weight: ['400', '500', '600', '700'],
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  weight: ['400', '500', '600'],
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'E-TRACE: Electoral Traceability, Reconstruction & Accountability',
  description:
    'Independent electoral verification and digital forensics platform. Every result has a traceable history; every documented alteration needs an explanation.',
  openGraph: {
    title: 'E-TRACE: Electoral Traceability, Reconstruction & Accountability',
    description:
      'Independent electoral verification and digital forensics platform. Every result has a traceable history; every documented alteration needs an explanation.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'E-TRACE: Electoral Verification & Digital Forensics',
    description:
      'Every result has a history. Every history deserves verification.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`dark ${instrumentSerif.variable} ${interTight.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased selection:bg-[#34D3A8]/25 selection:text-[var(--text-primary)]">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
