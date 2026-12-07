import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useMe } from './useMe'

export function Centered({ children }: { children: ReactNode }) {
  return <div className="grid min-h-dvh place-items-center bg-royal p-6 text-center text-white">{children}</div>
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const me = useMe()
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
  if (!me.data) return <Navigate to="/login" replace />
  return children
}
