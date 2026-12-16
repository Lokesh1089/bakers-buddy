import { useEffect, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import { supabase, supabaseConfigured } from './lib/supabase'

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const suppressExitPromptRef = useRef(false)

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

  useEffect(() => {
    if (loading || !session) return
    let suppressionTimeout: number | undefined
    const resumeExitPrompt = () => {
      suppressExitPromptRef.current = false
      if (suppressionTimeout !== undefined) window.clearTimeout(suppressionTimeout)
      suppressionTimeout = undefined
    }
    const suppressExitPrompt = () => {
      suppressExitPromptRef.current = true
      if (suppressionTimeout !== undefined) window.clearTimeout(suppressionTimeout)
      suppressionTimeout = window.setTimeout(resumeExitPrompt, 120000)
    }
    const confirmExit = (event: BeforeUnloadEvent) => {
      if (suppressExitPromptRef.current) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', confirmExit)
    window.addEventListener('bakersbuddy:file-picker-start', suppressExitPrompt)
    window.addEventListener('bakersbuddy:file-picker-end', resumeExitPrompt)
    window.addEventListener('bakersbuddy:external-action-start', suppressExitPrompt)
    window.addEventListener('bakersbuddy:external-action-end', resumeExitPrompt)
    return () => {
      window.removeEventListener('beforeunload', confirmExit)
      window.removeEventListener('bakersbuddy:file-picker-start', suppressExitPrompt)
      window.removeEventListener('bakersbuddy:file-picker-end', resumeExitPrompt)
      window.removeEventListener('bakersbuddy:external-action-start', suppressExitPrompt)
      window.removeEventListener('bakersbuddy:external-action-end', resumeExitPrompt)
      if (suppressionTimeout !== undefined) window.clearTimeout(suppressionTimeout)
    }
  }, [loading, session])

  const signOut = async () => {
    if (!window.confirm("Are you sure you want to exit Baker's Buddy?")) return
    await supabase.auth.signOut()
    sessionStorage.removeItem('bakersbuddy-shop-name')
  }

  if (loading) return <main className="grid min-h-screen place-items-center text-lg font-bold text-orange-600">Loading Baker's Buddy…</main>
  return session ? <Dashboard onSignOut={signOut} /> : <Login />
}
