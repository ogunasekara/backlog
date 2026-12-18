import { useQuery } from '@tanstack/react-query'
import { episodesKey } from '@/lib/api/keys'
import { fetchSeasonEpisodes } from '@/lib/api/search'
import type { Media } from '@/lib/types'

/** Episode listings change rarely; a day keeps season switching from refetching. */
const STALE_TIME = 1000 * 60 * 60 * 24

/**
 * One season's names and summaries, for TMDB shows only. Not saved for offline use
 * (only the library is), so offline it stays empty and the section falls back to
 * numbers and the Set position dialog.
 */
export function useSeasonEpisodes(media: Pick<Media, 'source' | 'external_id'>, season: number) {
  const externalId = media.source === 'tmdb' ? media.external_id : null
  return useQuery({
    queryKey: episodesKey(externalId ?? '', season),
    queryFn: () => fetchSeasonEpisodes(externalId!, season),
    enabled: externalId !== null && season >= 1,
    staleTime: STALE_TIME,
  })
}
