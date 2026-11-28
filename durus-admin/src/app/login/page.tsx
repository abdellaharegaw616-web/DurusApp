'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Mail, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import { createClient, isSupabaseEnvConfigured } from '@/lib/supabase/client';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const envConfigured = isSupabaseEnvConfigured();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!envConfigured) {
      setError(
        'Supabase environment variables are not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.'
      );
      return;
    }

    if (!email.trim() || !password) {
      setError('Please enter both your administrator email and password.');
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError || !data.user) {
        setError('Invalid credentials or unable to authenticate. Please try again.');
        return;
      }

      // Server will also enforce role === 'admin', but give immediate feedback if not admin
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .single();

      if (!profile || profile.role !== 'admin') {
        router.push('/unauthorized');
        return;
      }

      router.push('/');
      router.refresh();
    } catch {
      setError('An unexpected authentication error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-forest flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-cream rounded-2xl shadow-2xl border border-gold/40 overflow-hidden">
        {/* Brand Header */}
        <div className="bg-forest-dark px-8 py-7 text-center border-b border-gold/30">
          <div className="mx-auto mb-3 w-14 h-14 rounded-full bg-gold/15 border border-gold/50 flex items-center justify-center">
            <ShieldCheck className="w-7 h-7 text-gold" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Durus — Noor Al-Huda
          </h1>
          <p className="text-gold-light text-sm mt-1 font-medium" dir="rtl">
            دروس — نور الهدى | لوحة الإدارة
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleLogin} className="p-8 space-y-5">
          <div>
            <h2 className="text-lg font-semibold text-forest">Administrator Sign In</h2>
            <p className="text-xs text-muted mt-1">
              Access is restricted to verified platform administrators.
            </p>
          </div>

          {!envConfigured && (
            <div className="rounded-lg bg-amber-50 border border-amber-300 p-3 text-xs text-amber-900 flex gap-2 items-start">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>
                Supabase credentials are missing. Copy <code>.env.example</code> to{' '}
                <code>.env.local</code> and add your project URL and anon key.
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-800 flex gap-2 items-start"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-xs font-semibold text-ink uppercase tracking-wider">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@nooralhuda.org"
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-forest/20 rounded-lg text-sm text-ink focus:outline-none focus:ring-2 focus:ring-gold focus:border-forest"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-xs font-semibold text-ink uppercase tracking-wider">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-forest/20 rounded-lg text-sm text-ink focus:outline-none focus:ring-2 focus:ring-gold focus:border-forest"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-forest hover:bg-forest-light text-white font-semibold rounded-lg text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Verifying Credentials...
              </>
            ) : (
              'Sign In to Dashboard'
            )}
          </button>

          <p className="text-[11px] text-center text-muted pt-2 border-t border-forest/10">
            Protected by Supabase Auth &amp; PostgreSQL Row-Level Security.
          </p>
        </form>
      </div>
    </div>
  );
}
