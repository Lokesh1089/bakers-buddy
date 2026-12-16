import { createClient } from '@supabase/supabase-js'

const supabaseUrl = __BAKERSBUDDY_SUPABASE_URL__
const supabaseAnonKey = __BAKERSBUDDY_SUPABASE_ANON_KEY__

export const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key',
)
