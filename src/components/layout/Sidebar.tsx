import { NavLink } from 'react-router-dom';
import { Waves, X } from 'lucide-react';
import { IS_MOCK_MODE } from '@/lib/api';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', end: true },
  { to: '/nodes', label: 'Nodes', end: false },
  { to: '/trends', label: 'Trends', end: false },
  { to: '/alerts', label: 'Alerts', end: false },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-ink/20 lg:hidden"
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-[232px] shrink-0 flex-col border-r border-border bg-surface transition-transform duration-200 ease-out lg:static lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand */}
        <div className="flex items-center justify-between px-5 pb-6 pt-5">
          <NavLink
            to="/"
            onClick={onClose}
            className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-lg"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-white">
              <Waves className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-[16px] font-semibold tracking-tight text-ink">
              RiverWatch
            </span>
          </NavLink>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary hover:bg-page hover:text-ink lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation */}
        <nav aria-label="Main navigation" className="flex-1 space-y-1 px-3">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'block rounded-lg px-3.5 py-2.5 text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                  isActive
                    ? 'bg-brand-soft font-semibold text-brand'
                    : 'font-medium text-ink-secondary hover:bg-page hover:text-ink'
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Data source notice */}
        <div className="p-3.5">
          <div
            role="note"
            className={
              IS_MOCK_MODE
                ? 'rounded-xl bg-status-warning-bg px-3.5 py-3 text-[12px] leading-[1.45] text-status-warning-fg'
                : 'rounded-xl bg-[#F2F4F7] px-3.5 py-3 text-[12px] leading-[1.45] text-ink-secondary'
            }
          >
            {IS_MOCK_MODE
              ? 'Sample data shown. Start the FastAPI backend and set VITE_USE_MOCK=false to see live readings.'
              : 'Live mode: readings stream from the FastAPI backend every few seconds.'}
          </div>
        </div>
      </aside>
    </>
  );
}
