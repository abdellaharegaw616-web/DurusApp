'use client';

import React, { useState } from 'react';
import {
  Upload,
  FileAudio,
  FileText,
  Image as ImageIcon,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  MEDIA_CONSTRAINTS,
  validateUploadFile,
  buildSafeStoragePath,
  formatFileSize,
} from '@/lib/validation';
import { registerLessonMediaAction, removeLessonMediaAction } from '@/actions/lessonActions';
import type { LessonMedia, MediaType } from '@/types/database';

interface MediaUploaderProps {
  lessonId: string;
  existingMedia: LessonMedia[];
  onMediaChanged: () => void;
}

export function MediaUploader({
  lessonId,
  existingMedia,
  onMediaChanged,
}: MediaUploaderProps) {
  const [uploadingKind, setUploadingKind] = useState<MediaType | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: MediaType
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setSuccessMsg(null);

    const check = validateUploadFile(
      { name: file.name, type: file.type, size: file.size },
      kind
    );
    if (!check.valid) {
      setError(check.error || 'Invalid file.');
      return;
    }

    const rules = MEDIA_CONSTRAINTS[kind];
    const { storagePath, safeFilename } = buildSafeStoragePath(lessonId, file.name, kind);

    setUploadingKind(kind);
    setProgress(0);

    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setError('Your administrator session has expired. Please sign in again.');
        return;
      }

      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!supabaseUrl || !anonKey) {
        setError('Supabase environment configuration is missing.');
        return;
      }

      // Upload directly to Supabase Storage with XHR for real byte-level progress
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open(
          'POST',
          `${supabaseUrl}/storage/v1/object/${rules.bucket}/${storagePath}`
        );
        xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
        xhr.setRequestHeader('apikey', anonKey);
        xhr.setRequestHeader('x-upsert', 'true');
        xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable) {
            setProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            reject(new Error('Storage rejected the upload. Verify admin storage policies.'));
          }
        };

        xhr.onerror = () => reject(new Error('Network error occurred during upload.'));
        xhr.send(file);
      });

      // Register verified metadata in PostgreSQL via Server Action
      const reg = await registerLessonMediaAction({
        lesson_id: lessonId,
        media_type: kind,
        storage_path: storagePath,
        filename: safeFilename,
        mime_type: file.type || 'application/octet-stream',
        file_size: file.size,
      });

      if (!reg.success) {
        setError(reg.error || 'Uploaded file, but failed to save metadata record.');
      } else {
        setSuccessMsg(`${kind.toUpperCase()} uploaded and verified (${formatFileSize(file.size)}).`);
        onMediaChanged();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingKind(null);
      setProgress(0);
    }
  };

  const handleRemove = async (item: LessonMedia) => {
    if (!window.confirm(`Remove "${item.filename}" from Storage and this lesson?`)) return;
    setError(null);
    setSuccessMsg(null);
    const res = await removeLessonMediaAction(
      item.id,
      lessonId,
      item.media_type,
      item.storage_path
    );
    if (!res.success) {
      setError(res.error || 'Failed to remove media.');
    } else {
      setSuccessMsg('Media file removed.');
      onMediaChanged();
    }
  };

  const slots: Array<{
    kind: MediaType;
    title: string;
    accept: string;
    hint: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      kind: 'audio',
      title: 'Authorized Audio',
      accept: '.mp3,.m4a,.aac,.ogg,.wav,audio/*',
      hint: 'MP3, M4A, AAC, OGG, WAV up to 100 MB',
      icon: FileAudio,
    },
    {
      kind: 'pdf',
      title: 'Study Transcript PDF',
      accept: '.pdf,application/pdf',
      hint: 'PDF document up to 50 MB',
      icon: FileText,
    },
    {
      kind: 'image',
      title: 'Cover Image',
      accept: '.png,.jpg,.jpeg,.webp,.svg,image/*',
      hint: 'PNG, JPG, WEBP, SVG up to 10 MB',
      icon: ImageIcon,
    },
  ];

  return (
    <div className="bg-white rounded-xl border border-forest/10 p-6 shadow-xs space-y-5">
      <div>
        <h3 className="text-base font-bold text-forest">Authorized Media &amp; Attachments</h3>
        <p className="text-xs text-muted mt-1">
          Files are validated for extension, MIME type, and size before uploading to Supabase
          Storage.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Upload Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {slots.map((slot) => {
          const Icon = slot.icon;
          const isUploading = uploadingKind === slot.kind;
          const attached = existingMedia.filter((m) => m.media_type === slot.kind);

          return (
            <div
              key={slot.kind}
              className="rounded-xl border border-forest/15 bg-cream/40 p-4 flex flex-col justify-between space-y-3"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-forest font-semibold text-sm">
                    <Icon className="w-4 h-4 text-gold-dark" />
                    <span>{slot.title}</span>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                      attached.length > 0
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-stone-200 text-stone-600'
                    }`}
                  >
                    {attached.length > 0 ? `${attached.length} Available` : 'Missing'}
                  </span>
                </div>
                <p className="text-[11px] text-muted mt-1">{slot.hint}</p>
              </div>

              {isUploading && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-semibold text-forest">
                    <span className="flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" /> Uploading...
                    </span>
                    <span>{progress}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-cream-dark rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gold transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}

              <label className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white border border-forest/20 hover:bg-cream text-xs font-semibold text-forest cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" />
                <span>{attached.length > 0 ? 'Upload Another / Replace' : `Upload ${slot.kind.toUpperCase()}`}</span>
                <input
                  type="file"
                  accept={slot.accept}
                  disabled={uploadingKind !== null}
                  onChange={(e) => handleFileSelect(e, slot.kind)}
                  className="hidden"
                />
              </label>
            </div>
          );
        })}
      </div>

      {/* Attached Files List */}
      {existingMedia.length > 0 && (
        <div className="border-t border-forest/10 pt-4 space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
            Verified Attached Files
          </h4>
          <div className="divide-y divide-forest/10 border border-forest/10 rounded-lg bg-white">
            {existingMedia.map((item) => (
              <div
                key={item.id}
                className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-ink truncate">
                    <span className="uppercase text-forest mr-2">[{item.media_type}]</span>
                    {item.filename}
                  </p>
                  <p className="text-muted">
                    {formatFileSize(item.file_size)} · {item.mime_type} ·{' '}
                    <span className="font-mono">{item.storage_path}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemove(item)}
                  className="p-1.5 rounded-md text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                  title="Remove media file"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
