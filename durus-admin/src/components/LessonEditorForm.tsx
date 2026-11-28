'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Save,
  Eye,
  Send,
  Archive,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import type {
  Category,
  Lesson,
  LessonLanguage,
  PublicationStatus,
  Teacher,
} from '@/types/database';
import { saveLessonAction, updateLessonStatusAction } from '@/actions/lessonActions';
import { OFFICIAL_TELEGRAM_CHANNEL, validateTelegramUrl } from '@/lib/validation';
import { MediaUploader } from '@/components/MediaUploader';
import { PublicationStatusBadge } from '@/components/StatusBadge';

interface LessonEditorFormProps {
  lesson?: Lesson | null;
  categories: Category[];
  teachers: Teacher[];
}

export function LessonEditorForm({
  lesson,
  categories,
  teachers,
}: LessonEditorFormProps) {
  const router = useRouter();
  const isEditing = Boolean(lesson?.id);

  const [titleEn, setTitleEn] = useState(lesson?.title_en || '');
  const [titleAr, setTitleAr] = useState(lesson?.title_ar || '');
  const [titleAm, setTitleAm] = useState(lesson?.title_am || '');
  const [descEn, setDescEn] = useState(lesson?.description_en || '');
  const [descAr, setDescAr] = useState(lesson?.description_ar || '');
  const [descAm, setDescAm] = useState(lesson?.description_am || '');
  const [categoryId, setCategoryId] = useState(lesson?.category_id || categories[0]?.id || '');
  const [teacherId, setTeacherId] = useState(lesson?.teacher_id || teachers[0]?.id || '');
  const [language, setLanguage] = useState<LessonLanguage>(lesson?.language || 'ar');
  const [originalLanguage, setOriginalLanguage] = useState<LessonLanguage>(
    lesson?.original_language || 'ar'
  );
  const [durationSeconds, setDurationSeconds] = useState<number>(lesson?.duration_seconds || 0);
  const [telegramUrl, setTelegramUrl] = useState(lesson?.telegram_post_url || '');
  const [status, setStatus] = useState<PublicationStatus>(lesson?.publication_status || 'draft');
  const [isFeatured, setIsFeatured] = useState<boolean>(lesson?.is_featured || false);
  const [transcriptEn, setTranscriptEn] = useState(lesson?.transcript_en || '');
  const [transcriptAr, setTranscriptAr] = useState(lesson?.transcript_ar || '');
  const [transcriptAm, setTranscriptAm] = useState(lesson?.transcript_am || '');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  const handleSave = async (targetStatus?: PublicationStatus) => {
    setFeedback(null);

    const tgCheck = validateTelegramUrl(telegramUrl);
    if (!tgCheck.valid) {
      setFeedback({ type: 'error', text: tgCheck.error || 'Invalid Telegram URL.' });
      return;
    }

    const nextStatus = targetStatus ?? status;
    setSaving(true);
    try {
      const res = await saveLessonAction({
        id: lesson?.id,
        title_en: titleEn,
        title_ar: titleAr,
        title_am: titleAm,
        description_en: descEn,
        description_ar: descAr,
        description_am: descAm,
        category_id: categoryId,
        teacher_id: teacherId,
        language,
        original_language: originalLanguage,
        duration_seconds: durationSeconds,
        telegram_post_url: telegramUrl,
        publication_status: nextStatus,
        is_featured: isFeatured,
        transcript_en: transcriptEn,
        transcript_ar: transcriptAr,
        transcript_am: transcriptAm,
      });

      if (!res.success) {
        setFeedback({ type: 'error', text: res.error || 'Failed to save lesson.' });
        return;
      }

      setStatus(nextStatus);
      setFeedback({
        type: 'success',
        text: isEditing
          ? `Lesson saved (${nextStatus}).`
          : 'Draft created! You can now upload audio, PDF, or cover image below.',
      });

      if (!isEditing && res.lessonId) {
        router.push(`/lessons/${res.lessonId}`);
      } else {
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!lesson?.id) return;
    if (!window.confirm('Archive this lesson? It will be hidden from the mobile app.')) return;
    setSaving(true);
    const res = await updateLessonStatusAction(lesson.id, 'archived');
    setSaving(false);
    if (res.success) {
      setStatus('archived');
      setFeedback({ type: 'success', text: 'Lesson archived.' });
      router.refresh();
    } else {
      setFeedback({ type: 'error', text: res.error || 'Failed to archive.' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/lessons"
            className="p-2 rounded-lg border border-forest/20 bg-white hover:bg-cream text-forest"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-forest">
                {isEditing ? 'Edit Lesson' : 'Create New Lesson'}
              </h1>
              <PublicationStatusBadge status={status} />
            </div>
            <p className="text-xs text-muted mt-0.5">
              Fill metadata, attach authorized media, preview, and publish to mobile listeners.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isEditing && lesson?.id && (
            <Link
              href={`/lessons/${lesson.id}/preview`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-forest/25 bg-white hover:bg-cream text-sm font-medium text-forest"
            >
              <Eye className="w-4 h-4" />
              Preview
            </Link>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('draft')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Draft
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('published')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-forest hover:bg-forest-light text-white text-sm font-semibold shadow-sm cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            Publish
          </button>

          {isEditing && status !== 'archived' && (
            <button
              type="button"
              disabled={saving}
              onClick={handleArchive}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 text-stone-700 text-sm font-medium cursor-pointer disabled:opacity-50"
            >
              <Archive className="w-4 h-4" />
              Archive
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-lg p-3.5 text-sm flex items-center gap-2 border ${
            feedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Main Form */}
      <div className="bg-white rounded-xl border border-forest/10 p-6 shadow-xs space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Title (English) *</label>
            <input
              required
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              placeholder="Foundations of Aqeedah — Lesson 01"
              className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Title (Arabic) *</label>
            <input
              required
              dir="rtl"
              value={titleAr}
              onChange={(e) => setTitleAr(e.target.value)}
              placeholder="أصول العقيدة الإسلامية"
              className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Title (Amharic) *</label>
            <input
              required
              value={titleAm}
              onChange={(e) => setTitleAm(e.target.value)}
              placeholder="የእስልምና አቂዳ መሰረቶች"
              className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Category *</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm bg-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title_en} ({c.title_ar})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Verified Teacher *</label>
            <select
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
              className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm bg-white"
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name_en}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Primary Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as LessonLanguage)}
              className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm bg-white"
            >
              <option value="ar">Arabic (العربية)</option>
              <option value="am">Amharic (አማርኛ)</option>
              <option value="en">English</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">
              Duration (seconds)
            </label>
            <input
              type="number"
              min={0}
              value={durationSeconds}
              onChange={(e) => setDurationSeconds(Number(e.target.value))}
              className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Description (EN)</label>
            <textarea
              rows={3}
              value={descEn}
              onChange={(e) => setDescEn(e.target.value)}
              className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Description (AR)</label>
            <textarea
              rows={3}
              dir="rtl"
              value={descAr}
              onChange={(e) => setDescAr(e.target.value)}
              className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Description (AM)</label>
            <textarea
              rows={3}
              value={descAm}
              onChange={(e) => setDescAm(e.target.value)}
              className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
            />
          </div>
        </div>

        {/* Telegram Post URL & Featured */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-ink mb-1">
              Verified Telegram Post URL (Discovery Link)
            </label>
            <div className="flex gap-2">
              <input
                value={telegramUrl}
                onChange={(e) => setTelegramUrl(e.target.value)}
                placeholder={`${OFFICIAL_TELEGRAM_CHANNEL}/123`}
                className="flex-1 px-3 py-2 border border-forest/20 rounded-lg text-sm font-mono"
              />
              <button
                type="button"
                onClick={() => setTelegramUrl(OFFICIAL_TELEGRAM_CHANNEL)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-forest/20 text-xs font-semibold text-forest hover:bg-cream cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                Use Channel
              </button>
            </div>
          </div>

          <div className="pb-2 flex items-center justify-between gap-4">
            <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="rounded border-forest/30 text-forest focus:ring-gold"
              />
              Feature on Home Screen
            </label>
            <select
              aria-label="Original Language"
              value={originalLanguage}
              onChange={(e) => setOriginalLanguage(e.target.value as LessonLanguage)}
              className="px-2.5 py-1.5 border border-forest/20 rounded-lg text-xs bg-white"
            >
              <option value="ar">Orig: AR</option>
              <option value="am">Orig: AM</option>
              <option value="en">Orig: EN</option>
            </select>
          </div>
        </div>

        {/* Optional Transcripts */}
        <details className="rounded-lg border border-forest/15 bg-cream/30 p-4">
          <summary className="text-xs font-semibold text-forest cursor-pointer">
            Study Transcripts (Optional inline reader text in EN / AR / AM)
          </summary>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Transcript (EN)</label>
              <textarea
                rows={4}
                value={transcriptEn}
                onChange={(e) => setTranscriptEn(e.target.value)}
                className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Transcript (AR)</label>
              <textarea
                rows={4}
                dir="rtl"
                value={transcriptAr}
                onChange={(e) => setTranscriptAr(e.target.value)}
                className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Transcript (AM)</label>
              <textarea
                rows={4}
                value={transcriptAm}
                onChange={(e) => setTranscriptAm(e.target.value)}
                className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm bg-white"
              />
            </div>
          </div>
        </details>
      </div>

      {/* Media Uploader (enabled once lesson ID exists) */}
      {isEditing && lesson?.id ? (
        <MediaUploader
          lessonId={lesson.id}
          existingMedia={lesson.lesson_media || []}
          onMediaChanged={() => router.refresh()}
        />
      ) : (
        <div className="rounded-xl border border-dashed border-forest/30 bg-cream/50 p-6 text-center text-sm text-muted">
          Save this lesson as a <strong>Draft</strong> first to enable authorized Audio, PDF, and
          Cover Image uploads.
        </div>
      )}
    </div>
  );
}
