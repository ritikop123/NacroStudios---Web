import type { Metadata } from 'next';
import { AccountForm } from '@/components/AccountForm';

export const metadata: Metadata = { title: 'Log in', description: 'Log in to your NacroStudios client area.' };

export default function Login() {
  return <AccountForm page="login" />;
}
