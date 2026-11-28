'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Archive, Loader2 } from 'lucide-react';
import { updateLessonStatusAction } from '@/actions/lessonActions';
import type { PublicationStatus } from '@/types/database';
import { PublicationStatusBadge } from '@/components/StatusBadge';

export function PreviewPublishBar({
  lessonId,
  status,
}: {
  lessonId: string;
  status: PublicationStatus;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const changeStatus = async (next: PublicationStatus) => {
    setBusy(true);
    await updateLessonStatusAction(lessonId, next);
    setBusy(false);
    router.refresh();
  };

  return (
    <div className="bg-white rounded-xl border border-forest/15 p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
      <div className="flex items-center gap-3">
        <Link
          href={`/lessons/${lessonId}`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-forest/20 text-xs font-semibold text-forest hover:bg-cream"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Editor
        </Link>
        <PublicationStatusBadge status={status} />
      </div>

      <div className="flex items-center gap-2">
        {status !== 'published' ? (
          <button
            disabled={busy}
            onClick={() => changeStatus('published')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-forest hover:bg-forest-light text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            Publish to Mobile App
          </button>
        ) : (
          <button
            disabled={busy}
            onClick={() => changeStatus('draft')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            Unpublish to Draft
          </button>
        )}

        {status !== 'archived' && (
          <button
            disabled={busy}
            onClick={() => changeStatus('archived')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-300 text-stone-700 hover:bg-stone-100 text-xs font-medium cursor-pointer disabled:opacity-50"
          >
            <Archive className="w-3.5 h-3.5" />
            Archive
          </button>
        )}
      </div>
    </div>
  );
}
