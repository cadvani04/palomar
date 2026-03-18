'use client'

import { useState } from 'react'
import type { Profile, Lease, Unit } from '@/lib/types'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Empty } from '@/components/ui/empty'
import { Search, User, Phone, Mail, Home } from 'lucide-react'
import Link from 'next/link'

interface ResidentWithLease extends Profile {
  leases: (Lease & { unit: Unit })[]
}

interface ResidentsListProps {
  residents: ResidentWithLease[]
}

export function ResidentsList({ residents }: ResidentsListProps) {
  const [search, setSearch] = useState('')

  const filteredResidents = residents.filter((resident) => {
    const searchLower = search.toLowerCase()
    const name = `${resident.first_name || ''} ${resident.last_name || ''}`.toLowerCase()
    const email = (resident.email || '').toLowerCase()
    const unit = resident.leases?.[0]?.unit?.unit_number?.toLowerCase() || ''
    return name.includes(searchLower) || email.includes(searchLower) || unit.includes(searchLower)
  })

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search residents..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {filteredResidents.length === 0 ? (
        <Empty>
          <Empty.Icon>
            <User className="h-10 w-10" />
          </Empty.Icon>
          <Empty.Title>No residents found</Empty.Title>
          <Empty.Description>
            {search ? 'Try a different search term' : 'Invite your first resident to get started'}
          </Empty.Description>
        </Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredResidents.map((resident) => {
            const activeLease = resident.leases?.find(l => l.status === 'active')
            return (
              <Link key={resident.id} href={`/manager/residents/${resident.id}`}>
                <Card className="hover:bg-muted/50 transition-colors cursor-pointer">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                        <User className="h-6 w-6 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold truncate">
                          {resident.first_name} {resident.last_name}
                        </h3>
                        {activeLease && (
                          <div className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Home className="h-3 w-3" />
                            <span>Unit {activeLease.unit?.unit_number}</span>
                          </div>
                        )}
                        <div className="mt-2 space-y-1">
                          {resident.email && (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Mail className="h-3 w-3" />
                              <span className="truncate">{resident.email}</span>
                            </div>
                          )}
                          {resident.phone && (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Phone className="h-3 w-3" />
                              <span>{resident.phone}</span>
                            </div>
                          )}
                        </div>
                        <div className="mt-3">
                          {activeLease ? (
                            <Badge variant="default">Active Lease</Badge>
                          ) : (
                            <Badge variant="secondary">No Active Lease</Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
