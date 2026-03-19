import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { ManagerSidebar } from '@/components/manager/sidebar'
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar'
import { QuickCaptureFAB } from '@/components/manager/quick-capture-fab'
import { MobileNav } from '@/components/manager/mobile-nav'

export default async function ManagerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/auth/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  if (!profile || profile.role !== 'manager') {
    redirect('/resident')
  }

  // Fetch context data for the quick-capture FAB
  const [{ data: residents }, { data: units }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, first_name, last_name')
      .eq('role', 'resident')
      .order('first_name'),
    supabase.from('units').select('id, unit_number').order('unit_number'),
  ])

  return (
    <SidebarProvider>
      <ManagerSidebar profile={profile} />
      <SidebarInset>
        {/* Extra bottom padding on mobile so content clears the nav bar */}
        <main className="flex-1 overflow-auto pb-0 md:pb-0">
          <div className="pb-20 md:pb-0">{children}</div>
        </main>
      </SidebarInset>

      {/* Mobile bottom navigation (hidden on md+) */}
      <MobileNav />

      {/* Persistent voice capture FAB */}
      <QuickCaptureFAB residents={residents ?? []} units={units ?? []} />
    </SidebarProvider>
  )
}
