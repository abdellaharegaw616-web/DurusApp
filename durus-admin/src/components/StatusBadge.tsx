import React from 'react';
import type { PublicationStatus } from '@/types/database';

export function PublicationStatusBadge({ status }: { status: PublicationStatus }) {
  const styles: Record<PublicationStatus, string> = {
    published: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    draft: 'bg-amber-100 text-amber-800 border-amber-200',
    archived: 'bg-stone-200 text-stone-700 border-stone-300',
  };

  const labels: Record<PublicationStatus, string> = {
    published: 'Published',
    draft: 'Draft',
    archived: 'Archived',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}

export function ActiveBadge({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        active
          ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
          : 'bg-stone-200 text-stone-600 border-stone-300'
      }`}
    >
      {active ? 'Active' : 'Inactive'}
    </span>
  );
}
