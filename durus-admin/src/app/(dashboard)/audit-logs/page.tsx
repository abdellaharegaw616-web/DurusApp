import React from 'react';
import { ClipboardList } from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { AuditLog } from '@/types/database';

export default async function AuditLogsPage() {
  const supabase = await createServerSupabaseClient();

  const { data } = await supabase
    .from('administrative_audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  const logs = (data || []) as AuditLog[];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-forest/10 flex items-center justify-center text-forest">
          <ClipboardList className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-forest">Administrative Audit Logs</h1>
          <p className="text-sm text-muted">
            Immutable history of lesson publishing, category updates, teacher edits, and media
            changes.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-forest/10 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cream/60 uppercase text-muted border-b border-forest/10">
              <tr>
                <th className="px-5 py-3 font-semibold">Timestamp</th>
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Target Table</th>
                <th className="px-4 py-3 font-semibold">Target ID</th>
                <th className="px-5 py-3 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-forest/10">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-cream/40">
                  <td className="px-5 py-3 text-muted whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded bg-forest/10 text-forest font-semibold">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-ink">{log.target_table}</td>
                  <td className="px-4 py-3 font-mono text-muted">
                    {log.target_id ? `${log.target_id.slice(0, 8)}…` : '—'}
                  </td>
                  <td className="px-5 py-3 font-mono text-[11px] text-muted max-w-md truncate">
                    {JSON.stringify(log.details)}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-sm text-muted">
                    No audit log entries recorded yet.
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
