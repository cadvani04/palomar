import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ResidentRequestsList } from '@/components/resident/requests-list'
import { NewRequestDialog } from '@/components/resident/new-request-dialog'

export default async function ResidentRequestsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Get active lease for unit info
  const { data: lease } = await supabase
    .from('leases')
    .select('*, unit:units(*)')
    .eq('resident_id', user?.id)
    .eq('status', 'active')
    .single()

  // Get all service requests for this resident
  const { data: requests } = await supabase
    .from('service_requests')
    .select('*')
    .eq('resident_id', user?.id)
    .order('created_at', { ascending: false })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Service Requests</h1>
          <p className="text-muted-foreground">Submit and track maintenance requests</p>
        </div>
        {lease && <NewRequestDialog unitId={lease.unit_id} residentId={user?.id || ''} />}
      </div>

      <ResidentRequestsList requests={requests || []} />
    </div>
  )
}
