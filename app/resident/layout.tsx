import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { ResidentHeader } from '@/components/resident/header'

export default async function ResidentLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/auth/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  if (!profile) {
    redirect('/auth/login')
  }

  // Managers should go to manager portal
  if (profile.role === 'manager') {
    redirect('/manager')
  }

  // Get active lease info
  const { data: lease } = await supabase
    .from('leases')
    .select('*, unit:units(*)')
    .eq('resident_id', user.id)
    .eq('status', 'active')
    .single()

  return (
    <div className="min-h-screen bg-background">
      <ResidentHeader profile={profile} lease={lease} />
      <main className="container mx-auto px-4 py-6 max-w-4xl">
        {children}
      </main>
    </div>
  )
}
