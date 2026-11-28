'use client';

import React, { useState } from 'react';
import { Plus, Pencil, Trash2, X, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { Category } from '@/types/database';
import { upsertCategoryAction, deleteCategoryAction } from '@/actions/categoryActions';
import { ActiveBadge } from '@/components/StatusBadge';

export function CategoriesManager({ initialCategories }: { initialCategories: Category[] }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const [keyVal, setKeyVal] = useState('');
  const [icon, setIcon] = useState('book');
  const [titleEn, setTitleEn] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [titleAm, setTitleAm] = useState('');
  const [descEn, setDescEn] = useState('');
  const [descAr, setDescAr] = useState('');
  const [descAm, setDescAm] = useState('');
  const [displayOrder, setDisplayOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);

  const openCreate = () => {
    setEditing(null);
    setKeyVal('');
    setIcon('book');
    setTitleEn('');
    setTitleAr('');
    setTitleAm('');
    setDescEn('');
    setDescAr('');
    setDescAm('');
    setDisplayOrder(initialCategories.length + 1);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setKeyVal(cat.key);
    setIcon(cat.icon);
    setTitleEn(cat.title_en);
    setTitleAr(cat.title_ar);
    setTitleAm(cat.title_am);
    setDescEn(cat.description_en || '');
    setDescAr(cat.description_ar || '');
    setDescAm(cat.description_am || '');
    setDisplayOrder(cat.display_order);
    setIsActive(cat.is_active);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await upsertCategoryAction({
        id: editing?.id,
        key: keyVal,
        icon,
        title_en: titleEn,
        title_ar: titleAr,
        title_am: titleAm,
        description_en: descEn,
        description_ar: descAr,
        description_am: descAm,
        display_order: Number(displayOrder) || 0,
        is_active: isActive,
      });

      if (!res.success) {
        setFeedback({ type: 'error', text: res.error || 'Operation failed.' });
      } else {
        setFeedback({
          type: 'success',
          text: editing ? 'Category updated successfully.' : 'Category created successfully.',
        });
        setModalOpen(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    if (!window.confirm(`Delete category "${cat.title_en}"? This cannot be undone.`)) return;
    setFeedback(null);
    const res = await deleteCategoryAction(cat.id);
    if (!res.success) {
      setFeedback({ type: 'error', text: res.error || 'Failed to delete category.' });
    } else {
      setFeedback({ type: 'success', text: `Category "${cat.title_en}" deleted.` });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-forest">Categories</h1>
          <p className="text-sm text-muted mt-1">
            Organize lessons by Islamic discipline across English, Arabic, and Amharic.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-forest hover:bg-forest-light text-white text-sm font-semibold shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Category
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
                <th className="px-5 py-3 font-semibold">Order</th>
                <th className="px-4 py-3 font-semibold">Key</th>
                <th className="px-4 py-3 font-semibold">Titles (EN / AR / AM)</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-forest/10">
              {initialCategories.map((cat) => (
                <tr key={cat.id} className="hover:bg-cream/40">
                  <td className="px-5 py-3.5 font-mono text-xs text-muted">
                    #{cat.display_order}
                  </td>
                  <td className="px-4 py-3.5">
                    <code className="px-2 py-0.5 rounded bg-cream text-forest text-xs font-semibold">
                      {cat.key}
                    </code>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-ink">{cat.title_en}</p>
                    <p className="text-xs text-muted">
                      <span dir="rtl">{cat.title_ar}</span> · {cat.title_am}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <ActiveBadge active={cat.is_active} />
                  </td>
                  <td className="px-5 py-3.5 text-right space-x-2">
                    <button
                      onClick={() => openEdit(cat)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-forest/20 text-xs font-medium text-forest hover:bg-cream cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      onClick={() => handleDelete(cat)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </td>
                </tr>
              ))}
              {initialCategories.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-muted">
                    No categories yet. Click &ldquo;Add Category&rdquo; to create one.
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
                {editing ? 'Edit Category' : 'Create Category'}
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
                  <label className="block text-xs font-semibold text-ink mb-1">Slug Key *</label>
                  <input
                    required
                    value={keyVal}
                    onChange={(e) => setKeyVal(e.target.value)}
                    placeholder="aqeedah"
                    className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Ionicons Name</label>
                  <input
                    value={icon}
                    onChange={(e) => setIcon(e.target.value)}
                    placeholder="book"
                    className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Display Order</label>
                  <input
                    type="number"
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Title (English) *</label>
                  <input
                    required
                    value={titleEn}
                    onChange={(e) => setTitleEn(e.target.value)}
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
                    className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Title (Amharic) *</label>
                  <input
                    required
                    value={titleAm}
                    onChange={(e) => setTitleAm(e.target.value)}
                    className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Description (EN)</label>
                  <textarea
                    rows={2}
                    value={descEn}
                    onChange={(e) => setDescEn(e.target.value)}
                    className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Description (AR)</label>
                  <textarea
                    rows={2}
                    dir="rtl"
                    value={descAr}
                    onChange={(e) => setDescAr(e.target.value)}
                    className="w-full px-3 py-2 border border-forest/20 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Description (AM)</label>
                  <textarea
                    rows={2}
                    value={descAm}
                    onChange={(e) => setDescAm(e.target.value)}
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
                Category is active and visible in the mobile app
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
                  {editing ? 'Save Changes' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
