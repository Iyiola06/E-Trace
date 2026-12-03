import type { Metadata } from 'next';
import { LandingPage } from '@/components/etrace/LandingPage';

export const metadata: Metadata = {
  title: 'E-TRACE | Independent Electoral Verification & Forensics',
  description:
    'Trace every election result from polling unit to final declaration with cryptographic fingerprints, human-reviewed extraction, and deterministic verification.',
};

export default function HomePage() {
  return <LandingPage />;
}
