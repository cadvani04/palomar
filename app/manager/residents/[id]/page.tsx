import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { ResidentDetailClient } from '@/components/manager/resident-detail-client'

export default async function ResidentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  const { data: resident } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', id)
    .eq('role', 'resident')
    .single()

  if (!resident) notFound()

  const [{ data: leases }, { data: notes }, { data: requests }] = await Promise.all([
    supabase
      .from('leases')
      .select('*, unit:units(*), transactions:transactions(*)')
      .eq('resident_id', id)
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(1),
    supabase
      .from('notes')
      .select('*, resident:profiles!notes_resident_id_fkey(first_name, last_name)')
      .eq('resident_id', id)
      .order('created_at', { ascending: false }),
    supabase
      .from('service_requests')
      .select('*, unit:units(unit_number)')
      .eq('resident_id', id)
      .order('created_at', { ascending: false }),
  ])

  const activeLease = leases?.[0] ?? null

  return (
    <ResidentDetailClient
      resident={resident}
      lease={activeLease}
      notes={notes ?? []}
      requests={requests ?? []}
    />
  )
}
