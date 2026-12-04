import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginForm } from '@/components/etrace/LoginForm';

export const metadata: Metadata = { title: 'Sign in · E-TRACE' };

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
