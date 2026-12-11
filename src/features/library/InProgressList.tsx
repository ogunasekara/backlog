import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { CoverImage } from '@/components/CoverImage'
import { Button } from '@/components/ui/button'
import { formatShortDate } from '@/lib/dates'
import { useOnline } from '@/lib/online'
import { pageCountOf } from '@/lib/progress'
import { localToday } from '@/lib/status'
import { formatEpisode, isFinale, tvStateOf } from '@/lib/tv'
import type { EntryWithMedia } from '@/lib/types'
import { BookProgressDialog } from './BookProgressDialog'
import { FinalePrompt } from './FinalePrompt'
import { upcomingText } from './tv-text'
import { useChangeStatus, useRefreshMetadata, useUndoableUpdate } from './useEntryMutations'

/** Shown before "Show all", so the list doesn't push the backlog off a phone's screen. */
const COLLAPSED = 3

/** What's being watched, read or played (last updated first), each with a button that logs progress. */
export function InProgressList({ entries, from }: { entries: EntryWithMedia[]; from: string }) {
  const [expanded, setExpanded] = useState(false)
  // Logging an episode makes its entry the last updated. Re-sorting then would move the
  // rows under the next tap, so the order from opening the screen holds until leaving it.
  const [order] = useState(() => entries.map(({ id }) => id))
  // Something started since isn't in it (-1), which puts it first.
  const sorted = [...entries].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
  const shown = expanded ? sorted : sorted.slice(0, COLLAPSED)

  return (
    <section aria-labelledby="in-progress" className="flex flex-col">
      <div className="flex items-baseline justify-between gap-3 pb-1 xl:pb-4">
        <h2 id="in-progress" className="text-xl font-extrabold tracking-tight md:text-2xl">
          In progress
        </h2>
        <span className="text-sm text-muted-foreground">{entries.length}</span>
      </div>
      <ul className="flex flex-col xl:grid xl:grid-cols-3 xl:gap-x-6 xl:gap-y-8">
        {shown.map((entry) => (
          <li key={entry.id}>
            <InProgressItem entry={entry} from={from} />
          </li>
        ))}
      </ul>
      {entries.length > COLLAPSED && (
        <Button
          variant="ghost"
          className="mt-1 self-start max-xl:-ml-4 xl:mt-4"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? 'Show fewer' : `Show all ${entries.length}`}
        </Button>
      )}
    </section>
  )
}

function InProgressItem({ entry, from }: { entry: EntryWithMedia; from: string }) {
  switch (entry.media.type) {
    case 'tv':
      return <TvItem entry={entry} from={from} />
    case 'book':
      return <BookItem entry={entry} from={from} />
    default:
      return <PlainItem entry={entry} from={from} />
  }
}

/** A row on phones and narrow windows; from xl up, a card with the button underneath. */
function ItemLayout({
  entry,
  from,
  detail,
  percent,
  action,
}: {
  entry: EntryWithMedia
  from: string
  detail: string
  percent: number | null
  action?: ReactNode
}) {
  const { media } = entry
  return (
    <div className="flex items-center gap-3 border-b xl:flex-col xl:items-stretch xl:border-0">
      <Link
        to={`/library/${entry.id}`}
        state={{ from }}
        className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring xl:items-start xl:gap-4 xl:py-0"
      >
        <CoverImage
          title={media.title}
          url={media.cover_url}
          className="w-9 shrink-0 rounded-sm xl:w-16"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1 xl:gap-1.5">
          <p className="line-clamp-2 leading-tight font-bold break-words group-hover:underline xl:text-lg">
            {media.title}
          </p>
          <p className="text-sm text-muted-foreground">{detail}</p>
          {percent !== null && (
            <div aria-hidden className="h-1 overflow-hidden rounded-full bg-border xl:h-1.5">
              <div className="h-full bg-primary" style={{ width: `${percent}%` }} />
            </div>
          )}
        </div>
      </Link>
      {action}
    </div>
  )
}

