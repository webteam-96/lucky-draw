import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useMe } from './useMe'

export function Centered({ children }: { children: ReactNode }) {
  return <div className="grid min-h-dvh place-items-center bg-royal p-6 text-center text-white">{children}</div>
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const me = useMe()
  const location = useLocation()
  if (me.isPending) return <Centered><p className="text-lg">Checking your sign-in…</p></Centered>
  if (me.isError)
    return (
      <Centered>
        <div className="max-w-sm space-y-4">
          <p className="text-lg">{me.error.message}</p>
          <button className="btn-gold" onClick={() => me.refetch()}>Try again</button>
        </div>
      </Centered>
    )
  // Remember the page, so sign-in brings you back to it (e.g. a shared draw link).
  if (!me.data) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return children
}
