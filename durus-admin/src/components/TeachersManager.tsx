'use client';

import React, { useState } from 'react';
import { Plus, Pencil, Trash2, X, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { Teacher } from '@/types/database';
import { upsertTeacherAction, deleteTeacherAction } from '@/actions/teacherActions';
import { ActiveBadge } from '@/components/StatusBadge';

export function TeachersManager({ initialTeachers }: { initialTeachers: Teacher[] }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [nameAm, setNameAm] = useState('');
  const [roleEn, setRoleEn] = useState('Islamic Scholar & Educator');
  const [roleAr, setRoleAr] = useState('عالم ومربي إسلامي');
  const [roleAm, setRoleAm] = useState('የእስልምና ምሁርና አስተማሪ');
  const [bioEn, setBioEn] = useState('');
  const [bioAr, setBioAr] = useState('');
  const [bioAm, setBioAm] = useState('');
  const [isActive, setIsActive] = useState(true);

  const openCreate = () => {
    setEditing(null);
    setNameEn('');
    setNameAr('');
    setNameAm('');
    setRoleEn('Islamic Scholar & Educator');
    setRoleAr('عالم ومربي إسلامي');
    setRoleAm('የእስልምና ምሁርና አስተማሪ');
    setBioEn('');
    setBioAr('');
    setBioAm('');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (t: Teacher) => {
    setEditing(t);
    setNameEn(t.name_en);
    setNameAr(t.name_ar);
    setNameAm(t.name_am);
    setRoleEn(t.role_en);
    setRoleAr(t.role_ar);
    setRoleAm(t.role_am);
    setBioEn(t.bio_en || '');
    setBioAr(t.bio_ar || '');
    setBioAm(t.bio_am || '');
    setIsActive(t.is_active);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await upsertTeacherAction({
        id: editing?.id,
        name_en: nameEn,
        name_ar: nameAr,
        name_am: nameAm,
        role_en: roleEn,
        role_ar: roleAr,
        role_am: roleAm,
        bio_en: bioEn,
        bio_ar: bioAr,
        bio_am: bioAm,
        is_active: isActive,
      });

      if (!res.success) {
        setFeedback({ type: 'error', text: res.error || 'Operation failed.' });
      } else {
        setFeedback({
          type: 'success',
          text: editing ? 'Teacher updated successfully.' : 'Teacher added successfully.',
        });
        setModalOpen(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (t: Teacher) => {
    if (!window.confirm(`Delete teacher "${t.name_en}"?`)) return;
    setFeedback(null);
    const res = await deleteTeacherAction(t.id);
    if (!res.success) {
      setFeedback({ type: 'error', text: res.error || 'Failed to delete teacher.' });
    } else {
      setFeedback({ type: 'success', text: `Teacher "${t.name_en}" deleted.` });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-forest">Verified Teachers &amp; Scholars</h1>
          <p className="text-sm text-muted mt-1">
            Maintain verified scholar attribution in English, Arabic, and Amharic.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-forest hover:bg-forest-light text-white text-sm font-semibold shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Teacher
        </button>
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

      <div className="bg-white rounded-xl border border-forest/10 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-cream/60 text-xs uppercase text-muted border-b border-forest/10">
              <tr>
                <th className="px-5 py-3 font-semibold">Name (EN / AR / AM)</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-forest/10">
              {initialTeachers.map((teacher) => (
                <tr key={teacher.id} className="hover:bg-cream/40">
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-ink">{teacher.name_en}</p>
                    <p className="text-xs text-muted">
                      <span dir="rtl">{teacher.name_ar}</span> · {teacher.name_am}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-muted">{teacher.role_en}</td>
                  <td className="px-4 py-3.5">
                    <ActiveBadge active={teacher.is_active} />
                  </td>
                  <td className="px-5 py-3.5 text-right space-x-2">
                    <button
                      onClick={() => openEdit(teacher)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-forest/20 text-xs font-medium text-forest hover:bg-cream cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      onClick={() => handleDelete(teacher)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </td>
                </tr>
              ))}
              {initialTeachers.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center text-muted">
                    No teachers found. Add your first verified scholar.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-forest/15">
            <div className="px-6 py-4 border-b border-forest/10 flex items-center justify-between bg-cream/60">
              <h2 className="text-lg font-bold text-forest">
                {editing ? 'Edit Teacher' : 'Add Verified Teacher'}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 text-muted hover:text-ink cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Name (English) *</label>
                  <input
                    required
                    value={nameEn}
                    onChange={(e) => setNameEn(e.target.value)}
                    className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Name (Arabic) *</label>
                  <input
                    required
                    dir="rtl"
                    value={nameAr}
                    onChange={(e) => setNameAr(e.target.value)}
                    className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Name (Amharic) *</label>
                  <input
                    required
                    value={nameAm}
                    onChange={(e) => setNameAm(e.target.value)}
                    className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Role (English)</label>
                  <input
                    value={roleEn}
                    onChange={(e) => setRoleEn(e.target.value)}
                    className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Role (Arabic)</label>
                  <input
                    dir="rtl"
                    value={roleAr}
                    onChange={(e) => setRoleAr(e.target.value)}
                    className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Role (Amharic)</label>
                  <input
                    value={roleAm}
                    onChange={(e) => setRoleAm(e.target.value)}
                    className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Bio (EN)</label>
                  <textarea
                    rows={2}
                    value={bioEn}
                    onChange={(e) => setBioEn(e.target.value)}
                    className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Bio (AR)</label>
                  <textarea
                    rows={2}
                    dir="rtl"
                    value={bioAr}
                    onChange={(e) => setBioAr(e.target.value)}
                    className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Bio (AM)</label>
                  <textarea
                    rows={2}
                    value={bioAm}
                    onChange={(e) => setBioAm(e.target.value)}
                    className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded border-forest/30 text-forest focus:ring-gold"
                />
                Teacher is active
              </label>

              <div className="pt-4 border-t border-forest/10 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-forest/20 text-sm font-medium text-ink hover:bg-cream cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-forest hover:bg-forest-light text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editing ? 'Save Changes' : 'Add Teacher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
