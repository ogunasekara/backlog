import type { Entry, Media, TvSeasonEpisode } from '@/lib/types'

/**
 * The last episode watched. Episode 0 means nothing from that season yet, so a new
 * entry's S1E0 reads as "not started".
 */
export type EpisodePointer = { season: number; episode: number }

export function pointerOf(entry: Pick<Entry, 'tv_season' | 'tv_episode'>): EpisodePointer {
  return { season: entry.tv_season, episode: entry.tv_episode }
}

/**
 * Episodes per season from the metadata, indexed by season number minus one. Null when
 * there's nothing usable (a custom show, or a catalog show with no episodes yet), in
 * which case the pointer just counts up with no seasons to roll over.
 */
export function seasonCountsOf(media: Pick<Media, 'details'>): number[] | null {
  const counts = media.details.season_episode_counts
  if (!Array.isArray(counts)) return null
  if (!counts.every((count) => typeof count === 'number' && Number.isInteger(count) && count >= 0))
    return null
  return counts.some((count) => count > 0) ? (counts as number[]) : null
}

/** The last season that has any episodes. Only call with counts from `seasonCountsOf`. */
function lastSeason(counts: number[]): number {
  for (let season = counts.length; season > 1; season--) {
    if (counts[season - 1]! > 0) return season
  }
  return 1
}

/**
 * Pulls a pointer back inside the known episodes, e.g. after a refresh shrinks a
 * season's count. A pointer past the end lands on the last episode.
 */
export function clampPointer(pointer: EpisodePointer, counts: number[] | null): EpisodePointer {
  const season = Math.max(1, pointer.season)
  const episode = Math.max(0, pointer.episode)
  if (!counts) return { season, episode }
  if (season > counts.length) {
    const last = lastSeason(counts)
    return { season: last, episode: counts[last - 1]! }
  }
  return { season, episode: Math.min(episode, counts[season - 1]!) }
}

/**
 * The episode after the pointer, rolling over to the next season that has episodes.
 * Null once the last episode is watched.
 */
export function nextEpisode(
  pointer: EpisodePointer,
  counts: number[] | null,
): EpisodePointer | null {
  const { season, episode } = clampPointer(pointer, counts)
  if (!counts || episode < counts[season - 1]!) return { season, episode: episode + 1 }
  for (let next = season + 1; next <= counts.length; next++) {
    if (counts[next - 1]! > 0) return { season: next, episode: 1 }
  }
  return null
}

/** A scheduled episode and its air date (`YYYY-MM-DD`), if TMDB has one. */
export type ScheduledEpisode = EpisodePointer & { airDate: string | null }

/**
 * What the metadata says about a show's episodes. TMDB lists a season's episodes before
 * they air, so `counts` alone would offer episodes that don't exist yet.
 */
export type TvShow = {
  /** Listed episodes per season; null when unknown (a custom show). */
  counts: number[] | null
  /** The latest aired episode. `undefined` when not recorded (custom shows, older rows). */
  lastAired: EpisodePointer | null | undefined
  nextAir: ScheduledEpisode | null | undefined
  /** No more episodes are coming. Assumed when not recorded, as before Phase 6. */
  ended: boolean
}

function readEpisode(value: unknown): EpisodePointer | null {
  if (typeof value !== 'object' || value === null) return null
  const { season, episode } = value as Record<string, unknown>
  return Number.isInteger(season) && Number.isInteger(episode)
    ? { season: season as number, episode: episode as number }
    : null
}

export function tvShowOf(media: Pick<Media, 'details'>): TvShow {
  const { last_aired, next_air, ended } = media.details
  const next = readEpisode(next_air)
  const airDate = (next_air as { air_date?: unknown } | null | undefined)?.air_date
  return {
    counts: seasonCountsOf(media),
    lastAired: last_aired === undefined ? undefined : readEpisode(last_aired),
    nextAir:
      next_air === undefined
        ? undefined
        : next && { ...next, airDate: typeof airDate === 'string' ? airDate : null },
    ended: typeof ended === 'boolean' ? ended : true,
  }
}

function compare(a: EpisodePointer, b: EpisodePointer): number {
  return a.season - b.season || a.episode - b.episode
}

