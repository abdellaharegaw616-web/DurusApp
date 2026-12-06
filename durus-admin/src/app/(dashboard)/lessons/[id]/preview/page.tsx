import React from 'react';
import { notFound } from 'next/navigation';
import { FileAudio, FileText, Send, Clock, User, Folder } from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { PreviewPublishBar } from '@/components/PreviewPublishBar';
import { formatDuration, formatFileSize } from '@/lib/validation';
import type { Lesson } from '@/types/database';

export default async function LessonPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();

  const { data } = await supabase
    .from('lessons')
    .select('*, category:categories(*), teacher:teachers(*), lesson_media(*)')
    .eq('id', id)
    .single();

  if (!data) notFound();
  const lesson = data as Lesson;

  const audio = lesson.lesson_media?.find((m) => m.media_type === 'audio');
  const pdf = lesson.lesson_media?.find((m) => m.media_type === 'pdf');
  const cover = lesson.lesson_media?.find((m) => m.media_type === 'image');

  const resolveAdminPreviewUrl = async (bucket: string, storagePath?: string) => {
    if (!storagePath) return null;
    const { data: signed } = await supabase.storage
      .from(bucket)
      .createSignedUrl(storagePath, 3600);
    if (signed?.signedUrl) return signed.signedUrl;
    const { data: pub } = supabase.storage.from(bucket).getPublicUrl(storagePath);
    return pub?.publicUrl || null;
  };

  const [audioUrl, pdfUrl, coverUrl] = await Promise.all([
    resolveAdminPreviewUrl('lesson-audio', audio?.storage_path),
    resolveAdminPreviewUrl('lesson-pdfs', pdf?.storage_path),
    resolveAdminPreviewUrl('lesson-images', cover?.storage_path),
  ]);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-forest">Pre-Publication Lesson Preview</h1>
        <p className="text-xs text-muted mt-1">
          Verify multilingual titles, teacher attribution, Telegram discovery link, and media
          playback before publishing.
        </p>
      </div>

      <PreviewPublishBar lessonId={lesson.id} status={lesson.publication_status} />

      {/* Mobile Card Simulation */}
      <div className="bg-white rounded-2xl border border-forest/15 shadow-md overflow-hidden">
        <div className="bg-forest text-white p-6 sm:p-8 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gold text-forest-dark font-bold">
              <Folder className="w-3 h-3" />
              {lesson.category?.title_en || 'Category'}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 text-gold-light">
              <Clock className="w-3 h-3" />
              {formatDuration(lesson.duration_seconds)}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/15 uppercase font-semibold">
              Lang: {lesson.language}
            </span>
          </div>

          <h2 className="text-2xl font-bold leading-snug">{lesson.title_en}</h2>
          <p className="text-xl text-gold-light font-semibold" dir="rtl">
            {lesson.title_ar}
          </p>
          <p className="text-sm text-white/85">{lesson.title_am}</p>

          <div className="pt-2 flex items-center gap-2 text-xs text-white/80">
            <User className="w-4 h-4 text-gold" />
            <span>
              {lesson.teacher?.name_en} ({lesson.teacher?.name_ar})
            </span>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6 bg-cream/40">
          {coverUrl && (
            <div className="rounded-xl overflow-hidden border border-forest/10 max-h-64 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={coverUrl}
                alt={lesson.title_en}
                className="w-full h-56 object-cover"
              />
            </div>
          )}

          {/* Descriptions */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-xl border border-forest/10">
              <p className="text-[11px] font-bold uppercase text-muted mb-1">English</p>
              <p className="text-sm text-ink">{lesson.description_en || 'No description.'}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-forest/10" dir="rtl">
              <p className="text-[11px] font-bold uppercase text-muted mb-1">العربية</p>
              <p className="text-sm text-ink">{lesson.description_ar || 'لا يوجد وصف.'}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-forest/10">
              <p className="text-[11px] font-bold uppercase text-muted mb-1">አማርኛ</p>
              <p className="text-sm text-ink">{lesson.description_am || 'መግለጫ የለም።'}</p>
            </div>
          </div>

          {/* Media Verification */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-forest">
              Media &amp; Discovery Verification
            </h3>

            {audio && audioUrl ? (
              <div className="bg-white p-4 rounded-xl border border-forest/15 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-forest flex items-center gap-1.5">
                    <FileAudio className="w-4 h-4 text-gold-dark" />
                    {audio.filename}
                  </span>
                  <span className="text-muted">{formatFileSize(audio.file_size)}</span>
                </div>
                <audio controls className="w-full" src={audioUrl} />
              </div>
            ) : (
              <p className="text-xs text-muted italic">No audio file uploaded for this lesson.</p>
            )}

            <div className="flex flex-wrap gap-3">
              {pdf && pdfUrl && (
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-forest/20 text-xs font-semibold text-forest hover:bg-cream"
                >
                  <FileText className="w-4 h-4 text-gold-dark" />
                  Open PDF ({formatFileSize(pdf.file_size)})
                </a>
              )}

              {lesson.telegram_post_url && (
                <a
                  href={lesson.telegram_post_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-50 border border-sky-200 text-xs font-semibold text-sky-800 hover:bg-sky-100"
                >
                  <Send className="w-4 h-4" />
                  Verify Telegram Source
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
