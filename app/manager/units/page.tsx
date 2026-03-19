import { createClient } from '@/lib/supabase/server'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { UnitsList } from '@/components/manager/units-list'
import { AddUnitDialog } from '@/components/manager/add-unit-dialog'
import { SeedUnitsButton } from '@/components/manager/seed-units-button'

export default async function UnitsPage() {
  const supabase = await createClient()

  const { data: units } = await supabase
    .from('units')
    .select(`
      *,
      leases:leases(
        *,
        resident:profiles(first_name, last_name)
      )
    `)
    .order('unit_number')

  const isEmpty = !units || units.length === 0

  return (
    <div className="flex flex-col h-full">
      <header className="flex items-center justify-between gap-4 border-b bg-card px-6 py-4">
        <div className="flex items-center gap-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-2xl font-semibold text-card-foreground">Units</h1>
            <p className="text-sm text-muted-foreground">Manage your property units</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isEmpty && <SeedUnitsButton />}
          <AddUnitDialog />
        </div>
      </header>

      <div className="flex-1 p-6">
        <UnitsList units={units || []} />
      </div>
    </div>
  )
}