/**
 * Whether an episode has aired. The next scheduled episode counts once its air date
 * arrives (local time), since the metadata is only as fresh as the last refresh.
 */
export function hasAired(episode: EpisodePointer, show: TvShow, today: string): boolean {
  const { lastAired, nextAir } = show
  if (lastAired === undefined && nextAir === undefined) return true
  if (lastAired && compare(episode, lastAired) <= 0) return true
  if (nextAir) {
    const order = compare(episode, nextAir)
    if (order < 0) return true
    return order === 0 && nextAir.airDate !== null && nextAir.airDate <= today
  }
  // Nothing scheduled: past the last aired episode, or nothing aired at all.
  return lastAired ? false : show.ended
}

export type Upcoming =
  /** The next episode, ready to watch. */
  | { kind: 'next'; episode: EpisodePointer }
  /** The next episode hasn't aired; `airDate` when it's scheduled. */
  | { kind: 'unaired'; episode: EpisodePointer; airDate: string | null }
  /** Every listed episode watched, but the show isn't over. */
  | { kind: 'caught_up' }
  /** Every episode watched and the show has ended: time to mark it Completed. */
  | { kind: 'finished' }

export function upcoming(pointer: EpisodePointer, show: TvShow, today: string): Upcoming {
  const next = nextEpisode(pointer, show.counts)
  const { nextAir } = show
  if (next) {
    if (hasAired(next, show, today)) return { kind: 'next', episode: next }
    const scheduled = nextAir && compare(next, nextAir) === 0
    return { kind: 'unaired', episode: next, airDate: scheduled ? nextAir.airDate : null }
  }
  // Past the listed episodes; a scheduled one may not be listed yet.
  if (nextAir && compare(nextAir, pointer) > 0) {
    const { season, episode, airDate } = nextAir
    return { kind: 'unaired', episode: { season, episode }, airDate }
  }
  return show.ended ? { kind: 'finished' } : { kind: 'caught_up' }
}

/** Whether a manually entered position fits the known seasons and episodes. */
export function isValidPointer(pointer: EpisodePointer, counts: number[] | null): boolean {
  const { season, episode } = pointer
  if (!Number.isInteger(season) || !Number.isInteger(episode)) return false
  if (season < 1 || episode < 0) return false
  if (!counts) return true
  return season <= counts.length && episode <= counts[season - 1]!
}

export function formatEpisode({ season, episode }: EpisodePointer): string {
  return `S${season} E${episode}`
}

/** Where someone is in a show, and the season the UI should draw. */
export type TvState = {
  show: TvShow
  /** The last episode watched, clamped to the known seasons. */
  pointer: EpisodePointer
  next: Upcoming
  started: boolean
  /**
   * The pointer's season, or the next one once that's finished and more can be watched:
   * at S1's finale, what matters is S2 at zero. `total` is null for a custom show.
   */
  season: { number: number; watched: number; total: number | null }
  /** Aired episodes of that season still to watch; null when the count is unknown. */
  left: number | null
}

export function tvStateOf(
  entry: Pick<Entry, 'tv_season' | 'tv_episode'> & { media: Pick<Media, 'details'> },
  today: string,
): TvState {
  const show = tvShowOf(entry.media)
  // A refresh can shrink a season under the pointer; show and step from the clamped
  // position, and let the next save write it.
  const pointer = clampPointer(pointerOf(entry), show.counts)
  const next = upcoming(pointer, show, today)
  const number = next.kind === 'next' ? next.episode.season : pointer.season
  const watched = number === pointer.season ? pointer.episode : 0
  const total = show.counts?.[number - 1] ?? null

  let left: number | null = null
  if (total !== null) {
    left = 0
    for (let episode = watched + 1; episode <= total; episode++) {
      if (hasAired({ season: number, episode }, show, today)) left++
    }
  }

  return {
    show,
    pointer,
    next,
    started: pointer.season > 1 || pointer.episode > 0,
    season: { number, watched, total },
    left,
  }
}

/** The show has ended and this is its last episode. */
export function isFinale(episode: EpisodePointer, show: TvShow, today: string): boolean {
  return upcoming(episode, show, today).kind === 'finished'
}

