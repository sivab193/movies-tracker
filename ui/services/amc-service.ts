import { auth } from "@/lib/firebase"

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "/api"

export type AMCTicketPrice = {
  type?: string
  priceCents: number
  taxCents?: number | null
  currency: "USD"
}

export type AMCShowtime = {
  id: string
  movieId?: number | string
  movieName?: string
  moviePosterUrl?: string | null
  runTime?: number | null
  mpaaRating?: string | null
  genre?: string | null
  showDateTimeLocal?: string
  showDateTimeUtc?: string
  lastUpdatedDateUtc?: string
  premiumFormat?: string | null
  attributes: Array<{ code?: string; name?: string }>
  languages: { spoken?: string | null; dubbedOver?: string | null; subtitle?: string | null }
  ticketPrices: AMCTicketPrice[]
  estimatedFees: AMCTicketPrice[]
  isSoldOut: boolean
  isAlmostSoldOut: boolean
  isCanceled: boolean
  isDiscountMatineePriced: boolean
  discountMatineeMessage?: string
  purchaseUrl?: string
}

export type AMCTheatre = {
  id: number | string
  name?: string
  slug?: string
  location?: { address?: string; city?: string; state?: string; postalCode?: string; lat?: number; lon?: number }
  websiteUrl?: string
}

export type AMCShowtimeGroup = {
  theatre: AMCTheatre
  distanceMiles: number | null
  showtimes: AMCShowtime[]
}

export type AMCShowtimesResponse = {
  groups: AMCShowtimeGroup[]
  matched?: boolean
  radiusMiles?: number
  fetchedAtUtc?: string
  stale?: boolean
  attribution: string
}

export type ShowtimeQuery = { lat: number; lon: number; date: string; movieId?: string; radius?: number }

export async function getAMCShowtimes(query: ShowtimeQuery): Promise<AMCShowtimesResponse> {
  const token = await auth?.currentUser?.getIdToken()
  if (!token) throw new Error("Sign in to see AMC showtimes")
  const params = new URLSearchParams({ lat: String(query.lat), lon: String(query.lon), date: query.date })
  if (query.radius != null) params.set("radius", String(query.radius))
  const path = query.movieId
    ? `/movies/${encodeURIComponent(query.movieId)}/showtimes`
    : "/amc/showtimes/near"
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  } catch {
    throw new Error("AMC showtimes are unavailable")
  }
  // The API should always answer JSON, but never surface a raw parse error
  // (e.g. an HTML error page) to the user if it does not.
  let data: AMCShowtimesResponse & { error?: string } | null = null
  try {
    data = (await response.json()) as AMCShowtimesResponse & { error?: string }
  } catch {
    data = null
  }
  if (!response.ok) throw new Error(data?.error || "AMC showtimes are unavailable")
  if (!data) throw new Error("AMC showtimes are unavailable")
  return data
}

export type AMCTheatresResponse = {
  items: AMCTheatre[]
  fetchedAtUtc?: string
  stale?: boolean
  attribution: string
}

export async function getAMCTheatres(params: { q?: string; city?: string; state?: string }): Promise<AMCTheatre[]> {
  const token = await auth?.currentUser?.getIdToken()
  if (!token) throw new Error("Sign in to see AMC showtimes")
  const search = new URLSearchParams()
  if (params.q) search.set("q", params.q)
  if (params.city) search.set("city", params.city)
  if (params.state) search.set("state", params.state)
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}/amc/theatres?${search.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  } catch {
    throw new Error("AMC theatres are unavailable")
  }
  let data: AMCTheatresResponse & { error?: string } | null = null
  try {
    data = (await response.json()) as AMCTheatresResponse & { error?: string }
  } catch {
    data = null
  }
  if (!response.ok) throw new Error(data?.error || "AMC theatres are unavailable")
  if (!data) throw new Error("AMC theatres are unavailable")
  return data.items || []
}
