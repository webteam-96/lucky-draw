export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export type Role = 'SuperAdmin' | 'DistrictAdmin'
export type Me = { id: number; name: string; email: string; role: Role }
export type District = { id: number; code: string; name: string }
export type EventInfo = { id: number; districtId: number; districtCode: string; name: string; participants: number; remaining: number; drawKey: string }
export type Entry = { displayId: string; name: string }
export type ImportSkip = { row: number; name: string; reason: string }
export type ImportResult = { rowsRead: number; entries: number; sample: Entry[]; skipped: ImportSkip[]; saved: boolean }
export type Winner = { drawId: number; displayId: string; name: string; poolSize: number }
export type WinnerRow = { drawId: number; displayId: string; name: string; status: 'Confirmed' | 'Absent'; at: string }

const BASE = import.meta.env.VITE_API_URL ?? ''

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(BASE + path, {
      ...init,
      credentials: 'include',
      headers: typeof init?.body === 'string' ? { 'Content-Type': 'application/json' } : undefined,
    })
  } catch {
    throw new ApiError(0, "Can't reach the server. Check the internet connection and try again.")
  }
  if (!res.ok) {
    let message = `The server answered with an error (${res.status}). Try again.`
    try {
      const body = await res.json()
      if (typeof body?.error === 'string') message = body.error
    } catch { /* body was not JSON; keep the generic message */ }
    throw new ApiError(res.status, message)
  }
  return res.status === 204 ? (undefined as T) : res.json()
}

const q = (key?: string) => (key ? `?key=${encodeURIComponent(key)}` : '')

export const api = {
  me: () => request<Me | undefined>('/api/auth/me'), // undefined = signed out (204)
  login: (email: string, password: string) =>
    request<Me>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),
  districts: () => request<District[]>('/api/districts'),
  events: (districtId: number) => request<EventInfo[]>(`/api/districts/${districtId}/events`),
  event: (id: number, key?: string) => request<EventInfo>(`/api/events/${id}${q(key)}`),
  createEvent: (districtId: number, name: string) =>
    request<EventInfo>('/api/events', { method: 'POST', body: JSON.stringify({ districtId, name }) }),
  importFile: (eventId: number, file: File, dryRun: boolean) => {
    const body = new FormData()
    body.append('file', file)
    return request<ImportResult>(`/api/events/${eventId}/participants?dryRun=${dryRun}`, { method: 'POST', body })
  },
  pool: (eventId: number, key?: string) => request<Entry[]>(`/api/events/${eventId}/pool${q(key)}`),
  winners: (eventId: number, key?: string) => request<WinnerRow[]>(`/api/events/${eventId}/winners${q(key)}`),
  spin: (eventId: number, key?: string) => request<Winner>(`/api/events/${eventId}/draws${q(key)}`, { method: 'POST' }),
  clearWinners: (eventId: number) => request<void>(`/api/events/${eventId}/draws`, { method: 'DELETE' }),
  markAbsent: (drawId: number) => request<void>(`/api/draws/${drawId}/absent`, { method: 'POST' }),
}

export const roleLabel: Record<Role, string> = {
  SuperAdmin: 'Super Admin',
  DistrictAdmin: 'District Admin',
}
