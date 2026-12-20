import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Menu, Waves } from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { IS_MOCK_MODE } from '@/lib/api';

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-page text-ink">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-surface px-4 lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-secondary hover:bg-page hover:text-ink"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-brand text-white">
              <Waves className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-[15px] font-semibold text-ink">RiverWatch</span>
          </div>

          {IS_MOCK_MODE && (
            <span className="rounded-full bg-status-warning-bg px-2.5 py-0.5 text-[11px] font-medium text-status-warning-fg">
              Sample data
            </span>
          )}
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
