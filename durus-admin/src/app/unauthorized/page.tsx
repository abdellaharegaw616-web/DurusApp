'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { ShieldAlert, LogOut } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function UnauthorizedPage() {
  const router = useRouter();

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-cream flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-lg border border-red-200 p-8 text-center space-y-4">
        <div className="mx-auto w-14 h-14 rounded-full bg-red-50 border border-red-200 flex items-center justify-center">
          <ShieldAlert className="w-7 h-7 text-red-600" />
        </div>
        <h1 className="text-xl font-bold text-ink">Administrator Access Required</h1>
        <p className="text-sm text-muted leading-relaxed">
          Your account is authenticated, but it does not hold the{' '}
          <code className="px-1.5 py-0.5 bg-cream rounded text-forest font-semibold">admin</code>{' '}
          role in the database. Administrator roles cannot be self-assigned and must be granted by
          a database administrator.
        </p>
        <button
          onClick={handleSignOut}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-forest hover:bg-forest-light text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out &amp; Switch Account
        </button>
      </div>
    </div>
  );
}
