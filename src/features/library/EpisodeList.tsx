import { Check, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  episodeAction,
  hasAired,
  isWatched,
  seasonEpisodes,
  type EpisodeAction,
  type EpisodePointer,
  type TvShow,
} from '@/lib/tv'
import type { Media, TvSeasonEpisode } from '@/lib/types'
import { cn } from '@/lib/utils'
import { SpoilerText } from './SpoilerText'
import { actionText, episodeMeta, episodeTitle, spoilerKey } from './tv-text'
import { useSeasonEpisodes } from './useSeasonEpisodes'

/** From this many watched episodes in a season, they fold into one row. */
const FOLD_AT = 4

type Props = {
  media: Media
  show: TvShow
  /** The last episode watched, clamped. */
  pointer: EpisodePointer
  /** The next episode, when one is ready to watch. */
  upNext: EpisodePointer | null
  season: number
  today: string
  revealed: ReadonlySet<string>
  onReveal: (key: string) => void
  onAction: (action: EpisodeAction) => void
}

/**
 * A season's episodes. Tapping one opens its summary and the one button that moves the
 * position there; the tap alone never changes anything.
 */
export function EpisodeList({ media, show, pointer, season, ...rest }: Props) {
  const { data, isPending } = useSeasonEpisodes(media, season)
  const episodes = seasonEpisodes(season, show.counts, data?.episodes)
  const counts = show.counts
  const [open, setOpen] = useState<number | null>(null)
  const [unfolded, setUnfolded] = useState(false)

  if (!counts || episodes.length === 0) return null
  const watched = episodes.filter(({ episode }) => isWatched({ season, episode }, pointer, counts))
  const foldable = watched.length >= FOLD_AT
  const folded = foldable && !unfolded
  const shown = folded ? episodes.slice(watched.length) : episodes

  function toggleFold() {
    // Folding hides an open watched episode, so it shouldn't come back open later.
    if (!folded && open !== null && open <= watched.length) setOpen(null)
    setUnfolded(folded)
  }

  return (
    <div className="flex flex-col gap-1" aria-busy={isPending && media.source === 'tmdb'}>
      <h3 className="text-base font-bold">Episodes</h3>
      <ol className="-mx-2 flex flex-col gap-0.5">
        {foldable && (
          <li>
            <button
              type="button"
              aria-expanded={!folded}
              onClick={toggleFold}
              className="flex min-h-12 w-full items-center gap-3.5 rounded-lg px-2 text-left text-sm text-muted-foreground hover:bg-muted"
            >
              <Check aria-hidden className="ml-2 size-4" />
              <span className="flex-1">{watched.length} watched</span>
              <ChevronDown
                aria-hidden
                className={cn('size-4 transition-transform', !folded && 'rotate-180')}
              />
            </button>
          </li>
        )}
        {shown.map((episode) => (
          <EpisodeRow
            key={episode.episode}
            listed={episode}
            season={season}
            pointer={pointer}
            show={show}
            open={open === episode.episode}
            onToggle={() => setOpen(open === episode.episode ? null : episode.episode)}
            {...rest}
          />
        ))}
      </ol>
    </div>
  )
}

function EpisodeRow({
  listed,
  season,
  pointer,
  show,
  upNext,
  today,
  open,
  onToggle,
  revealed,
  onReveal,
  onAction,
}: Omit<Props, 'media'> & { listed: TvSeasonEpisode; open: boolean; onToggle: () => void }) {
  const target = { season, episode: listed.episode }
  const watched = isWatched(target, pointer, show.counts!)
  const aired = hasAired(target, show, today)
  const isNext = upNext?.season === season && upNext.episode === listed.episode
  const action = open ? episodeAction(target, pointer, show, today) : null
  const text = action && actionText(action)
  const key = spoilerKey(target)
  const panelId = `episode-${season}-${listed.episode}`

  return (
    <li className={cn('rounded-lg', open && 'bg-card ring-1 ring-border')}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className={cn(
          'flex min-h-13 w-full items-center gap-3.5 rounded-lg px-2 py-1.5 text-left',
          !open && 'hover:bg-muted',
        )}
      >
        <span className="w-6 shrink-0 text-right text-sm font-semibold text-muted-foreground">
          {listed.episode}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span
            className={cn(
              'truncate text-[0.9375rem]',
              open || isNext ? 'font-bold' : 'font-medium',
              watched && 'text-muted-foreground',
              !aired && 'text-muted-foreground italic',
            )}
          >
            {episodeTitle(listed)}
          </span>
          <span className="text-xs text-muted-foreground">{episodeMeta(listed, aired)}</span>
        </span>
        {watched && <Check aria-label="Watched" className="size-5" />}
        {isNext && (
          <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-brand-foreground">
            Up next
          </span>
        )}
        <ChevronDown
          aria-hidden
          className={cn('size-4 text-muted-foreground transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && (
        <div id={panelId} className="flex flex-col items-start gap-2.5 pr-3 pb-3.5 pl-11.5">
          {listed.overview ? (
            <SpoilerText
              text={listed.overview}
              hidden={!watched && !revealed.has(key)}
              onReveal={() => onReveal(key)}
            />
          ) : (
            <p className="text-sm text-muted-foreground">No summary yet.</p>
          )}
          {action && text && (
            <>
              <Button variant="outline" onClick={() => onAction(action)}>
                {text.label}
              </Button>
              {text.note && <p className="text-xs text-muted-foreground">{text.note}</p>}
            </>
          )}
        </div>
      )}
    </li>
  )
}
