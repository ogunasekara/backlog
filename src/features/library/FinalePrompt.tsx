import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { EntryWithMedia } from '@/lib/types'
import { useChangeStatus } from './useEntryMutations'

/** Offered after the last episode of a show that has ended. */
export function FinalePrompt({
  entry,
  open,
  onClose,
}: {
  entry: EntryWithMedia
  open: boolean
  onClose: () => void
}) {
  const { changeStatus } = useChangeStatus()
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>That was the last episode</DialogTitle>
          <DialogDescription>Mark {entry.media.title} as Completed?</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Not now
          </Button>
          <Button
            onClick={() => {
              changeStatus(entry, 'completed')
              onClose()
            }}
          >
            Mark completed
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
