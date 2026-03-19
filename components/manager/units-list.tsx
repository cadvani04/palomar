'use client'

import { useState } from 'react'
import type { Unit, Lease, Profile } from '@/lib/types'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/empty'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  Search,
  Home,
  Bed,
  Bath,
  Square,
  User,
  LayoutGrid,
  Building2,
  Wrench,
  CheckCircle2,
  Circle,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface UnitWithLease extends Unit {
  leases: (Lease & { resident: Profile })[]
}

interface UnitsListProps {
  units: UnitWithLease[]
}

const statusColors = {
  vacant: 'bg-accent text-accent-foreground',
  occupied: 'bg-primary text-primary-foreground',
  maintenance: 'bg-destructive text-destructive-foreground',
}

// Parse the floor from a unit number (e.g. "301" → 3, "1102" → 11)
function getFloor(unitNumber: string): string {
  const match = unitNumber.match(/^(\d+)/)
  if (!match) return unitNumber[0] ?? '?'
  const num = parseInt(match[1], 10)
  // For 3-digit numbers like 301, floor = first digit
  // For 4-digit numbers like 1101, floor = first two digits
  if (num >= 100 && num <= 999) return String(Math.floor(num / 100))
  if (num >= 1000) return String(Math.floor(num / 100))
  return match[1]
}

function getStatusIcon(status: Unit['status']) {
  if (status === 'maintenance') return <Wrench className="h-3 w-3" />
  if (status === 'occupied') return <CheckCircle2 className="h-3 w-3" />
  return <Circle className="h-3 w-3" />
}

const mapStatusColor = {
  vacant: 'bg-muted border-border text-muted-foreground hover:bg-muted/80',
  occupied: 'bg-primary/15 border-primary/40 text-primary hover:bg-primary/25',
  maintenance: 'bg-destructive/15 border-destructive/40 text-destructive hover:bg-destructive/25',
}

