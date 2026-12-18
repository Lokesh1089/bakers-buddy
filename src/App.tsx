import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import { supabase, supabaseConfigured } from './lib/supabase'

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const handleSignedIn = (event: Event) => {
      const detail = (event as CustomEvent<{ session: Session | null }>).detail
      if (detail.session) setSession(detail.session)
    }
    if (!supabaseConfigured) { setLoading(false); return }
    window.addEventListener('bakersbuddy:signed-in', handleSignedIn)
    void supabase.auth.getSession().then(({ data }) => {
      const metadata = data.session?.user.user_metadata as { business_name?: unknown } | undefined
      if (typeof metadata?.business_name === 'string' && metadata.business_name.trim()) {
        sessionStorage.setItem('bakersbuddy-shop-name', metadata.business_name.trim())
      }
      setSession(data.session)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      const metadata = nextSession?.user.user_metadata as { business_name?: unknown } | undefined
      if (typeof metadata?.business_name === 'string' && metadata.business_name.trim()) {
        sessionStorage.setItem('bakersbuddy-shop-name', metadata.business_name.trim())
      }
      setSession(nextSession)
    })
    return () => { data.subscription.unsubscribe(); window.removeEventListener('bakersbuddy:signed-in', handleSignedIn) }
  }, [])

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    sessionStorage.removeItem('bakersbuddy-shop-name')
  }

  if (loading) return <main className="grid min-h-screen place-items-center text-lg font-bold text-orange-600">Loading Baker's Buddy…</main>
  return session ? <Dashboard key={session.user.id} userId={session.user.id} onSignOut={signOut} /> : <Login />
}
