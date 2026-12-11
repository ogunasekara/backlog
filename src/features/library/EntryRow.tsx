import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { CoverImage } from '@/components/CoverImage'
import { StarDisplay } from '@/components/StarRating'
import { formatShortDate } from '@/lib/dates'
import { statusLabel, typeLine } from '@/lib/labels'
import { clampPointer, formatEpisode, pointerOf, seasonCountsOf } from '@/lib/tv'
import type { EntryWithMedia } from '@/lib/types'
import { cn } from '@/lib/utils'

/** "Watching, S2 E4", "Reading, 54%", "Completed Nov 9": the status and how far along. */
function statusLine(entry: EntryWithMedia, rank?: string): string {
  const { media } = entry
  const status = statusLabel(entry.status, media.type)
  if (entry.status === 'completed') {
    return entry.finished_on ? `${status} ${formatShortDate(entry.finished_on)}` : status
  }
  if (rank) return `${status}, ${rank}`
  if (media.type === 'book' && entry.progress_percent !== null) {
    return `${status}, ${entry.progress_percent}%`
  }
  if (media.type === 'tv') {
    const episode = clampPointer(pointerOf(entry), seasonCountsOf(media))
    if (episode.season > 1 || episode.episode > 0) return `${status}, ${formatEpisode(episode)}`
  }
  return status
}

type Props = {
  entry: EntryWithMedia
  /** Its number in the backlog. The row then shows the type and year, not the status. */
  position?: number
  /** "3 of 12", for a backlog entry listed among other statuses. */
  rank?: string
  /** A drag handle, kept outside the link so the two stay separate controls. */
  handle?: ReactNode
  /** Where the item screen's back link returns to; the library unless set. */
  from?: string
}

export function EntryRow({ entry, position, rank, handle, from }: Props) {
  const { media } = entry
  const numbered = position !== undefined
  return (
    <div className="flex items-center gap-3 border-b bg-background md:gap-4">
      {numbered && (
        <span
          aria-hidden
          className={cn(
            'min-w-7 shrink-0 text-2xl font-extrabold tracking-tighter tabular-nums md:min-w-10 md:text-4xl',
            position > 99 && 'text-lg md:text-2xl',
          )}
        >
          {position}
        </span>
      )}
      <Link
        to={`/library/${entry.id}`}
        state={from ? { from } : undefined}
        className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring md:gap-4"
      >
        <CoverImage
          title={media.title}
          url={media.cover_url}
          className="w-9 shrink-0 rounded-sm text-xs md:w-11"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="line-clamp-2 leading-tight font-bold break-words group-hover:underline md:text-lg">
            {media.title}
          </p>
          <p className="text-sm text-muted-foreground">
            {numbered ? typeLine(entry.media) : statusLine(entry, rank)}
          </p>
        </div>
        {!numbered && (
          <span className="w-24 shrink-0 text-sm text-muted-foreground max-lg:hidden">
            {typeLine(entry.media)}
          </span>
        )}
        {/* Reserved from lg up, so the type column lines up whether or not a row is rated. */}
        <span className={cn('shrink-0', !numbered && 'lg:w-18')}>
          {entry.rating !== null && <StarDisplay rating={entry.rating} />}
        </span>
      </Link>
      {handle}
    </div>
  )
}
