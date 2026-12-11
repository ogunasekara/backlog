import { onlineManager } from '@tanstack/react-query'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as entriesApi from '@/lib/api/entries'
import * as searchApi from '@/lib/api/search'
import type { EntryWithMedia } from '@/lib/types'
import { makeEntry } from '@/test/fixtures'
import { renderWithProviders } from '@/test/render'
import { UpNextPage } from './UpNextPage'

vi.mock('@/lib/api/entries', () => ({
  listEntries: vi.fn(),
  updateEntry: vi.fn(),
  setBacklogPositions: vi.fn(),
  nextBacklogPosition: vi.fn(),
}))
vi.mock('@/lib/api/search')

const toasts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }))
vi.mock('sonner', () => ({ toast: toasts }))

const TODAY = '2026-11-04'

const game = makeEntry(
  { id: 'game', status: 'backlog', backlog_position: 'a0' },
  { type: 'game', title: 'Outer Wilds', year: 2019 },
)
const book = makeEntry(
  { id: 'book', status: 'backlog', backlog_position: 'a1' },
  { type: 'book', title: 'Station Eleven' },
)
const movie = makeEntry(
  { id: 'movie', status: 'backlog', backlog_position: 'a2' },
  { type: 'movie', title: 'Perfect Days' },
)
const show = makeEntry(
  {
    id: 'show',
    status: 'in_progress',
    tv_season: 2,
    tv_episode: 1,
    updated_at: '2026-11-03T00:00:00Z',
  },
  { type: 'tv', title: 'Andor', details: { season_episode_counts: [2, 3] } },
)
const reading = makeEntry(
  { id: 'reading', status: 'in_progress', updated_at: '2026-11-02T00:00:00Z' },
  { type: 'book', title: 'Piranesi', details: { page_count: 200 } },
)
const playing = makeEntry(
  {
    id: 'playing',
    status: 'in_progress',
    started_on: '2026-10-22',
    updated_at: '2026-11-01T00:00:00Z',
  },
  { type: 'game', title: 'Hollow Knight' },
)
const done = makeEntry({ id: 'done', status: 'completed' }, { title: 'Arrival' })

let rows: EntryWithMedia[]

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 4, 12))
  rows = [movie, done, playing, game, reading, show, book]
  vi.mocked(entriesApi.listEntries).mockImplementation(async () => rows)
  vi.mocked(entriesApi.updateEntry).mockImplementation(async (id, patch) => {
    rows = rows.map((row) =>
      row.id === id ? { ...row, ...patch, updated_at: '2026-11-04T12:00:00Z' } : row,
    )
    return rows.find((row) => row.id === id)!
  })
})

afterEach(() => {
  vi.useRealTimers()
})

async function open(route = '/') {
  const user = userEvent.setup()
  renderWithProviders(<UpNextPage />, { route })
  await screen.findByRole('tab', { name: 'All' })
  await waitFor(() => expect(document.querySelector('[data-slot=skeleton]')).toBeNull())
  return user
}

const region = (name: string) => screen.getByRole('region', { name })
const titlesIn = (name: string) =>
  within(region(name))
    .getAllByRole('link')
    .map((link) => link.querySelector('p')?.textContent)

