/**
 * POST /episodes  { externalId: string, season: number }
 * One season of a TMDB show: each episode's name, summary, air date and runtime.
 * Read-only: nothing is saved, so this needs no service role.
 * Requires a valid Supabase JWT (the platform verifies it before this runs).
 */
import { errorResponse, json, preflight } from '../_shared/http-response.ts'
import { tvSeason } from '../_shared/tmdb.ts'

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return preflight()
  if (request.method !== 'POST') return errorResponse('Use POST', 405)

  let body: { externalId?: unknown; season?: unknown }
  try {
    body = await request.json()
  } catch {
    return errorResponse('Body must be JSON', 400)
  }

  const externalId = typeof body.externalId === 'string' ? body.externalId.trim() : ''
  if (!externalId) return errorResponse('`externalId` is required', 400)
  const season = body.season
  if (typeof season !== 'number' || !Number.isInteger(season) || season < 1) {
    return errorResponse('`season` must be a whole number of 1 or more', 400)
  }

  const key = Deno.env.get('TMDB_KEY')
  if (!key) return errorResponse('TMDB is not configured (TMDB_KEY)', 500)

  try {
    return json(await tvSeason(key, externalId, season))
  } catch (err) {
    return errorResponse(err instanceof Error ? err.message : 'Lookup failed', 502)
  }
})
