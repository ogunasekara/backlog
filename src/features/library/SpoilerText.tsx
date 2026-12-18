import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * An episode summary that stays blurred until tapped when it's past the viewer's
 * position. The blurred text is hidden from screen readers too, or they would read
 * the spoiler aloud.
 */
export function SpoilerText({
  text,
  hidden,
  onReveal,
  className,
}: {
  text: string
  hidden: boolean
  onReveal: () => void
  className?: string
}) {
  const body = cn('text-sm leading-relaxed text-pretty text-muted-foreground', className)
  if (!hidden) return <p className={body}>{text}</p>
  return (
    <div className="relative flex min-h-10 items-center">
      <p aria-hidden className={cn(body, 'pointer-events-none blur-sm select-none')}>
        {text}
      </p>
      <Button
        variant="secondary"
        size="sm"
        className="absolute inset-0 m-auto w-fit"
        onClick={onReveal}
      >
        Show summary
      </Button>
    </div>
  )
}
