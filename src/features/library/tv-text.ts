import { formatDate } from '@/lib/dates'
import { formatEpisode, type Upcoming } from '@/lib/tv'

/** Why there's no next episode to watch right now. */
export function upcomingText(next: Exclude<Upcoming, { kind: 'next' }>, started: boolean): string {
  switch (next.kind) {
    case 'unaired':
      return next.airDate
        ? `${formatEpisode(next.episode)} airs ${formatDate(next.airDate)}`
        : `${formatEpisode(next.episode)} hasn’t aired yet`
    case 'caught_up':
      return started ? 'You’re caught up' : 'No episodes have aired yet'
    case 'finished':
      return 'You’ve watched every episode'
  }
}
