import { useQuery } from '@tanstack/react-query'
import { ArrowDownToLine, ArrowLeft, ArrowUpToLine, Check, RefreshCw, Trash2 } from 'lucide-react'
import { useState, type ChangeEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { AccentPanel } from '@/components/AccentPanel'
import { CoverImage } from '@/components/CoverImage'
import { LoadError } from '@/components/LoadError'
import { StarRatingInput } from '@/components/StarRating'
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
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { listEntries } from '@/lib/api/entries'
import { entriesKey } from '@/lib/api/keys'
import { compareBacklog } from '@/lib/backlog'
import { useOnline } from '@/lib/online'
import { SOURCE_LABELS, statusLabel, typeLine } from '@/lib/labels'
import { pageCountOf, progressFromPages, progressFromPercent } from '@/lib/progress'
import type { EntryPatch } from '@/lib/status'
import { ENTRY_STATUSES, type EntryWithMedia } from '@/lib/types'
import { cn } from '@/lib/utils'
import { TvProgress } from './TvProgress'
import {
  useChangeStatus,
  useMoveInBacklog,
  useRefreshMetadata,
  useRemoveEntry,
  useUpdateEntry,
} from './useEntryMutations'

/**
 * Local edits for a field that saves later (on blur, or once complete). Resets when
 * the saved value changes underneath, e.g. a status change auto-filling a date.
 */
function useDraft(value: string) {
  const [draft, setDraft] = useState(value)
  const [synced, setSynced] = useState(value)
  if (value !== synced) {
    setSynced(value)
    setDraft(value)
  }
  return [draft, setDraft] as const
}

function parseWhole(text: string): number | null {
  if (!text.trim()) return null
  const value = Number(text)
  return Number.isFinite(value) ? value : null
}

export function EntryPage() {
  const { entryId } = useParams()
  const entries = useQuery({ queryKey: entriesKey, queryFn: listEntries })
  const entry = entries.data?.find(({ id }) => id === entryId)

  if (entries.isPending) {
    return (
      <div className="flex max-w-3xl flex-col gap-4">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  // A failed refresh with a cached library still shows the cached entry.
  if (entries.isError && !entries.data) {
    return (
      <LoadError
        message={
          entries.error instanceof Error ? entries.error.message : 'Could not load this item'
        }
        onRetry={() => void entries.refetch()}
      />
    )
  }

  if (!entries.data || !entry) {
    return (
      <section className="flex flex-col items-start gap-3">
        <BackLink />
        <p className="text-muted-foreground">This item isn't in your library.</p>
      </section>
    )
  }

  // Keyed by id so the drafts start fresh when moving between entries.
  // The whole backlog across types, for the entry's position and move to top/bottom.
  const backlog = entries.data.filter(({ status }) => status === 'backlog').sort(compareBacklog)

  return <EntryDetail key={entry.id} entry={entry} backlog={backlog} />
}

/** Where this entry was opened from: the library, or Up next (which passes its URL). */
function useOrigin(): { to: string; label: string } {
  const state = useLocation().state as { from?: unknown } | null
  return typeof state?.from === 'string'
    ? { to: state.from, label: 'Up next' }
    : { to: '/library', label: 'Library' }
}

function BackLink() {
  const navigate = useNavigate()
  const location = useLocation()
  const { to, label } = useOrigin()
  // Going back keeps the library's tab and filters; a direct visit has nowhere to go back to.
  const canGoBack = location.key !== 'default'

  return (
    <Button asChild variant="ghost" className="-ml-3 self-start px-3">
      <Link
        to={to}
        onClick={(event) => {
          if (!canGoBack) return
          event.preventDefault()
          void navigate(-1)
        }}
      >
        <ArrowLeft aria-hidden />
        {label}
      </Link>
    </Button>
  )
}

function EntryDetail({ entry, backlog }: { entry: EntryWithMedia; backlog: EntryWithMedia[] }) {
  const { media } = entry
  const navigate = useNavigate()
  const origin = useOrigin()
  const update = useUpdateEntry()
  const { changeStatus } = useChangeStatus()
  const { moveToTop, moveToBottom } = useMoveInBacklog()
  const rank = backlog.findIndex(({ id }) => id === entry.id)
  const refresh = useRefreshMetadata()
  const [confirmRemove, setConfirmRemove] = useState(false)
  const remove = useRemoveEntry({ onRemoved: () => void navigate(origin.to, { replace: true }) })
  // Writes need a connection. The fieldset disables every native control inside it;
  // the Radix select and the buttons outside it take the flag themselves.
  const offline = !useOnline()

  function save(patch: EntryPatch) {
    update.mutate({ id: entry.id, patch })
  }

  return (
    <section className="flex max-w-3xl flex-col gap-7 md:gap-9">
      <AccentPanel>
        <BackLink />
        <div className="flex gap-6 md:flex-col">
          <CoverImage
            title={media.title}
            url={media.cover_url}
            className="w-31 shrink-0 self-start shadow-[7px_7px_0_var(--brand-foreground)] md:w-44 lg:w-60 lg:shadow-[12px_12px_0_var(--brand-foreground)]"
          />
          <div className="flex min-w-0 flex-1 flex-col justify-end gap-1.5 md:gap-2 md:pt-2">
            <h1
              className={cn(
                'leading-none font-extrabold tracking-tighter break-words',
                media.title.length > 22 ? 'text-2xl lg:text-4xl' : 'text-4xl lg:text-5xl',
              )}
            >
              {media.title}
            </h1>
            <p className="text-sm">{typeLine(media)}</p>
            <StarRatingInput
              rating={entry.rating}
              onChange={(rating) => save({ rating })}
              disabled={offline}
            />
          </div>
        </div>
      </AccentPanel>

      {media.description && (
        <p className="line-clamp-6 leading-relaxed text-pretty">{media.description}</p>
      )}

      {/* min-w-0: a fieldset is at least as wide as its content by default. */}
      <fieldset disabled={offline} className="flex min-w-0 flex-col gap-7 md:gap-9">
        <div className="flex flex-col gap-2">
          <div role="group" aria-label="Status" className="flex flex-wrap gap-2">
            {ENTRY_STATUSES.map((value) => {
              const current = value === entry.status
              return (
                <Button
                  key={value}
                  variant={current ? 'default' : 'outline'}
                  className="px-3.5 text-[0.9375rem]"
                  aria-pressed={current}
                  onClick={() => changeStatus(entry, value)}
                >
                  {current && <Check aria-hidden />}
                  {statusLabel(value, media.type)}
                </Button>
              )
            })}
          </div>
          {rank !== -1 && (
            <div className="flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
              <span className="max-sm:w-full sm:mr-2">
                {rank + 1} of {backlog.length} in your backlog
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="max-sm:-ml-3"
                onClick={() => moveToTop(backlog, entry.id)}
                disabled={rank === 0}
              >
                <ArrowUpToLine aria-hidden />
                Move to top
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => moveToBottom(backlog, entry.id)}
                disabled={rank === backlog.length - 1}
              >
                <ArrowDownToLine aria-hidden />
                Move to bottom
              </Button>
            </div>
          )}
        </div>

        {media.type === 'tv' && <TvProgress entry={entry} onSave={save} />}
        {media.type === 'book' && <BookProgressFields entry={entry} onSave={save} />}

        <div className="grid grid-cols-2 gap-3 md:gap-4">
          <DateField
            id="started-on"
            label="Started"
            value={entry.started_on}
            onSave={(started_on) => save({ started_on })}
          />
          <DateField
            id="finished-on"
            label="Finished"
            value={entry.finished_on}
            onSave={(finished_on) => save({ finished_on })}
          />
        </div>

        <NotesField value={entry.notes} onSave={(notes) => save({ notes })} />
      </fieldset>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {media.source !== 'custom' && (
          <>
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2.5"
              onClick={() => refresh.mutate(entry)}
              disabled={offline || refresh.isPending}
            >
              <RefreshCw aria-hidden />
              {refresh.isPending ? 'Refreshing…' : 'Refresh metadata'}
            </Button>
            <span className="text-sm text-muted-foreground">
              {SOURCE_LABELS[media.source]}, updated{' '}
              {new Date(media.fetched_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}
            </span>
          </>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="ml-auto text-destructive hover:text-destructive"
          onClick={() => setConfirmRemove(true)}
          disabled={offline}
        >
          <Trash2 aria-hidden />
          Remove
        </Button>
      </div>

      <Dialog open={confirmRemove} onOpenChange={setConfirmRemove}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {media.title}?</DialogTitle>
            <DialogDescription>
              {media.source === 'custom'
                ? 'This deletes the custom item along with your rating, notes and dates.'
                : 'Your rating, notes and dates for it are deleted. You can add it again from Search.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setConfirmRemove(false)}
              disabled={remove.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => remove.mutate(entry)}
              disabled={remove.isPending}
            >
              {remove.isPending ? 'Removing…' : 'Remove'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}

/**
 * Saves as soon as the date is complete. A typed year passes through values like
 * 0002 and 0202 on its way to 2026, so years before 1900 count as unfinished.
 */
function DateField({
  id,
  label,
  value,
  onSave,
}: {
  id: string
  label: string
  value: string | null
  onSave: (value: string | null) => void
}) {
  const [draft, setDraft] = useDraft(value ?? '')

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.value
    setDraft(next)
    if (next === '') {
      if (value !== null) onSave(null)
    } else if (Number(next.slice(0, 4)) >= 1900 && next !== value) {
      onSave(next)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="date"
        value={draft}
        onChange={onChange}
        // Throw away an unfinished date rather than leaving it on screen unsaved.
        onBlur={() => setDraft(value ?? '')}
      />
    </div>
  )
}

function NotesField({ value, onSave }: { value: string; onSave: (value: string) => void }) {
  const [draft, setDraft] = useDraft(value)

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="notes">Notes</Label>
      <Textarea
        id="notes"
        rows={5}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          if (draft !== value) onSave(draft)
        }}
      />
    </div>
  )
}

function BookProgressFields({
  entry,
  onSave,
}: {
  entry: EntryWithMedia
  onSave: (patch: EntryPatch) => void
}) {
  const pageCount = pageCountOf(entry.media)
  const savedPages = entry.progress_pages?.toString() ?? ''
  const savedPercent = entry.progress_percent?.toString() ?? ''
  const [pages, setPages] = useDraft(savedPages)
  const [percent, setPercent] = useDraft(savedPercent)

  /** Only the field that was edited drives the save; leaving an untouched field does nothing. */
  function commit(draft: string, saved: string, derive: (value: number | null) => EntryPatch) {
    if (draft === saved) return
    const next = derive(parseWhole(draft))
    if (
      next.progress_pages !== entry.progress_pages ||
      next.progress_percent !== entry.progress_percent
    ) {
      onSave(next)
    } else {
      // Normalised back to what's saved, e.g. "12.0" or an out-of-range value.
      setPages(savedPages)
      setPercent(savedPercent)
    }
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-3 text-xl font-extrabold tracking-tight md:text-2xl">Progress</legend>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="progress-pages" className="font-normal text-muted-foreground">
            {pageCount ? `Page (of ${pageCount})` : 'Page'}
          </Label>
          <Input
            id="progress-pages"
            type="number"
            inputMode="numeric"
            min={0}
            max={pageCount ?? undefined}
            value={pages}
            onChange={(event) => setPages(event.target.value)}
            onBlur={() => commit(pages, savedPages, (value) => progressFromPages(value, pageCount))}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="progress-percent" className="font-normal text-muted-foreground">
            Percent
          </Label>
          <Input
            id="progress-percent"
            type="number"
            inputMode="numeric"
            min={0}
            max={100}
            value={percent}
            onChange={(event) => setPercent(event.target.value)}
            onBlur={() =>
              commit(percent, savedPercent, (value) => progressFromPercent(value, pageCount))
            }
          />
        </div>
      </div>
    </fieldset>
  )
}
