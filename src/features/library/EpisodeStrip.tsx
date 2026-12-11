import { cn } from '@/lib/utils'

/** Past this many, the cells are too thin to read and a plain bar does the job. */
const MAX_CELLS = 26

/** A season as one cell per episode: watched, next (amber), then the rest. */
export function EpisodeStrip({
  watched,
  total,
  available,
}: {
  watched: number
  total: number
  /** How many of the remaining episodes have aired; the others are drawn as outlines. */
  available: number
}) {
  const label = `${watched} of ${total} episodes watched`
  if (total > MAX_CELLS) {
    return (
      <div role="img" aria-label={label} className="h-3 overflow-hidden rounded-full bg-border">
        <div
          className="h-full bg-foreground"
          style={{ width: `${(Math.min(watched, total) / total) * 100}%` }}
        />
      </div>
    )
  }
  return (
    <div role="img" aria-label={label} className="flex gap-1">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn(
            'h-7 max-w-20 min-w-0 flex-1 rounded-sm md:h-10',
            i < watched && 'bg-foreground',
            i === watched && available > 0 && 'bg-brand',
            i > watched && i < watched + available && 'bg-border',
            i >= watched + available && i >= watched && 'border border-border',
          )}
        />
      ))}
    </div>
  )
}
