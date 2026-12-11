import { useState, type FormEvent } from 'react'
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
import { pageCountOf, progressFromPages, progressFromPercent } from '@/lib/progress'
import type { EntryWithMedia } from '@/lib/types'
import { useChangeStatus, useUndoableUpdate } from './useEntryMutations'

type Props = { entry: EntryWithMedia; open: boolean; onOpenChange: (open: boolean) => void }

/** Logs the current page without opening the book's screen. */
export function BookProgressDialog({ entry, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* Mounted only while open, so the field starts from the current progress. */}
        {open && <ProgressForm entry={entry} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function ProgressForm({ entry, onClose }: { entry: EntryWithMedia; onClose: () => void }) {
  const { title } = entry.media
  const pageCount = pageCountOf(entry.media)
  // A book tracked by percent with no page count can't be converted, so keep its unit.
  const byPercent =
    pageCount === null && entry.progress_pages === null && entry.progress_percent !== null
  const [value, setValue] = useState(
    String((byPercent ? entry.progress_percent : entry.progress_pages) ?? ''),
  )
  const apply = useUndoableUpdate()
  const { changeStatus } = useChangeStatus()

  function submit(event: FormEvent) {
    event.preventDefault()
    const number = value.trim() === '' ? null : Number(value)
    const next = byPercent
      ? progressFromPercent(number, pageCount)
      : progressFromPages(number, pageCount)
    if (
      next.progress_pages !== entry.progress_pages ||
      next.progress_percent !== entry.progress_percent
    ) {
      apply(entry, next, `${title}: progress saved`)
    }
    onClose()
  }

  const unit = byPercent ? 'Percent' : pageCount ? `Page (of ${pageCount})` : 'Page'
  const max = byPercent ? 100 : (pageCount ?? undefined)

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>How far have you read?</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-2">
        <Label htmlFor="book-progress">{unit}</Label>
        <Input
          id="book-progress"
          type="number"
          inputMode="numeric"
          min={0}
          max={max}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onFocus={(event) => event.target.select()}
        />
      </div>
      <DialogFooter>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            changeStatus(entry, 'completed')
            onClose()
          }}
        >
          I finished it
        </Button>
        <Button type="submit">Save</Button>
      </DialogFooter>
    </form>
  )
}
