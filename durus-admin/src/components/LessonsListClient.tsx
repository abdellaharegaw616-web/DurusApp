'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Plus,
  FileAudio,
  FileText,
  Send,
  Eye,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { Category, Lesson, Teacher, PublicationStatus } from '@/types/database';
import { PublicationStatusBadge } from '@/components/StatusBadge';
import { deleteLessonAction, updateLessonStatusAction } from '@/actions/lessonActions';

interface LessonsListClientProps {
  lessons: Lesson[];
  categories: Category[];
  teachers: Teacher[];
}

export function LessonsListClient({
  lessons,
  categories,
  teachers,
}: LessonsListClientProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PublicationStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [teacherFilter, setTeacherFilter] = useState<string>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lessons.filter((l) => {
      if (statusFilter !== 'all' && l.publication_status !== statusFilter) return false;
      if (categoryFilter !== 'all' && l.category_id !== categoryFilter) return false;
      if (teacherFilter !== 'all' && l.teacher_id !== teacherFilter) return false;
      if (!q) return true;
      return (
        l.title_en.toLowerCase().includes(q) ||
        l.title_ar.toLowerCase().includes(q) ||
        l.title_am.toLowerCase().includes(q) ||
        (l.teacher?.name_en || '').toLowerCase().includes(q)
      );
    });
  }, [lessons, search, statusFilter, categoryFilter, teacherFilter]);

  const handleQuickStatus = async (lessonId: string, status: PublicationStatus) => {
    setBusyId(lessonId);
    setFeedback(null);
    const res = await updateLessonStatusAction(lessonId, status);
    setBusyId(null);
    if (!res.success) {
      setFeedback(res.error || 'Status update failed.');
    }
  };

  const handleDelete = async (lesson: Lesson) => {
    if (
      !window.confirm(
        `Permanently delete "${lesson.title_en}" and all attached media files?`
      )
    ) {
      return;
    }
    setBusyId(lesson.id);
    const res = await deleteLessonAction(lesson.id);
    setBusyId(null);
    if (!res.success) {
      setFeedback(res.error || 'Delete failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-forest">Lessons &amp; Media</h1>
          <p className="text-sm text-muted mt-1">
            Search, filter, preview, publish, and manage authorized audio/PDF lessons.
          </p>
        </div>
        <Link
          href="/lessons/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-forest hover:bg-forest-light text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          New Lesson
        </Link>
      </div>

      {feedback && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-800">
          {feedback}
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white rounded-xl border border-forest/10 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search EN / AR / AM title..."
            className="w-full pl-9 pr-3 py-2 border border-forest/20 rounded-lg text-sm"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | PublicationStatus)}
          className="px-3 py-2 border border-forest/20 rounded-lg text-sm bg-white"
        >
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 border border-forest/20 rounded-lg text-sm bg-white"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title_en}
            </option>
          ))}
        </select>

        <select
          value={teacherFilter}
          onChange={(e) => setTeacherFilter(e.target.value)}
          className="px-3 py-2 border border-forest/20 rounded-lg text-sm bg-white"
        >
          <option value="all">All Teachers</option>
          {teachers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name_en}
            </option>
          ))}
        </select>
      </div>

      {/* Lessons Table */}
      <div className="bg-white rounded-xl border border-forest/10 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-cream/60 text-xs uppercase text-muted border-b border-forest/10">
              <tr>
                <th className="px-5 py-3 font-semibold">Lesson</th>
                <th className="px-4 py-3 font-semibold">Category / Teacher</th>
                <th className="px-4 py-3 font-semibold">Availability</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-forest/10">
              {filtered.map((lesson) => {
                const hasAudio = lesson.lesson_media?.some((m) => m.media_type === 'audio');
                const hasPdf = lesson.lesson_media?.some((m) => m.media_type === 'pdf');
                const hasTg = Boolean(lesson.telegram_post_url);
                const isBusy = busyId === lesson.id;

                return (
                  <tr key={lesson.id} className="hover:bg-cream/40">
                    <td className="px-5 py-3.5 max-w-xs">
                      <p className="font-semibold text-ink line-clamp-1">{lesson.title_en}</p>
                      <p className="text-xs text-muted line-clamp-1" dir="rtl">
                        {lesson.title_ar}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <p className="font-medium text-forest">{lesson.category?.title_en || '—'}</p>
                      <p className="text-muted">{lesson.teacher?.name_en || '—'}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          title={hasAudio ? 'Audio uploaded' : 'No audio uploaded'}
                          className={`p-1 rounded ${
                            hasAudio ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-100 text-stone-400'
                          }`}
                        >
                          <FileAudio className="w-3.5 h-3.5" />
                        </span>
                        <span
                          title={hasPdf ? 'PDF uploaded' : 'No PDF uploaded'}
                          className={`p-1 rounded ${
                            hasPdf ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-100 text-stone-400'
                          }`}
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </span>
                        <span
                          title={hasTg ? 'Telegram URL linked' : 'No Telegram URL'}
                          className={`p-1 rounded ${
                            hasTg ? 'bg-sky-100 text-sky-700' : 'bg-stone-100 text-stone-400'
                          }`}
                        >
                          <Send className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <PublicationStatusBadge status={lesson.publication_status} />
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-1.5">
                      <Link
                        href={`/lessons/${lesson.id}/preview`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-forest/20 text-xs font-medium text-forest hover:bg-cream"
                        title="Preview before publishing"
                      >
                        <Eye className="w-3.5 h-3.5" /> Preview
                      </Link>
                      <Link
                        href={`/lessons/${lesson.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-forest/20 text-xs font-medium text-forest hover:bg-cream"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </Link>
                      {lesson.publication_status !== 'published' ? (
                        <button
                          disabled={isBusy}
                          onClick={() => handleQuickStatus(lesson.id, 'published')}
                          className="inline-flex items-center px-2.5 py-1.5 rounded-md bg-forest text-white text-xs font-semibold hover:bg-forest-light cursor-pointer disabled:opacity-50"
                        >
                          Publish
                        </button>
                      ) : (
                        <button
                          disabled={isBusy}
                          onClick={() => handleQuickStatus(lesson.id, 'draft')}
                          className="inline-flex items-center px-2.5 py-1.5 rounded-md bg-amber-100 text-amber-900 text-xs font-semibold hover:bg-amber-200 cursor-pointer disabled:opacity-50"
                        >
                          Unpublish
                        </button>
                      )}
                      <button
                        disabled={isBusy}
                        onClick={() => handleDelete(lesson)}
                        className="inline-flex items-center p-1.5 rounded-md border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer disabled:opacity-50"
                        title="Delete lesson"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-muted">
                    No lessons match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
