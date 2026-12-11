import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { AccentPanel } from '@/components/AccentPanel'
import { AddLink } from '@/components/AddLink'
import { CoverImage } from '@/components/CoverImage'
import { LoadError } from '@/components/LoadError'
import { TypeTabs } from '@/components/TypeTabs'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent } from '@/components/ui/tabs'
import { listEntries } from '@/lib/api/entries'
import { entriesKey } from '@/lib/api/keys'
import { compareBacklog } from '@/lib/backlog'
import { SCOPE_LABELS, typeLine } from '@/lib/labels'
import { useOnline } from '@/lib/online'
import type { EntryWithMedia, MediaType } from '@/lib/types'
import { cn } from '@/lib/utils'
import { BacklogList } from './BacklogList'
import { EntryRow } from './EntryRow'
import { applyLibraryView, parseLibraryView } from './filters'
import { InProgressList } from './InProgressList'
import { useChangeStatus } from './useEntryMutations'

const START_LABELS: Record<MediaType, string> = {
  movie: 'Start watching',
  tv: 'Start watching',
  book: 'Start reading',
  game: 'Start playing',
}

/** The home screen: the top of the backlog, what's in progress, then the rest in order. */
export function UpNextPage() {
  const entries = useQuery({ queryKey: entriesKey, queryFn: listEntries })
  const [searchParams, setSearchParams] = useSearchParams()
  const { type } = parseLibraryView(searchParams)
  const online = useOnline()

  const library = entries.data ?? []
  const backlog = library.filter(({ status }) => status === 'backlog').sort(compareBacklog)
  const queue = type ? backlog.filter(({ media }) => media.type === type) : backlog
  const inProgress = applyLibraryView(library, { type, status: 'in_progress', sort: 'updated' })
  const [first, ...rest] = queue
  // Sent to the item screen, so going back returns to the same type.
  const from = type ? `/?type=${type}` : '/'

  return (
    <section className="relative flex max-w-5xl flex-col gap-3 md:gap-8">
      <AccentPanel>
        <p className="flex h-11 items-center text-xl font-extrabold tracking-tight md:hidden">
          Backlog
        </p>
        <UpNext entry={first} type={type} loading={entries.isPending} from={from} />
      </AccentPanel>

      <Tabs
        value={type ?? 'all'}
        // Only `type` is kept: after Google sign-in this URL still has its one-time code.
        onValueChange={(next) =>
          setSearchParams(next === 'all' ? {} : { type: next }, { replace: true })
        }
        className="gap-3 md:gap-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TypeTabs />
          {/* On phones it sits in the amber band, level with the name. */}
          <AddLink
            type={type}
            className="max-md:absolute max-md:top-0 max-md:right-0 max-md:bg-brand-foreground max-md:text-white"
          />
        </div>

        <TabsContent value={type ?? 'all'} className="flex flex-col gap-5 md:gap-9">
          {entries.isPending && (
            <div className="flex flex-col gap-3">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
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

          {inProgress.length > 0 && <InProgressList key={type} entries={inProgress} from={from} />}

          {rest.length > 0 && (
            <section aria-labelledby="then" className="flex flex-col">
              <div className="flex items-baseline justify-between gap-3">
                <h2 id="then" className="text-xl font-extrabold tracking-tight md:text-2xl">
                  Then
                </h2>
                <span className="text-sm text-muted-foreground">
                  {queue.length} in your backlog
                </span>
              </div>
              {online ? (
                <BacklogList backlog={backlog} type={type} skipFirst from={from} />
              ) : (
                <ol className="flex flex-col">
                  {rest.map((entry, i) => (
                    <li key={entry.id}>
                      <EntryRow entry={entry} position={i + 2} from={from} />
                    </li>
                  ))}
                </ol>
              )}
            </section>
          )}
        </TabsContent>
      </Tabs>
    </section>
  )
}

function UpNext({
  entry,
  type,
  loading,
  from,
}: {
  entry: EntryWithMedia | undefined
  type: MediaType | null
  loading: boolean
  from: string
}) {
  const { changeStatus } = useChangeStatus()
  const online = useOnline()

  if (!entry) {
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="font-semibold">Up next</h1>
        {!loading && (
          <>
            <p className="text-2xl leading-tight font-extrabold tracking-tight md:text-3xl">
              {type ? `No ${SCOPE_LABELS[type]} in your backlog` : 'Your backlog is empty'}
            </p>
            <Button asChild size="lg">
              <Link to={type ? `/search?type=${type}` : '/search'}>Find something to add</Link>
            </Button>
          </>
        )}
      </div>
    )
  }

  const { media } = entry
  const link = { to: `/library/${entry.id}`, state: { from } }
  return (
    <div className="flex gap-6 md:flex-col">
      {/* The title links to the same place, so this one is skipped by keyboard and readers. */}
      <Link
        {...link}
        tabIndex={-1}
        aria-hidden
        className="w-27 shrink-0 self-start md:w-44 lg:w-60"
      >
        <CoverImage
          title={media.title}
          url={media.cover_url}
          className="shadow-[7px_7px_0_var(--brand-foreground)] lg:shadow-[12px_12px_0_var(--brand-foreground)]"
        />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1 md:gap-2 md:pt-2">
        <h1 className="text-[0.9375rem] font-semibold">Up next</h1>
        <p
          className={cn(
            'line-clamp-3 leading-none font-extrabold tracking-tighter break-words md:line-clamp-5',
            media.title.length > 22 ? 'text-2xl lg:text-4xl' : 'text-3xl lg:text-5xl',
          )}
        >
          <Link
            {...link}
            className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            {media.title}
          </Link>
        </p>
        <p className="text-sm">{typeLine(media)}</p>
        <Button
          size="lg"
          className="mt-auto md:mt-4 md:self-start"
          disabled={!online}
          onClick={() => changeStatus(entry, 'in_progress')}
        >
          {START_LABELS[media.type]}
        </Button>
      </div>
    </div>
  )
}
