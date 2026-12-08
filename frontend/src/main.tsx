import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { ApiError } from './api'
import { RequireAuth } from './auth'
import './index.css'
import Dashboard from './pages/Dashboard'
import Draw from './pages/Draw'
import Login from './pages/Login'
import Upload from './pages/Upload'
import Winners from './pages/Winners'

const queryClient = new QueryClient({
  // A session that expires mid-use (401 on any call) sends the user back to sign-in.
  queryCache: new QueryCache({
    onError: (e) => {
      if (e instanceof ApiError && e.status === 401) queryClient.setQueryData(['me'], null)
    },
  }),
  // A 4xx won't change on retry (wrong link, no access), so only network and server errors are retried.
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: (n, e) => n < 3 && !(e instanceof ApiError && e.status >= 400 && e.status < 500) } },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<RequireAuth><Dashboard /></RequireAuth>} />
          <Route path="/events/:id/upload" element={<RequireAuth><Upload /></RequireAuth>} />
          <Route path="/events/:id/draw" element={<RequireAuth><Draw /></RequireAuth>} />
          <Route path="/events/:id/winners" element={<RequireAuth><Winners /></RequireAuth>} />
          <Route path="/draw/:id/:key" element={<Draw />} /> {/* public: the secret key is the permission */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
