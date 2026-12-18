import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { statusLabel } from '@/lib/labels'
import { useOnline } from '@/lib/online'
import { localToday, type EntryPatch } from '@/lib/status'
import {
  formatEpisode,
  hasAired,
  isFinale,
  isValidPointer,
  isWatched,
  seasonsOf,
  tvStateOf,
  type EpisodeAction,
  type EpisodePointer,
} from '@/lib/tv'
import type { EntryWithMedia } from '@/lib/types'
import { EpisodeList } from './EpisodeList'
import { EpisodeStrip } from './EpisodeStrip'
import { FinalePrompt } from './FinalePrompt'
import { actionToast, spoilerKey, upcomingText } from './tv-text'
import { UpNextCard } from './UpNextCard'
import { useChangeStatus, useRefreshMetadata } from './useEntryMutations'

type Prompt = 'complete' | 'start' | null

type Props = {
  entry: EntryWithMedia
  onSave: (patch: EntryPatch) => void
}

export function TvProgress({ entry, onSave }: Props) {
  const { media } = entry
  const today = localToday()
  const { show, pointer, next, started, season, left } = tvStateOf(entry, today)
  const { counts } = show
  const upNext = next.kind === 'next' ? next.episode : null

  const { changeStatus } = useChangeStatus()
  const [prompt, setPrompt] = useState<Prompt>(null)
  // Declining "start watching" holds for the rest of the visit, so it doesn't nag every episode.
  const [startDeclined, setStartDeclined] = useState(false)
  const [settingPosition, setSettingPosition] = useState(false)
  // Which season the list shows; null follows the viewer's own season.
  const [viewing, setViewing] = useState<number | null>(null)
  // Summaries revealed this visit, by spoilerKey.
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(new Set())

  useRefreshOnOpen(entry)

  const seasons = seasonsOf(counts)
  const shown = viewing !== null && seasons.includes(viewing) ? viewing : season.number
  const shownAt = seasons.indexOf(shown)
  const strip = seasonStrip(shown)

  /** Watched and aired-but-unwatched episodes in a season, for its heading and strip. */
  function seasonStrip(number: number) {
    if (number === season.number || !counts) {
      return { watched: season.watched, total: season.total, available: upNext ? (left ?? 0) : 0 }
    }
    const total = counts[number - 1] ?? 0
    let watched = 0
    let available = 0
    for (let episode = 1; episode <= total; episode++) {
      const target = { season: number, episode }
      if (isWatched(target, pointer, counts)) watched++
      else if (hasAired(target, show, today)) available++
    }
    return { watched, total, available }
  }

  function moveTo(next: EpisodePointer) {
    onSave({ tv_season: next.season, tv_episode: next.episode })
  }

  /** The prompts after moving forward: Completed at the finale, else Watching. */
  function promptAfterWatching(position: EpisodePointer) {
    if (isFinale(position, show, today) && entry.status !== 'completed') setPrompt('complete')
    else if (entry.status !== 'in_progress' && !startDeclined) setPrompt('start')
  }

  function onNext() {
    if (!upNext) return
    moveTo(upNext)
    promptAfterWatching(upNext)
  }

  function onListAction(action: EpisodeAction) {
    const previous = pointer
    moveTo(action.to)
    toast.success(actionToast(action), {
      action: { label: 'Undo', onClick: () => moveTo(previous) },
    })
    if (action.kind === 'watch' || action.kind === 'watch_through') promptAfterWatching(action.to)
  }

  function reveal(key: string) {
    setRevealed((keys) => new Set(keys).add(key))
  }

  function onSetPosition(position: EpisodePointer) {
    moveTo(position)
    setSettingPosition(false)
    if (isFinale(position, show, today) && entry.status !== 'completed') {
      setPrompt('complete')
    }
  }

  function closePrompt() {
    if (prompt === 'start') setStartDeclined(true)
    setPrompt(null)
  }

  return (
    <section aria-labelledby="season-heading" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id="season-heading" className="text-xl font-extrabold tracking-tight md:text-2xl">
            Season {shown}
          </h2>
          <p className="text-sm text-muted-foreground">
            {strip.total === null
              ? `${strip.watched} watched`
              : `${strip.watched} of ${strip.total} watched`}
          </p>
        </div>
        {seasons.length > 1 && (
          <div className="flex gap-1">
            <Button
              variant="outline"
              size="icon"
              aria-label="Previous season"
              disabled={shownAt <= 0}
              onClick={() => setViewing(seasons[shownAt - 1]!)}
            >
              <ChevronLeft aria-hidden />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Next season"
              disabled={shownAt === seasons.length - 1}
              onClick={() => setViewing(seasons[shownAt + 1]!)}
            >
              <ChevronRight aria-hidden />
            </Button>
          </div>
        )}
      </div>
      {strip.total !== null && strip.total > 0 && (
        <EpisodeStrip
          watched={strip.watched}
          total={strip.total}
          available={strip.available}
          highlightNext={upNext?.season === shown}
        />
      )}
      <p className="text-sm text-muted-foreground">
        {started && 'Last watched '}
        <span className="font-semibold text-foreground" data-testid="tv-position">
          {started ? formatEpisode(pointer) : 'Not started'}
        </span>
        {next.kind !== 'next' && `. ${upcomingText(next, started)}`}
      </p>
      {upNext && (
        <UpNextCard
          media={media}
          show={show}
          episode={upNext}
          revealed={revealed.has(spoilerKey(upNext))}
          onReveal={() => reveal(spoilerKey(upNext))}
          onWatched={onNext}
        />
      )}
      <div className="flex flex-wrap gap-2">
        {!upNext && next.kind === 'finished' && entry.status !== 'completed' && (
          <Button size="lg" className="flex-1 md:flex-none" onClick={() => setPrompt('complete')}>
            Mark completed
          </Button>
        )}
        <Button
          variant="outline"
          size="lg"
          className="px-4 font-semibold"
          onClick={() => setSettingPosition(true)}
        >
          Set position
        </Button>
      </div>
      <EpisodeList
        key={shown}
        media={media}
        show={show}
        pointer={pointer}
        upNext={upNext}
        season={shown}
        today={today}
        revealed={revealed}
        onReveal={reveal}
        onAction={onListAction}
      />

      <FinalePrompt entry={entry} open={prompt === 'complete'} onClose={closePrompt} />

      <Dialog open={prompt === 'start'} onOpenChange={(open) => !open && closePrompt()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Started watching?</DialogTitle>
            <DialogDescription>
              {media.title} is set to {statusLabel(entry.status, media.type)}. Move it to Watching?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={closePrompt}>
              Keep as {statusLabel(entry.status, media.type)}
            </Button>
            <Button
              onClick={() => {
                changeStatus(entry, 'in_progress')
                setPrompt(null)
              }}
            >
              Move to Watching
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={settingPosition} onOpenChange={setSettingPosition}>
        <DialogContent>
          {/* Mounted only while open, so the fields start from the current position. */}
          {settingPosition && (
            <SetPositionForm
              pointer={pointer}
              counts={counts}
              onCancel={() => setSettingPosition(false)}
              onSave={onSetPosition}
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}

/**
 * Opening an in-progress show re-fetches its seasons, so a new season shows up as
 * "up next" without a manual refresh. Once per visit, and only if it was in progress
 * when opened.
 */
function useRefreshOnOpen(entry: EntryWithMedia) {
  const refresh = useRefreshMetadata({ quiet: true })
  const [shouldRefresh] = useState(
    () => entry.status === 'in_progress' && entry.media.source !== 'custom',
  )
  const done = useRef(false)
  // Offline, it waits: opening a show and then reconnecting still refreshes it.
  const online = useOnline()

  useEffect(() => {
    if (!shouldRefresh || !online || done.current) return
    done.current = true
    refresh.mutate(entry)
  }, [shouldRefresh, online, refresh, entry])
}

function SetPositionForm({
  pointer,
  counts,
  onCancel,
  onSave,
}: {
  pointer: EpisodePointer
  counts: number[] | null
  onCancel: () => void
  onSave: (pointer: EpisodePointer) => void
}) {
  const [season, setSeason] = useState(String(pointer.season))
  const [episode, setEpisode] = useState(String(pointer.episode))
  const [error, setError] = useState<string | null>(null)

  const seasonNumber = Number(season)
  const seasonLength =
    counts && Number.isInteger(seasonNumber) ? counts[seasonNumber - 1] : undefined

  function submit(event: FormEvent) {
    event.preventDefault()
    const next = { season: Number(season), episode: Number(episode) }
    if (season.trim() === '' || episode.trim() === '' || !isValidPointer(next, counts)) {
      setError(
        counts
          ? `Choose a season from 1 to ${counts.length} and an episode within it.`
          : 'Choose a season of 1 or more and an episode of 0 or more.',
      )
      return
    }
    onSave(next)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>Set position</DialogTitle>
        <DialogDescription>
          The last episode you watched. Episode 0 means you haven’t started that season.
        </DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="tv-season">{counts ? `Season (of ${counts.length})` : 'Season'}</Label>
          <Input
            id="tv-season"
            type="number"
            inputMode="numeric"
            min={1}
            max={counts?.length}
            value={season}
            onChange={(event) => setSeason(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="tv-episode">
            {seasonLength !== undefined ? `Episode (of ${seasonLength})` : 'Episode'}
          </Label>
          <Input
            id="tv-episode"
            type="number"
            inputMode="numeric"
            min={0}
            max={seasonLength}
            value={episode}
            onChange={(event) => setEpisode(event.target.value)}
          />
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">Save</Button>
      </DialogFooter>
    </form>
  )
}