/** The seasons that have episodes, in order. Empty when the counts are unknown. */
export function seasonsOf(counts: number[] | null): number[] {
  if (!counts) return []
  return counts.flatMap((count, i) => (count > 0 ? [i + 1] : []))
}

/**
 * How many episodes come up to and including this one, across seasons. S2E0 and the
 * last episode of S1 share an index: both mean "S1 finished, nothing of S2 yet".
 */
function indexOf({ season, episode }: EpisodePointer, counts: number[]): number {
  let index = episode
  for (let s = 1; s < season; s++) index += counts[s - 1] ?? 0
  return index
}

/** The episode at an index from `indexOf`. Only call with 1 up to the total. */
function episodeAt(index: number, counts: number[]): EpisodePointer {
  let left = index
  for (let s = 1; s <= counts.length; s++) {
    const count = counts[s - 1]!
    if (left <= count) return { season: s, episode: left }
    left -= count
  }
  throw new RangeError(`No episode at index ${index}`)
}

/** Episodes from `first` to `last`, inclusive, in viewing order. */
export type EpisodeRange = { first: EpisodePointer; last: EpisodePointer; count: number }

function rangeOf(from: number, to: number, counts: number[]): EpisodeRange {
  return { first: episodeAt(from, counts), last: episodeAt(to, counts), count: to - from + 1 }
}

/**
 * What choosing an episode in the list does to the pointer. `to` is the new pointer.
 * - `rewind`: an earlier episode becomes the last watched; `unwatched` are the ones after it.
 * - `unwatch`: the last watched episode is marked not watched.
 * - `watch`: the next episode, as the main button.
 * - `watch_through`: a later episode, which also marks `skipped` as watched.
 * Null for an episode that hasn't aired (or isn't listed), and for a custom show.
 */
export type EpisodeAction =
  | { kind: 'rewind'; to: EpisodePointer; unwatched: EpisodeRange }
  | { kind: 'unwatch'; to: EpisodePointer }
  | { kind: 'watch'; to: EpisodePointer }
  | { kind: 'watch_through'; to: EpisodePointer; skipped: EpisodeRange }

/** `pointer` must already be clamped, as `tvStateOf` gives it. */
export function episodeAction(
  target: EpisodePointer,
  pointer: EpisodePointer,
  show: TvShow,
  today: string,
): EpisodeAction | null {
  const { counts } = show
  if (!counts || !isValidPointer(target, counts) || target.episode < 1) return null
  if (!hasAired(target, show, today)) return null

  const t = indexOf(target, counts)
  const p = indexOf(pointer, counts)
  if (t < p) return { kind: 'rewind', to: target, unwatched: rangeOf(t + 1, p, counts) }
  if (t === p)
    return { kind: 'unwatch', to: { season: target.season, episode: target.episode - 1 } }
  if (t === p + 1) return { kind: 'watch', to: target }
  return { kind: 'watch_through', to: target, skipped: rangeOf(p + 1, t - 1, counts) }
}

/** Whether an episode is watched, given the pointer. Needs known counts. */
export function isWatched(
  target: EpisodePointer,
  pointer: EpisodePointer,
  counts: number[],
): boolean {
  return indexOf(target, counts) <= indexOf(pointer, counts)
}

/**
 * A season's episodes for the list: one per episode the library's counts know of, with
 * the name and summary from the fetched listing where it has them. The counts decide
 * which episodes exist, so the list agrees with the strip and the pointer rules even
 * when the listing is fresher or staler than the saved metadata.
 */
export function seasonEpisodes(
  season: number,
  counts: number[] | null,
  listing: TvSeasonEpisode[] | undefined,
): TvSeasonEpisode[] {
  const total = counts?.[season - 1] ?? 0
  const byNumber = new Map(listing?.map((episode) => [episode.episode, episode]))
  return Array.from(
    { length: total },
    (_, i) =>
      byNumber.get(i + 1) ?? {
        episode: i + 1,
        name: null,
        overview: null,
        air_date: null,
        runtime_minutes: null,
      },
  )
}
