'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const links = [['/admin', 'Overview'], ['/admin/orders', 'Orders'], ['/admin/payments', 'Payments'], ['/admin/users', 'Users'], ['/admin/products', 'Products'], ['/admin/licences', 'Licences']];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav className="admin-nav" aria-label="Admin">
      {links.map(([href, label]) => (
        <Link key={href} href={href} aria-current={(href === '/admin' ? path === href : path.startsWith(href)) ? 'page' : undefined}>{label}</Link>
      ))}
    </nav>
  );
}
