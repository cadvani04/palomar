import { createClient } from '@/lib/supabase/server'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { ResidentsList } from '@/components/manager/residents-list'
import { InviteResidentDialog } from '@/components/manager/invite-resident-dialog'

export default async function ResidentsPage() {
  const supabase = await createClient()

  const { data: residents } = await supabase
    .from('profiles')
    .select(`
      *,
      leases:leases(
        *,
        unit:units(*)
      )
    `)
    .eq('role', 'resident')
    .order('created_at', { ascending: false })

  const { data: units } = await supabase
    .from('units')
    .select('*')
    .order('unit_number')

  return (
    <div className="flex flex-col h-full">
      <header className="flex items-center justify-between gap-4 border-b bg-card px-6 py-4">
        <div className="flex items-center gap-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-2xl font-semibold text-card-foreground">Residents</h1>
            <p className="text-sm text-muted-foreground">Manage your tenants and their leases</p>
          </div>
        </div>
        <InviteResidentDialog units={units || []} />
      </header>

      <div className="flex-1 p-6">
        <ResidentsList residents={residents || []} />
      </div>
    </div>
  )
}
