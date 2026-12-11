import { Library, ListVideo, Search, Settings, WifiOff, type LucideIcon } from 'lucide-react'
import { useEffect } from 'react'
import { NavLink, Outlet, useLocation, useMatch, useNavigationType } from 'react-router'
import { useOnline } from '@/lib/online'
import { cn } from '@/lib/utils'

type NavItem = { to: string; label: string; icon: LucideIcon }

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Up next', icon: ListVideo },
  { to: '/library', label: 'Library', icon: Library },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/settings', label: 'Settings', icon: Settings },
]

/**
 * A new screen opens at its top, not at the last one's scroll position. Going back (POP) is
 * left to the browser, which restores where you were. Filters only change the query string.
 */
function useScrollToTop() {
  const { pathname } = useLocation()
  const navigation = useNavigationType()
  useEffect(() => {
    if (navigation !== 'POP') window.scrollTo(0, 0)
    // Only a new path counts; `navigation` alone changing is the same screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])
}

/** Amber sidebar on desktop (md+), bottom tab bar on mobile. */
export function AppShell() {
  const online = useOnline()
  useScrollToTop()
  // These two screens put an AccentPanel in the sidebar, which needs it wider.
  const home = useMatch('/')
  const entry = useMatch('/library/:entryId')
  const wide = home !== null || entry !== null

  return (
    <div className="min-h-dvh">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 hidden flex-col gap-5 brand-surface pt-8 md:flex',
          wide ? 'w-72 px-8 lg:w-88' : 'w-56 px-6',
        )}
      >
        <div className="text-xl font-extrabold tracking-tight">Backlog</div>
        <nav
          aria-label="Main"
          className={cn('flex', wide ? 'flex-wrap gap-x-4 gap-y-1' : 'flex-col items-start gap-3')}
        >
          {NAV_ITEMS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn(
                  'rounded-sm py-0.5 text-[0.9375rem] font-semibold decoration-2 underline-offset-[6px] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring',
                  isActive && 'underline',
                )
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* min-w-0 lets main shrink below its content's width; without it, one long
          unwrapped title (e.g. a truncated library row) widens the whole page. */}
      <main
        className={cn('min-w-0 p-4 pb-28 md:p-8 lg:px-12', wide ? 'md:ml-72 lg:ml-88' : 'md:ml-56')}
      >
        {!online && (
          <p
            role="status"
            className="mb-4 flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground"
          >
            <WifiOff className="size-4 shrink-0" aria-hidden />
            Offline, read-only. You're seeing your library as it was last loaded.
          </p>
        )}
        <Outlet />
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 flex border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'flex flex-1 flex-col items-center gap-1 py-3 text-xs font-semibold text-muted-foreground',
                isActive && 'text-primary',
              )
            }
          >
            <Icon className="size-5.5" aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
