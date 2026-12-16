import { useEffect, useState, type FormEvent } from 'react'
import { CakeSlice, Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { supabase, supabaseConfigured } from '../lib/supabase'

export default function Login() {
  const [mode, setMode] = useState<'signin'|'signup'>('signup')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [businessName, setBusinessName] = useState('')
  const [welcomeToast, setWelcomeToast] = useState<string | null>(null)

  useEffect(() => {
    if (!welcomeToast) return
    const timeout = window.setTimeout(() => setWelcomeToast(null), 3000)
    return () => window.clearTimeout(timeout)
  }, [welcomeToast])

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setLoading(true); setMessage(null)
    if (!supabaseConfigured) { setMessage('Add Supabase environment values to .env.local first.'); setLoading(false); return }
    const result = mode === 'signin'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { business_name: businessName.trim() },
            emailRedirectTo: window.location.origin,
          },
        })
    if (result.error) setMessage(result.error.message)
    else if (mode === 'signup') {
      sessionStorage.setItem('bakersbuddy-shop-name', businessName.trim() || 'My Cake Studio')
      setMessage('If you already have an account, choose Sign in. Otherwise, check your email for a confirmation link.')
    }
    else {
      const metadata = result.data.user?.user_metadata as { business_name?: unknown } | undefined
      const signedInBusinessName = typeof metadata?.business_name === 'string' && metadata.business_name.trim()
        ? metadata.business_name.trim()
        : 'My Cake Studio'
      sessionStorage.setItem('bakersbuddy-shop-name', signedInBusinessName)
      const welcome = `Welcome to Baker's Buddy! Signed in as ${signedInBusinessName}`
      sessionStorage.setItem('bakersbuddy-welcome', welcome)
      setWelcomeToast(welcome)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      if (result.data.session) {
        window.dispatchEvent(new CustomEvent('bakersbuddy:signed-in', { detail: { session: result.data.session } }))
      }
    }
    setLoading(false)
  }

  return <main className="min-h-screen bg-[#fffaf5] px-5 py-10 flex items-center justify-center">
    <div className="w-full max-w-sm">
      <div className="text-center mb-8"><div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-3xl bg-orange-500 text-white shadow-lg"><CakeSlice size={34}/></div><h1 className="text-3xl font-black text-stone-900">Baker's Buddy</h1><p className="mt-1 text-stone-600">Your kitchen, organised.</p></div>
      <form onSubmit={submit} className="rounded-3xl border border-orange-100 bg-white p-5 shadow-xl">
        <div className="mb-5 grid grid-cols-2 rounded-2xl bg-stone-100 p-1"><button type="button" onClick={() => setMode('signup')} className={`tap rounded-xl text-sm font-bold ${mode==='signup'?'bg-white text-orange-600 shadow':'text-stone-500'}`}>Register business</button><button type="button" onClick={() => setMode('signin')} className={`tap rounded-xl text-sm font-bold ${mode==='signin'?'bg-white text-orange-600 shadow':'text-stone-500'}`}>Sign in</button></div>
        <label className="block text-sm font-bold text-stone-700">Email <span className="text-red-600">*</span></label><input required type="email" value={email} onChange={(e)=>setEmail(e.target.value)} className="tap mt-1 mb-4 w-full rounded-xl border-2 border-stone-200 px-4 outline-none focus:border-orange-500" placeholder="you@example.com" />
        <label className="block text-sm font-bold text-stone-700">Password <span className="text-red-600">*</span></label><div className="relative"><input required minLength={6} type={showPassword?'text':'password'} value={password} onChange={(e)=>setPassword(e.target.value)} className="tap mt-1 w-full rounded-xl border-2 border-stone-200 px-4 pr-12 outline-none focus:border-orange-500" placeholder="••••••••" /><button type="button" aria-label="Toggle password" onClick={()=>setShowPassword(v=>!v)} className="absolute right-2 top-2.5 grid h-10 w-10 place-items-center text-stone-500">{showPassword?<EyeOff size={20}/>:<Eye size={20}/>}</button></div>
        {mode === 'signup' && (
          <>
            <label className="block text-sm font-bold text-stone-700">Business name <span className="text-red-600">*</span></label>
            <input
              required
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="tap mt-1 mb-4 w-full rounded-xl border-2 border-stone-200 px-4 outline-none focus:border-orange-500"
              placeholder="My Cake Studio"
            />
          </>
        )}
        {message && <p role="alert" className="mt-4 rounded-xl bg-orange-50 p-3 text-sm font-semibold text-orange-800">{message}</p>}
        {welcomeToast && <p className="mt-4 rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-800">{welcomeToast}</p>}
        <button disabled={loading} className="tap mt-5 flex w-full items-center justify-center rounded-xl bg-orange-500 px-4 font-black text-white shadow-md disabled:opacity-60">{loading?<LoaderCircle className="animate-spin"/>:(mode==='signin'?'Sign in':'Register & create account')}</button>
      </form>
    </div>
  </main>
}
