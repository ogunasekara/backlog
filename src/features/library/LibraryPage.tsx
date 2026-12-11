import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { AddLink } from '@/components/AddLink'
import { TypeTabs } from '@/components/TypeTabs'
import { Button } from '@/components/ui/button'
import { LoadError } from '@/components/LoadError'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent } from '@/components/ui/tabs'
import { listEntries } from '@/lib/api/entries'
import { entriesKey } from '@/lib/api/keys'
import { compareBacklog } from '@/lib/backlog'
import { statusLabel } from '@/lib/labels'
import { useOnline } from '@/lib/online'
import { ENTRY_STATUSES, type SearchScope } from '@/lib/types'
import { BacklogList } from './BacklogList'
import { EntryRow } from './EntryRow'
import {
  applyLibraryView,
  defaultSort,
  parseLibraryView,
  SORT_LABELS,
  sortsFor,
  type LibraryView,
} from './filters'

const ALL_STATUSES = 'any'

export function LibraryPage() {
  const entries = useQuery({ queryKey: entriesKey, queryFn: listEntries })

  // The view lives in the URL, so returning from an entry keeps the tab and filters.
  const [searchParams, setSearchParams] = useSearchParams()
  const view = parseLibraryView(searchParams)
  const tab: SearchScope = view.type ?? 'all'

  function setParam(name: keyof LibraryView, value: string | null) {
    setSearchParams(
      (params) => {
        if (value === null) params.delete(name)
        else params.set(name, value)
        return params
      },
      { replace: true },
    )
  }

  const visible = entries.data ? applyLibraryView(entries.data, view) : []
  const searchLink = view.type ? `/search?type=${view.type}` : '/search'
  // Dragging only makes sense when the list shows the backlog in its own order, and
  // saving the new order needs a connection.
  const online = useOnline()
  const backlogOrder = view.status === 'backlog' && view.sort === 'position'
  const reorderable = backlogOrder && online
  const backlog = (entries.data ?? [])
    .filter(({ status }) => status === 'backlog')
    .sort(compareBacklog)
  const ranks = new Map(backlog.map(({ id }, i) => [id, `${i + 1} of ${backlog.length}`]))

  return (
    <section className="flex max-w-5xl flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Library</h1>
        <AddLink type={view.type} />
      </div>

      <Tabs value={tab} onValueChange={(next) => setParam('type', next === 'all' ? null : next)}>
        <TypeTabs />

        <TabsContent value={tab} className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <div className="sm:w-48">
              <Label htmlFor="status-filter" className="sr-only">
                Status
              </Label>
              <Select
                value={view.status ?? ALL_STATUSES}
                onValueChange={(next) => setParam('status', next === ALL_STATUSES ? null : next)}
              >
                <SelectTrigger id="status-filter" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_STATUSES}>Any status</SelectItem>
                  {ENTRY_STATUSES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {statusLabel(value, view.type ?? undefined)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="sm:w-48">
              <Label htmlFor="sort" className="sr-only">
                Sort by
              </Label>
              <Select
                value={view.sort}
                onValueChange={(next) =>
                  setParam('sort', next === defaultSort(view.status) ? null : next)
                }
              >
                <SelectTrigger id="sort" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {sortsFor(view.status).map((value) => (
                    <SelectItem key={value} value={value}>
                      {SORT_LABELS[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {entries.isPending && (
            <div className="flex flex-col gap-3">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          )}

          {/* A failed refresh with a cached library keeps showing the cached one. */}
          {entries.isError && !entries.data && (
            <LoadError
              message={
                entries.error instanceof Error
                  ? entries.error.message
                  : 'Could not load your library'
              }
              onRetry={() => void entries.refetch()}
            />
          )}

          {entries.data?.length === 0 && (
            <div className="flex flex-col items-start gap-3">
              <p className="text-muted-foreground">Your library is empty.</p>
              <Button asChild>
                <Link to={searchLink}>Find something to add</Link>
              </Button>
            </div>
          )}

          {(entries.data?.length ?? 0) > 0 && visible.length === 0 && (
            <p className="text-muted-foreground">Nothing here matches these filters.</p>
          )}

          {visible.length > 0 && reorderable && (
            <>
              <p className="text-sm text-muted-foreground">Drag the handle to reorder.</p>
              <BacklogList backlog={backlog} type={view.type} />
            </>
          )}

          {visible.length > 0 && backlogOrder && !online && (
            <p className="text-sm text-muted-foreground">Reordering needs a connection.</p>
          )}

          {visible.length > 0 && !reorderable && (
            <ul className="flex flex-col">
              {visible.map((entry, i) => (
                <li key={entry.id}>
                  <EntryRow
                    entry={entry}
                    position={backlogOrder ? i + 1 : undefined}
                    rank={ranks.get(entry.id)}
                  />
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>
    </section>
  )
}
