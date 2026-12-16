import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth-shell';
import { SignupForm } from '../signup-form';

export const metadata: Metadata = { title: 'Register as a student' };

export default async function Page({ searchParams }: { searchParams: Promise<{ agency?: string }> }) {
  const { agency } = await searchParams;
  const slug = /^[a-z0-9-]{3,63}$/.test(agency ?? '') ? agency! : '';
  return (
    <AuthShell title="Register as a student" lead="Create your account to start and track your visa applications." top={{ text: 'Already registered?', label: 'Sign in', href: '/login' }} audience="student">
      <SignupForm role="client" agency={slug} />
    </AuthShell>
  );
}
