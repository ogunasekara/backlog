import { Button } from '@/components/ui/button'
import { formatEpisode, seasonEpisodes, type EpisodePointer, type TvShow } from '@/lib/tv'
import type { Media } from '@/lib/types'
import { SpoilerText } from './SpoilerText'
import { episodeMeta, episodeTitle } from './tv-text'
import { useSeasonEpisodes } from './useSeasonEpisodes'

/** The next episode to watch, with its name and summary once they load. */
export function UpNextCard({
  media,
  show,
  episode,
  revealed,
  onReveal,
  onWatched,
}: {
  media: Media
  show: TvShow
  episode: EpisodePointer
  revealed: boolean
  onReveal: () => void
  onWatched: () => void
}) {
  const { data } = useSeasonEpisodes(media, episode.season)
  const listed = seasonEpisodes(episode.season, show.counts, data?.episodes)[episode.episode - 1]
  const meta = listed && episodeMeta(listed, true)

  return (
    <div className="flex flex-col gap-2 rounded-xl border bg-card p-4">
      <p className="text-xs font-bold tracking-widest text-muted-foreground uppercase">
        Up next · {formatEpisode(episode)}
      </p>
      {listed?.name && (
        <h3 className="text-lg leading-snug font-bold tracking-tight">{episodeTitle(listed)}</h3>
      )}
      {listed?.overview && (
        <SpoilerText text={listed.overview} hidden={!revealed} onReveal={onReveal} />
      )}
      {meta && <p className="text-sm text-muted-foreground">{meta}</p>}
      <Button size="lg" className="mt-1" onClick={onWatched}>
        Watched episode {episode.episode}
      </Button>
    </div>
  )
}
