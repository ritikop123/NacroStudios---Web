import type { Metadata } from 'next';
import { AccountForm } from '@/components/AccountForm';

export const metadata: Metadata = { title: 'Log in', description: 'Log in to your NacroStudios client area.' };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  return <AccountForm page="login" next={typeof next === 'string' ? next : undefined} />;
}
