'use client'

import { useState } from 'react'
import type { Lease, Unit, Profile, Transaction } from '@/lib/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Empty } from '@/components/ui/empty'
import { 
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Search, DollarSign, User, Home, ArrowUpCircle, ArrowDownCircle } from 'lucide-react'
import { format } from 'date-fns'

interface LeaseWithDetails extends Lease {
  unit: Unit
  resident: Profile
  transactions: Transaction[]
  balance: number
}

interface LedgerListProps {
  leases: LeaseWithDetails[]
}

const transactionTypeLabels: Record<string, string> = {
  rent_due: 'Rent Due',
  payment: 'Payment',
  late_fee: 'Late Fee',
  credit: 'Credit',
  other: 'Other',
}

export function LedgerList({ leases }: LedgerListProps) {
  const [search, setSearch] = useState('')

  const filteredLeases = leases.filter((lease) => {
    const searchLower = search.toLowerCase()
    const name = `${lease.resident?.first_name || ''} ${lease.resident?.last_name || ''}`.toLowerCase()
    const unit = lease.unit?.unit_number?.toLowerCase() || ''
    return name.includes(searchLower) || unit.includes(searchLower)
  })

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search by resident or unit..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {filteredLeases.length === 0 ? (
        <Empty>
          <Empty.Icon>
            <DollarSign className="h-10 w-10" />
          </Empty.Icon>
          <Empty.Title>No active leases</Empty.Title>
          <Empty.Description>
            {search ? 'Try a different search term' : 'Add residents with active leases to track rent'}
          </Empty.Description>
        </Empty>
      ) : (
        <Accordion type="single" collapsible className="space-y-4">
          {filteredLeases.map((lease) => (
            <AccordionItem key={lease.id} value={lease.id} className="border rounded-lg bg-card">
              <AccordionTrigger className="px-4 py-3 hover:no-underline">
                <div className="flex items-center justify-between w-full pr-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                      <User className="h-5 w-5 text-primary" />
                    </div>
                    <div className="text-left">
                      <p className="font-semibold">
                        {lease.resident?.first_name} {lease.resident?.last_name}
                      </p>
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Home className="h-3 w-3" />
                        <span>Unit {lease.unit?.unit_number}</span>
                        <span className="mx-1">•</span>
                        <span>${lease.monthly_rent}/mo</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge 
                      variant={lease.balance > 0 ? 'destructive' : lease.balance < 0 ? 'default' : 'secondary'}
                      className="text-sm"
                    >
                      {lease.balance > 0 ? `Owes $${lease.balance.toFixed(2)}` : 
                       lease.balance < 0 ? `Credit $${Math.abs(lease.balance).toFixed(2)}` : 
                       'Paid Up'}
                    </Badge>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4">
                <Card className="mt-2">
                  <CardHeader className="py-3">
                    <CardTitle className="text-sm font-medium">Transaction History</CardTitle>
                  </CardHeader>
                  <CardContent className="py-0 pb-3">
                    {lease.transactions && lease.transactions.length > 0 ? (
                      <div className="space-y-2">
                        {lease.transactions
                          .sort((a, b) => new Date(b.transaction_date).getTime() - new Date(a.transaction_date).getTime())
                          .map((tx) => (
                          <div key={tx.id} className="flex items-center justify-between py-2 border-b last:border-0">
                            <div className="flex items-center gap-3">
                              {tx.type === 'payment' || tx.type === 'credit' ? (
                                <ArrowDownCircle className="h-4 w-4 text-accent" />
                              ) : (
                                <ArrowUpCircle className="h-4 w-4 text-destructive" />
                              )}
                              <div>
                                <p className="text-sm font-medium">{transactionTypeLabels[tx.type]}</p>
                                <p className="text-xs text-muted-foreground">
                                  {format(new Date(tx.transaction_date), 'MMM d, yyyy')}
                                  {tx.description && ` • ${tx.description}`}
                                </p>
                              </div>
                            </div>
                            <span className={`font-semibold ${
                              tx.type === 'payment' || tx.type === 'credit' ? 'text-accent' : 'text-foreground'
                            }`}>
                              {tx.type === 'payment' || tx.type === 'credit' ? '-' : '+'}${tx.amount.toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground py-2">No transactions yet</p>
                    )}
                  </CardContent>
                </Card>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
    </div>
  )
}
