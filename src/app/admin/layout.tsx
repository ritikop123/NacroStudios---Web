import type { Metadata } from 'next';
import { AdminNav } from '@/components/admin/AdminNav';
import { requireAdmin } from '@/lib/session';
import './admin.css';

export const metadata: Metadata = { title: { default: 'Admin', template: '%s | NacroStudios admin' }, robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="admin">
      <div className="wrap">
        <AdminNav />
        <div className="admin-page">{children}</div>
      </div>
    </div>
  );
}
