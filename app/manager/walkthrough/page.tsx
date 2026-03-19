import { createClient } from '@/lib/supabase/server'
import { SidebarTrigger } from '@/components/ui/sidebar'
import {
  WalkthroughMode,
  type WalkthroughStop,
} from '@/components/manager/walkthrough-mode'
import { differenceInDays, parseISO } from 'date-fns'
import { MapPin } from 'lucide-react'

export default async function WalkthroughPage() {
  const supabase = await createClient()

  const [
    { data: units },
    { data: openRequests },
    { data: recentNotes },
    { data: activeLeases },
  ] = await Promise.all([
    supabase
      .from('units')
      .select('*')
      .order('unit_number'),
    supabase
      .from('service_requests')
      .select('*, unit:units(unit_number), resident:profiles(id, first_name, last_name)')
      .in('status', ['pending', 'in_progress'])
      .order('priority', { ascending: false }),
    supabase
      .from('notes')
      .select('unit_id, created_at')
      .not('unit_id', 'is', null)
      .order('created_at', { ascending: false }),
    supabase
      .from('leases')
      .select(
        '*, unit:units(*), resident:profiles(*), transactions:transactions(*)',
      )
      .eq('status', 'active'),
  ])

  // Build a map of unit_id → last note date
  const lastNoteByUnit: Record<string, string> = {}
  for (const note of recentNotes ?? []) {
    if (note.unit_id && !lastNoteByUnit[note.unit_id]) {
      lastNoteByUnit[note.unit_id] = note.created_at
    }
  }

  // Build a map of unit_id → open requests
  const requestsByUnit: Record<string, typeof openRequests> = {}
  for (const req of openRequests ?? []) {
    if (!requestsByUnit[req.unit_id]) requestsByUnit[req.unit_id] = []
    requestsByUnit[req.unit_id]!.push(req)
  }

  // Build lease info per unit
  const leaseByUnit: Record<
    string,
    { balance: number; daysUntilExpiry: number; resident: unknown; lease: unknown }
  > = {}
  for (const lease of activeLeases ?? []) {
    const txns = (lease.transactions ?? []) as Array<{
      type: string
      amount: number
    }>
    const balance = txns.reduce((acc, tx) => {
      if (tx.type === 'rent_due' || tx.type === 'late_fee' || tx.type === 'other')
        return acc + tx.amount
      if (tx.type === 'payment' || tx.type === 'credit') return acc - tx.amount
      return acc
    }, 0)
    const daysUntilExpiry = differenceInDays(parseISO(lease.end_date), new Date())
    leaseByUnit[lease.unit_id] = {
      balance: Math.max(0, balance),
      daysUntilExpiry,
      resident: lease.resident,
      lease,
    }
  }

  // Build stops — include units that have something actionable
  const stops: WalkthroughStop[] = (units ?? [])
    .map(unit => {
      const leaseInfo = leaseByUnit[unit.id]
      const requests = requestsByUnit[unit.id] ?? []
      const balance = leaseInfo?.balance ?? 0
      const daysUntilLeaseExpiry = leaseInfo?.daysUntilExpiry ?? null
      const lastNoteDate = lastNoteByUnit[unit.id] ?? null

      // Priority scoring
      let score = 0
      if (requests.some(r => r.priority === 'emergency')) score += 100
      if (requests.some(r => r.priority === 'high')) score += 50
      if (balance > 0) score += 30
      if (daysUntilLeaseExpiry !== null && daysUntilLeaseExpiry <= 30) score += 25
      if (daysUntilLeaseExpiry !== null && daysUntilLeaseExpiry < 0) score += 40
      if (requests.length > 0) score += 10

      const priority: WalkthroughStop['priority'] =
        score >= 50 ? 'high' : score >= 20 ? 'medium' : 'low'

      return {
        unit,
        resident: leaseInfo?.resident
          ? {
              ...(leaseInfo.resident as object),
              lease: leaseInfo.lease,
            }
          : null,
        openRequests: requests as WalkthroughStop['openRequests'],
        balance,
        daysUntilLeaseExpiry,
        lastNoteDate,
        priority,
        score,
      }
    })
    .filter(s => s.score > 0 || s.unit.status === 'occupied')
    .sort((a, b) => b.score - a.score)

  // Data for FAB context (residents and units)
  const { data: residents } = await supabase
    .from('profiles')
    .select('id, first_name, last_name')
    .eq('role', 'resident')
    .order('first_name')

  const { data: allUnits } = await supabase
    .from('units')
    .select('id, unit_number')
    .order('unit_number')

  return (
    <div className="flex flex-col h-full">
      <header className="flex items-center gap-4 border-b bg-card px-6 py-4">
        <SidebarTrigger />
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-card-foreground flex items-center gap-2">
            <MapPin className="h-6 w-6" />
            Property Walkthrough
          </h1>
          <p className="text-sm text-muted-foreground">
            {stops.length} stop{stops.length !== 1 ? 's' : ''} today ·{' '}
            {stops.filter(s => s.priority === 'high').length} high priority
          </p>
        </div>
      </header>

      <div className="flex-1 p-6 overflow-auto">
        {stops.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
              <MapPin className="h-8 w-8 text-green-600" />
            </div>
            <p className="text-xl font-semibold">Nothing urgent today</p>
            <p className="text-muted-foreground text-sm">
              All units look good — no open requests, no overdue rent, no expiring
              leases.
            </p>
          </div>
        ) : (
          <WalkthroughMode
            stops={stops}
            residents={residents ?? []}
            units={allUnits ?? []}
          />
        )}
      </div>
    </div>
  )
}
