import { createServerClient } from '@supabase/ssr'

/**
 * Admin client using the service role key.
 * Only use in server actions / API routes — NEVER expose to the client.
 */
export function createAdminClient() {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        getAll: () => [],
        setAll: () => {},
      },
    },
  )
}
