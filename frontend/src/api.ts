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

const BASE = import.meta.env.VITE_API_URL ?? ''

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(BASE + path, {
      ...init,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...init?.headers },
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

export const api = {
  me: () => request<Me | undefined>('/api/auth/me'), // undefined = signed out (204)
  login: (email: string, password: string) =>
    request<Me>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),
  districts: () => request<District[]>('/api/districts'),
}

export const roleLabel: Record<Role, string> = {
  SuperAdmin: 'Super Admin',
  DistrictAdmin: 'District Admin',
}
