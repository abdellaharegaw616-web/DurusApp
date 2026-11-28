import React from 'react';
import { requireAdmin } from '@/lib/auth';
import { AdminShell } from '@/components/AdminShell';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdmin();

  return (
    <AdminShell adminEmail={admin.email} adminName={admin.profile.full_name}>
      {children}
    </AdminShell>
  );
}
