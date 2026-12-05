import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/etrace/Providers';
import { AppTranslator } from '@/components/etrace/AppTranslator';
import { ServiceWorkerRegister } from '@/components/etrace/ServiceWorkerRegister';

const interTight = Inter({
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

export const viewport = { themeColor: '#008751', width: 'device-width', initialScale: 1 };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${interTight.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased selection:bg-[#008751]/20 selection:text-[var(--text-primary)]">
        <ServiceWorkerRegister />
        <AppTranslator />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
