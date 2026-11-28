import React from 'react';
import Link from 'next/link';
import {
  BookOpen,
  CheckCircle2,
  FileEdit,
  FolderTree,
  Users,
  Plus,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { PublicationStatusBadge } from '@/components/StatusBadge';
import type { AuditLog, Lesson } from '@/types/database';

export default async function DashboardOverviewPage() {
  const supabase = await createServerSupabaseClient();

  const [
    lessonsRes,
    categoriesRes,
    teachersRes,
    recentLogsRes,
  ] = await Promise.all([
    supabase
      .from('lessons')
      .select('id, title_en, title_ar, publication_status, language, updated_at, teacher:teachers(name_en), category:categories(title_en)')
      .order('updated_at', { ascending: false }),
    supabase.from('categories').select('id, is_active'),
    supabase.from('teachers').select('id, is_active'),
    supabase
      .from('administrative_audit_logs')
      .select('id, action, target_table, target_id, created_at')
      .order('created_at', { ascending: false })
      .limit(6),
  ]);

  const lessons = (lessonsRes.data || []) as unknown as Array<
    Pick<Lesson, 'id' | 'title_en' | 'title_ar' | 'publication_status' | 'language' | 'updated_at'> & {
      teacher?: { name_en: string } | null;
      category?: { title_en: string } | null;
    }
  >;
  const categories = categoriesRes.data || [];
  const teachers = teachersRes.data || [];
  const recentLogs = (recentLogsRes.data || []) as Pick<
    AuditLog,
    'id' | 'action' | 'target_table' | 'target_id' | 'created_at'
  >[];

  const publishedCount = lessons.filter((l) => l.publication_status === 'published').length;
  const draftCount = lessons.filter((l) => l.publication_status === 'draft').length;
  const activeCategories = categories.filter((c) => c.is_active).length;
  const activeTeachers = teachers.filter((t) => t.is_active).length;

  const stats = [
    {
      label: 'Total Lessons',
      value: lessons.length,
      icon: BookOpen,
      accent: 'bg-forest/10 text-forest',
    },
    {
      label: 'Published Lessons',
      value: publishedCount,
      icon: CheckCircle2,
      accent: 'bg-emerald-100 text-emerald-800',
    },
    {
      label: 'Drafts Pending',
      value: draftCount,
      icon: FileEdit,
      accent: 'bg-amber-100 text-amber-800',
    },
    {
      label: 'Categories / Teachers',
      value: `${activeCategories} / ${activeTeachers}`,
      icon: Users,
      accent: 'bg-gold/20 text-forest-dark',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-forest">Dashboard Overview</h1>
          <p className="text-sm text-muted mt-1">
            Manage Islamic lessons, verified scholars, categories, and authorized media.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/lessons/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-forest hover:bg-forest-light text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            Create Lesson
          </Link>
          <Link
            href="/categories"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white hover:bg-cream-dark text-forest border border-forest/20 text-sm font-medium transition-colors"
          >
            <FolderTree className="w-4 h-4" />
            Categories
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="bg-white rounded-xl border border-forest/10 p-5 shadow-xs flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  {stat.label}
                </p>
                <p className="text-2xl font-bold text-ink mt-1.5">{stat.value}</p>
              </div>
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${stat.accent}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Lessons */}
        <section className="lg:col-span-2 bg-white rounded-xl border border-forest/10 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-forest/10 flex items-center justify-between">
            <h2 className="font-semibold text-forest">Recent Lessons</h2>
            <Link
              href="/lessons"
              className="text-xs font-semibold text-forest hover:text-gold-dark inline-flex items-center gap-1"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-cream/60 text-xs uppercase text-muted border-b border-forest/10">
                <tr>
                  <th className="px-6 py-3 font-semibold">Lesson Title</th>
                  <th className="px-4 py-3 font-semibold">Teacher</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-forest/10">
                {lessons.slice(0, 6).map((lesson) => (
                  <tr key={lesson.id} className="hover:bg-cream/40 transition-colors">
                    <td className="px-6 py-3.5">
                      <p className="font-medium text-ink line-clamp-1">{lesson.title_en}</p>
                      <p className="text-xs text-muted line-clamp-1" dir="rtl">
                        {lesson.title_ar}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted">
                      {lesson.teacher?.name_en || '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <PublicationStatusBadge status={lesson.publication_status} />
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        href={`/lessons/${lesson.id}`}
                        className="text-xs font-semibold text-forest hover:underline"
                      >
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))}
                {lessons.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-6 py-8 text-center text-sm text-muted">
                      No lessons found in Supabase yet. Create your first lesson to begin.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Recent Audit Logs */}
        <section className="bg-white rounded-xl border border-forest/10 shadow-xs overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-forest/10 flex items-center justify-between">
            <h2 className="font-semibold text-forest">Recent Activity</h2>
            <Link
              href="/audit-logs"
              className="text-xs font-semibold text-forest hover:text-gold-dark inline-flex items-center gap-1"
            >
              Audit Log <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="p-4 space-y-3 flex-1">
            {recentLogs.map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-lg bg-cream/60 border border-forest/10 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-forest">{log.action}</span>
                  <span className="text-[11px] text-muted flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(log.created_at).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-muted">
                  Table: <span className="font-mono text-ink">{log.target_table}</span>
                </p>
              </div>
            ))}
            {recentLogs.length === 0 && (
              <p className="text-sm text-muted text-center py-8">
                No administrative audit events recorded yet.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
