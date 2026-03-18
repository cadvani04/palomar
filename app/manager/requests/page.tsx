import { createClient } from '@/lib/supabase/server'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { RequestsList } from '@/components/manager/requests-list'

export default async function RequestsPage() {
  const supabase = await createClient()

  const { data: requests } = await supabase
    .from('service_requests')
    .select(`
      *,
      unit:units(unit_number),
      resident:profiles(first_name, last_name, phone, email)
    `)
    .order('created_at', { ascending: false })

  return (
    <div className="flex flex-col h-full">
      <header className="flex items-center gap-4 border-b bg-card px-6 py-4">
        <SidebarTrigger />
        <div>
          <h1 className="text-2xl font-semibold text-card-foreground">Service Requests</h1>
          <p className="text-sm text-muted-foreground">Manage maintenance and service requests from residents</p>
        </div>
      </header>

      <div className="flex-1 p-6">
        <RequestsList requests={requests || []} />
      </div>
    </div>
  )
}
