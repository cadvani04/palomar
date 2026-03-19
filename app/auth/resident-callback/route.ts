import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

/**
 * Dedicated callback for resident invite emails.
 * Always routes to /auth/set-password after exchanging the code.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      return NextResponse.redirect(`${origin}/auth/set-password`)
    }
  }

  return NextResponse.redirect(`${origin}/auth/error?message=Invite+link+is+invalid+or+has+expired`)
}
