'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  BookOpen,
  FolderTree,
  Users,
  ClipboardList,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { OFFICIAL_TELEGRAM_CHANNEL } from '@/lib/validation';

interface AdminShellProps {
  adminEmail: string;
  adminName?: string | null;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/lessons', label: 'Lessons & Media', icon: BookOpen },
  { href: '/categories', label: 'Categories', icon: FolderTree },
  { href: '/teachers', label: 'Teachers', icon: Users },
  { href: '/audit-logs', label: 'Audit Logs', icon: ClipboardList },
];

interface SidebarContentProps {
  pathname: string;
  adminEmail: string;
  adminName?: string | null;
  onNavigate: () => void;
  onSignOut: () => void;
}

function SidebarContent({
  pathname,
  adminEmail,
  adminName,
  onNavigate,
  onSignOut,
}: SidebarContentProps) {
  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  return (
    <div className="flex flex-col h-full bg-forest text-white">
      {/* Brand */}
      <div className="px-6 py-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gold/20 border border-gold/50 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-gold" />
          </div>
          <div>
            <p className="font-bold text-base leading-tight text-white">Durus Admin</p>
            <p className="text-[11px] text-gold-light font-medium" dir="rtl">
              نور الهدى | Noor Al-Huda
            </p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav aria-label="Admin Navigation" className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? 'bg-gold text-forest-dark font-semibold shadow-sm'
                  : 'text-white/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <div className="pt-4 mt-4 border-t border-white/10">
          <a
            href={OFFICIAL_TELEGRAM_CHANNEL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs text-gold-light hover:bg-white/10 transition-colors"
          >
            <span>Official Telegram</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </nav>

      {/* Admin Footer */}
      <div className="p-4 border-t border-white/10 bg-forest-dark/50">
        <div className="mb-3 px-1">
          <p className="text-xs font-semibold text-white truncate">
            {adminName || 'Administrator'}
          </p>
          <p className="text-[11px] text-white/60 truncate">{adminEmail}</p>
        </div>
        <button
          onClick={onSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/10 hover:bg-red-500/20 text-xs font-medium text-white transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}

export function AdminShell({ adminEmail, adminName, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  return (
    <div className="min-h-screen flex bg-cream">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        <SidebarContent
          pathname={pathname}
          adminEmail={adminEmail}
          adminName={adminName}
          onNavigate={() => setMobileOpen(false)}
          onSignOut={handleSignOut}
        />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-10">
            <button
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 text-white/80 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>
            <SidebarContent
              pathname={pathname}
              adminEmail={adminEmail}
              adminName={adminName}
              onNavigate={() => setMobileOpen(false)}
              onSignOut={handleSignOut}
            />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-forest/10 px-4 sm:px-8 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-forest hover:bg-cream"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs font-semibold uppercase tracking-wider text-forest/70">
              Noor Al-Huda Content Management
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-forest/10 text-forest text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-600" />
              Admin Verified
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
