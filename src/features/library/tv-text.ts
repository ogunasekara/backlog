import { formatDate } from '@/lib/dates'
import {
  formatEpisode,
  type EpisodeAction,
  type EpisodePointer,
  type EpisodeRange,
  type Upcoming,
} from '@/lib/tv'
import type { TvSeasonEpisode } from '@/lib/types'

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

/** The name TMDB gives an episode, or "Episode N" until it has one. */
export function episodeTitle({ episode, name }: Pick<TvSeasonEpisode, 'episode' | 'name'>): string {
  return name ?? `Episode ${episode}`
}

/** "52 min · Aired Nov 5, 2026", or "Airs Nov 5, 2026" for one still to come. */
export function episodeMeta(episode: TvSeasonEpisode, aired: boolean): string {
  const date = episode.air_date && `${aired ? 'Aired' : 'Airs'} ${formatDate(episode.air_date)}`
  const runtime = aired && episode.runtime_minutes ? `${episode.runtime_minutes} min` : null
  return [runtime, date || (aired ? null : 'Not aired yet')].filter(Boolean).join(' · ')
}

function rangeText({ first, last, count }: EpisodeRange): string {
  return count === 1 ? formatEpisode(first) : `${formatEpisode(first)} to ${formatEpisode(last)}`
}

/** The button for an episode in the list, and what else it changes. */
export function actionText(action: EpisodeAction): { label: string; note: string | null } {
  switch (action.kind) {
    case 'rewind':
      return {
        label: 'Make this my last watched',
        note: `${rangeText(action.unwatched)} ${action.unwatched.count === 1 ? 'goes' : 'go'} back to unwatched.`,
      }
    case 'unwatch':
      return { label: 'Mark as not watched', note: null }
    case 'watch':
      return { label: 'Mark watched', note: null }
    case 'watch_through':
      return {
        label: 'Mark watched up to here',
        note: `Also marks ${rangeText(action.skipped)} as watched.`,
      }
  }
}

/** The toast after a change from the list. */
export function actionToast(action: EpisodeAction): string {
  switch (action.kind) {
    case 'rewind':
      return `Last watched is now ${formatEpisode(action.to)}`
    case 'unwatch':
      return `Marked ${formatEpisode({ ...action.to, episode: action.to.episode + 1 })} not watched`
    case 'watch':
      return `Watched ${formatEpisode(action.to)}`
    case 'watch_through':
      return `Watched up to ${formatEpisode(action.to)}`
  }
}

/** Identifies an episode among the summaries revealed this visit. */
export const spoilerKey = ({ season, episode }: EpisodePointer) => `${season}:${episode}`