export function UnitsList({ units }: UnitsListProps) {
  const [search, setSearch] = useState('')
  const [view, setView] = useState<'grid' | 'map'>('grid')
  const [selectedUnit, setSelectedUnit] = useState<UnitWithLease | null>(null)

  const filteredUnits = units.filter(unit => {
    const s = search.toLowerCase()
    return (
      unit.unit_number.toLowerCase().includes(s) ||
      (unit.building || '').toLowerCase().includes(s)
    )
  })

  // Group units by floor for map view
  const floorGroups = filteredUnits.reduce<Record<string, UnitWithLease[]>>(
    (acc, unit) => {
      const floor = getFloor(unit.unit_number)
      if (!acc[floor]) acc[floor] = []
      acc[floor].push(unit)
      return acc
    },
    {},
  )
  const sortedFloors = Object.keys(floorGroups).sort(
    (a, b) => parseInt(b) - parseInt(a),
  ) // descending (top floor first)

  const activeLease = selectedUnit?.leases?.find(l => l.status === 'active')

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search units…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* View toggle */}
        <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
          <Button
            variant={view === 'grid' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setView('grid')}
            className="h-7 px-3 gap-1.5"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Grid
          </Button>
          <Button
            variant={view === 'map' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setView('map')}
            className="h-7 px-3 gap-1.5"
          >
            <Building2 className="h-3.5 w-3.5" />
            Building
          </Button>
        </div>
      </div>

      {filteredUnits.length === 0 ? (
        <Empty>
          <Empty.Icon>
            <Home className="h-10 w-10" />
          </Empty.Icon>
          <Empty.Title>No units found</Empty.Title>
          <Empty.Description>
            {search
              ? 'Try a different search term'
              : 'Add your first unit to get started'}
          </Empty.Description>
        </Empty>
      ) : view === 'grid' ? (
        /* ── GRID VIEW ── */
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredUnits.map(unit => {
            const active = unit.leases?.find(l => l.status === 'active')
            return (
              <Card
                key={unit.id}
                className="hover:bg-muted/50 transition-colors cursor-pointer"
                onClick={() => setSelectedUnit(unit)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-semibold text-lg">
                        Unit {unit.unit_number}
                      </h3>
                      {unit.building && (
                        <p className="text-sm text-muted-foreground">
                          {unit.building}
                        </p>
                      )}
                    </div>
                    <Badge className={statusColors[unit.status]}>
                      {unit.status}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
                    <div className="flex items-center gap-1">
                      <Bed className="h-4 w-4" />
                      <span>{unit.bedrooms} bed</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Bath className="h-4 w-4" />
                      <span>{unit.bathrooms} bath</span>
                    </div>
                    {unit.square_feet && (
                      <div className="flex items-center gap-1">
                        <Square className="h-4 w-4" />
                        <span>{unit.square_feet} sqft</span>
                      </div>
                    )}
                  </div>

                  {active && (
                    <div className="flex items-center gap-2 pt-3 border-t border-border text-sm">
                      <User className="h-4 w-4 text-muted-foreground" />
                      <span>
                        {active.resident?.first_name}{' '}
                        {active.resident?.last_name}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      ) : (
        /* ── BUILDING MAP VIEW ── */
        <div className="space-y-3">
          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pb-1">
            <div className="flex items-center gap-1.5">
              <div className="h-3 w-6 rounded bg-primary/15 border border-primary/40" />
              <span>Occupied</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-3 w-6 rounded bg-muted border border-border" />
              <span>Vacant</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-3 w-6 rounded bg-destructive/15 border border-destructive/40" />
              <span>Maintenance</span>
            </div>
          </div>

          {sortedFloors.map(floor => (
            <div key={floor} className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Floor {floor}
                </span>
                <div className="flex-1 h-px bg-border" />
                <span className="text-xs text-muted-foreground">
                  {floorGroups[floor].filter(u => u.status === 'occupied').length}/
                  {floorGroups[floor].length} occupied
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {floorGroups[floor].map(unit => (
                  <button
                    key={unit.id}
                    onClick={() => setSelectedUnit(unit)}
                    className={cn(
                      'relative flex flex-col items-center justify-center',
                      'w-16 h-16 rounded-xl border-2 transition-all duration-150',
                      'hover:scale-105 active:scale-95 focus:outline-none focus:ring-2 focus:ring-primary',
                      mapStatusColor[unit.status],
                    )}
                    title={`Unit ${unit.unit_number} — ${unit.status}`}
                  >
                    <span className="text-[10px] font-bold">{unit.unit_number}</span>
                    <span className="mt-0.5">{getStatusIcon(unit.status)}</span>
                    {unit.leases?.find(l => l.status === 'active') && (
                      <div className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-primary border-2 border-card" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Unit detail sheet */}
      <Sheet open={!!selectedUnit} onOpenChange={open => !open && setSelectedUnit(null)}>
        <SheetContent side="right" className="w-full max-w-sm">
          {selectedUnit && (
            <>
              <SheetHeader className="pb-4">
                <SheetTitle className="flex items-center gap-2">
                  <Home className="h-5 w-5" />
                  Unit {selectedUnit.unit_number}
                </SheetTitle>
              </SheetHeader>

              <div className="space-y-4">
                {/* Status badge */}
                <Badge className={cn('text-sm', statusColors[selectedUnit.status])}>
                  {selectedUnit.status}
                </Badge>

                {/* Details */}
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-lg bg-muted/50 p-3">
                    <p className="text-xl font-bold">{selectedUnit.bedrooms}</p>
                    <p className="text-xs text-muted-foreground">Bedrooms</p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-3">
                    <p className="text-xl font-bold">{selectedUnit.bathrooms}</p>
                    <p className="text-xs text-muted-foreground">Bathrooms</p>
                  </div>
                  {selectedUnit.square_feet && (
                    <div className="rounded-lg bg-muted/50 p-3">
                      <p className="text-xl font-bold">{selectedUnit.square_feet}</p>
                      <p className="text-xs text-muted-foreground">Sq ft</p>
                    </div>
                  )}
                </div>

                {/* Active lease resident */}
                {activeLease ? (
                  <Card>
                    <CardContent className="p-4 space-y-2">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Current Resident
                      </p>
                      <div className="flex items-center gap-2">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10">
                          <User className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium text-sm">
                            {activeLease.resident?.first_name}{' '}
                            {activeLease.resident?.last_name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            ${activeLease.monthly_rent}/mo
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="rounded-xl border-2 border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                    No active lease
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