/** Short on a row ("Ep 5"), spelled out on a card, and always in full to screen readers. */
function ActionButton({
  short,
  long,
  title,
  onClick,
}: {
  short: string
  long: string
  title: string
  onClick: () => void
}) {
  const online = useOnline()
  return (
    <Button
      variant="secondary"
      className="min-w-20 font-bold xl:w-full"
      aria-label={`${long}: ${title}`}
      disabled={!online}
      onClick={onClick}
    >
      <span className="xl:hidden">{short}</span>
      <span className="max-xl:hidden">{long}</span>
    </Button>
  )
}

function PlainItem({ entry, from }: { entry: EntryWithMedia; from: string }) {
  const { changeStatus } = useChangeStatus()
  return (
    <ItemLayout
      entry={entry}
      from={from}
      detail={entry.started_on ? `Started ${formatShortDate(entry.started_on)}` : 'In progress'}
      percent={null}
      action={
        <ActionButton
          short="Done"
          long="Mark completed"
          title={entry.media.title}
          onClick={() => changeStatus(entry, 'completed')}
        />
      }
    />
  )
}

function BookItem({ entry, from }: { entry: EntryWithMedia; from: string }) {
  const [open, setOpen] = useState(false)
  const pageCount = pageCountOf(entry.media)
  const { progress_pages: pages, progress_percent: percent } = entry

  let detail = 'Not started'
  if (pages !== null) detail = pageCount ? `Page ${pages} of ${pageCount}` : `Page ${pages}`
  else if (percent !== null) detail = `${percent}%`

  return (
    <>
      <ItemLayout
        entry={entry}
        from={from}
        detail={detail}
        percent={percent}
        action={
          <ActionButton
            short="Page"
            long="Update page"
            title={entry.media.title}
            onClick={() => setOpen(true)}
          />
        }
      />
      <BookProgressDialog entry={entry} open={open} onOpenChange={setOpen} />
    </>
  )
}

function TvItem({ entry, from }: { entry: EntryWithMedia; from: string }) {
  const apply = useUndoableUpdate()
  const { changeStatus } = useChangeStatus()
  const [finale, setFinale] = useState(false)
  const today = localToday()
  const { show, pointer, next, started, season, left } = tvStateOf(entry, today)
  const { title } = entry.media

  useRefreshWhenStuck(entry, next.kind !== 'next')

  let detail: string
  if (next.kind !== 'next') detail = upcomingText(next, started)
  else if (!started) detail = 'Not started'
  else detail = left === null ? formatEpisode(pointer) : `${formatEpisode(pointer)}, ${left} left`

  let action: ReactNode
  if (next.kind === 'next') {
    const { episode } = next
    const sameSeason = episode.season === pointer.season
    action = (
      <ActionButton
        short={sameSeason ? `Ep ${episode.episode}` : formatEpisode(episode)}
        long={
          sameSeason ? `Watched episode ${episode.episode}` : `Watched ${formatEpisode(episode)}`
        }
        title={title}
        onClick={() => {
          apply(
            entry,
            { tv_season: episode.season, tv_episode: episode.episode },
            `${title}: watched ${formatEpisode(episode)}`,
          )
          if (isFinale(episode, show, today)) setFinale(true)
        }}
      />
    )
  } else if (next.kind === 'finished') {
    action = (
      <ActionButton
        short="Done"
        long="Mark completed"
        title={title}
        onClick={() => changeStatus(entry, 'completed')}
      />
    )
  }

  return (
    <>
      <ItemLayout
        entry={entry}
        from={from}
        detail={detail}
        percent={season.total ? Math.round((season.watched / season.total) * 100) : null}
        action={action}
      />
      <FinalePrompt entry={entry} open={finale} onClose={() => setFinale(false)} />
    </>
  )
}

const STALE_AFTER = 12 * 60 * 60 * 1000

/**
 * Opening a show refreshes its episodes, but progress can now be logged from here without
 * ever opening it. So a show with nothing left to watch is re-fetched, quietly and at most
 * twice a day, or a new episode would never appear.
 */
function useRefreshWhenStuck(entry: EntryWithMedia, stuck: boolean) {
  const refresh = useRefreshMetadata({ quiet: true })
  const online = useOnline()
  const done = useRef(false)

  useEffect(() => {
    if (!stuck || !online || done.current || entry.media.source === 'custom') return
    if (Date.now() - Date.parse(entry.media.fetched_at) < STALE_AFTER) return
    done.current = true
    refresh.mutate(entry)
  }, [stuck, online, refresh, entry])
}
