'use client'

import { useState } from 'react'
import type { Unit, Lease, Profile } from '@/lib/types'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Empty } from '@/components/ui/empty'
import { Search, Home, Bed, Bath, Square, User } from 'lucide-react'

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

export function UnitsList({ units }: UnitsListProps) {
  const [search, setSearch] = useState('')

  const filteredUnits = units.filter((unit) => {
    const searchLower = search.toLowerCase()
    return (
      unit.unit_number.toLowerCase().includes(searchLower) ||
      (unit.building || '').toLowerCase().includes(searchLower)
    )
  })

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search units..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {filteredUnits.length === 0 ? (
        <Empty>
          <Empty.Icon>
            <Home className="h-10 w-10" />
          </Empty.Icon>
          <Empty.Title>No units found</Empty.Title>
          <Empty.Description>
            {search ? 'Try a different search term' : 'Add your first unit to get started'}
          </Empty.Description>
        </Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredUnits.map((unit) => {
            const activeLease = unit.leases?.find(l => l.status === 'active')
            return (
              <Card key={unit.id} className="hover:bg-muted/50 transition-colors">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-semibold text-lg">Unit {unit.unit_number}</h3>
                      {unit.building && (
                        <p className="text-sm text-muted-foreground">{unit.building}</p>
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

                  {activeLease && (
                    <div className="flex items-center gap-2 pt-3 border-t border-border text-sm">
                      <User className="h-4 w-4 text-muted-foreground" />
                      <span>
                        {activeLease.resident?.first_name} {activeLease.resident?.last_name}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