describe('UpNextPage', () => {
  it('leads with the top of the backlog and lists the rest from 2', async () => {
    await open()
    expect(screen.getByRole('link', { name: 'Outer Wilds' })).toHaveAttribute(
      'href',
      '/library/game',
    )
    expect(titlesIn('Then')).toEqual(['Station Eleven', 'Perfect Days'])
    expect(region('Then')).toHaveTextContent('3 in your backlog')
    expect(region('Then')).toHaveTextContent(/2.*Station Eleven.*3.*Perfect Days/)
    expect(screen.queryByText('Arrival')).not.toBeInTheDocument()
  })

  it('starts the top entry, which moves the next one up', async () => {
    const user = await open()
    await user.click(screen.getByRole('button', { name: 'Start playing' }))

    expect(entriesApi.updateEntry).toHaveBeenCalledWith('game', {
      status: 'in_progress',
      backlog_position: null,
      started_on: TODAY,
    })
    expect(await screen.findByRole('button', { name: 'Start reading' })).toBeInTheDocument()
    expect(titlesIn('In progress')[0]).toBe('Outer Wilds')
  })

  it('filters every section by type', async () => {
    const user = await open()
    await user.click(screen.getByRole('tab', { name: 'Books' }))

    expect(screen.getByRole('link', { name: 'Station Eleven' })).toBeInTheDocument()
    expect(titlesIn('In progress')).toEqual(['Piranesi'])
    expect(screen.queryByRole('region', { name: 'Then' })).not.toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/?type=book')
    expect(screen.getByRole('link', { name: 'Add' })).toHaveAttribute('href', '/search?type=book')
  })

  it("drops a sign-in redirect's one-time code from the URL when filtering", async () => {
    const user = await open('/?code=abc')
    await user.click(screen.getByRole('tab', { name: 'Books' }))
    expect(screen.getByTestId('location')).not.toHaveTextContent('code')
  })

  it('logs an episode in one tap, keeps the rows in place, and can undo', async () => {
    rows = rows.map((row) =>
      row.id === 'show' ? { ...row, updated_at: '2026-10-01T00:00:00Z' } : row,
    )
    const user = await open()
    expect(titlesIn('In progress')).toEqual(['Piranesi', 'Hollow Knight', 'Andor'])
    expect(region('In progress')).toHaveTextContent('S2 E1, 2 left')

    await user.click(screen.getByRole('button', { name: 'Watched episode 2: Andor' }))
    expect(entriesApi.updateEntry).toHaveBeenCalledWith('show', { tv_season: 2, tv_episode: 2 })
    await waitFor(() => expect(toasts.success).toHaveBeenCalled())
    expect(region('In progress')).toHaveTextContent('S2 E2, 1 left')
    // It's now the last updated, but moving it would put another row under the next tap.
    expect(titlesIn('In progress')).toEqual(['Piranesi', 'Hollow Knight', 'Andor'])

    const { action } = toasts.success.mock.calls[0]![1]
    act(() => action.onClick())
    await waitFor(() =>
      expect(entriesApi.updateEntry).toHaveBeenLastCalledWith('show', {
        tv_season: 2,
        tv_episode: 1,
      }),
    )
  })

  it('offers to complete a show after its finale', async () => {
    rows = [{ ...show, tv_episode: 2 }]
    const user = await open()
    await user.click(screen.getByRole('button', { name: 'Watched episode 3: Andor' }))

    const dialog = await screen.findByRole('dialog', { name: 'That was the last episode' })
    await user.click(within(dialog).getByRole('button', { name: 'Mark completed' }))
    await waitFor(() =>
      expect(entriesApi.updateEntry).toHaveBeenLastCalledWith('show', {
        status: 'completed',
        finished_on: TODAY,
      }),
    )
  })

  it('refreshes a show with nothing left to watch, but only when its data is old', async () => {
    const airing = {
      season_episode_counts: [3],
      last_aired: { season: 1, episode: 2 },
      next_air: null,
      ended: false,
    }
    const stuck = (id: string, fetched_at: string) =>
      makeEntry(
        { id, status: 'in_progress', tv_season: 1, tv_episode: 2 },
        { type: 'tv', title: id, external_id: id, details: airing, fetched_at },
      )
    rows = [stuck('old', '2026-11-01T00:00:00Z'), stuck('fresh', new Date().toISOString())]
    vi.mocked(searchApi.fetchMediaDetails).mockResolvedValue({
      ...rows[0]!.media,
      fetched_at: new Date().toISOString(),
      details: { ...airing, last_aired: { season: 1, episode: 3 } },
    })
    await open()

    expect(await screen.findByRole('button', { name: 'Watched episode 3: old' })).toBeVisible()
    expect(searchApi.fetchMediaDetails).toHaveBeenCalledTimes(1)
    expect(searchApi.fetchMediaDetails).toHaveBeenCalledWith('tmdb', 'old', 'tv')
  })

  it('updates a book from its dialog', async () => {
    const user = await open()
    await user.click(screen.getByRole('button', { name: 'Update page: Piranesi' }))
    const dialog = await screen.findByRole('dialog', { name: 'Piranesi' })
    await user.type(within(dialog).getByLabelText('Page (of 200)'), '50')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(entriesApi.updateEntry).toHaveBeenCalledWith('reading', {
      progress_pages: 50,
      progress_percent: 25,
    })
    expect(await screen.findByText('Page 50 of 200')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('completes a game in one tap', async () => {
    const user = await open()
    await user.click(screen.getByRole('button', { name: 'Mark completed: Hollow Knight' }))
    expect(entriesApi.updateEntry).toHaveBeenCalledWith('playing', {
      status: 'completed',
      finished_on: TODAY,
    })
  })

  it('shows three in progress until asked for the rest', async () => {
    rows = [...rows, makeEntry({ id: 'fourth', status: 'in_progress' }, { title: 'Fourth' })]
    const user = await open()
    expect(titlesIn('In progress')).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: 'Show all 4' }))
    expect(titlesIn('In progress')).toHaveLength(4)
  })

  it('says when the backlog is empty, and where to find something', async () => {
    rows = [done]
    await open()
    expect(screen.getByText('Your backlog is empty')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Find something to add' })).toHaveAttribute(
      'href',
      '/search',
    )
  })

  it('is read-only offline', async () => {
    await open()
    act(() => onlineManager.setOnline(false))

    expect(screen.getByRole('button', { name: 'Start playing' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Watched episode 2: Andor' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: /^Reorder/ })).not.toBeInTheDocument()
    expect(titlesIn('Then')).toEqual(['Station Eleven', 'Perfect Days'])
  })
})
