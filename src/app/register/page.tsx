import type { Metadata } from 'next';
import { AccountForm } from '@/components/AccountForm';

export const metadata: Metadata = { title: 'Create your account', description: 'Create a NacroStudios account for your purchases, licences and server addresses.' };

export default async function Register({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  return <AccountForm page="register" next={typeof next === 'string' ? next : undefined} />;
}
