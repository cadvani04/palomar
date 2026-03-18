import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Home, Calendar, DollarSign, Wrench, ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { format, differenceInDays } from 'date-fns'

export default async function ResidentDashboard() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Get lease with unit info
  const { data: lease } = await supabase
    .from('leases')
    .select('*, unit:units(*)')
    .eq('resident_id', user?.id)
    .eq('status', 'active')
    .single()

  // Get recent transactions
  const { data: transactions } = await supabase
    .from('transactions')
    .select('*')
    .eq('lease_id', lease?.id)
    .order('transaction_date', { ascending: false })
    .limit(5)

  // Get pending service requests
  const { data: pendingRequests } = await supabase
    .from('service_requests')
    .select('*')
    .eq('resident_id', user?.id)
    .in('status', ['pending', 'in_progress'])
    .order('created_at', { ascending: false })

  // Calculate balance
  let balance = 0
  if (transactions) {
    transactions.forEach((tx) => {
      if (tx.type === 'rent_due' || tx.type === 'late_fee' || tx.type === 'other') {
        balance += tx.amount
      } else if (tx.type === 'payment' || tx.type === 'credit') {
        balance -= tx.amount
      }
    })
  }

  const daysUntilLeaseEnd = lease ? differenceInDays(new Date(lease.end_date), new Date()) : 0

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Welcome Back</h1>
        <p className="text-muted-foreground">Here&apos;s an overview of your tenancy</p>
      </div>

      {!lease ? (
        <Card>
          <CardContent className="p-6 text-center">
            <Home className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="font-semibold text-lg mb-2">No Active Lease</h3>
            <p className="text-muted-foreground">
              {"You don't currently have an active lease. Please contact your property manager."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Lease Info Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Home className="h-5 w-5" />
                Your Lease
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-sm text-muted-foreground">Unit</p>
                  <p className="text-lg font-semibold">{lease.unit?.unit_number}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Monthly Rent</p>
                  <p className="text-lg font-semibold">${lease.monthly_rent}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Lease Period</p>
                  <p className="text-lg font-semibold">
                    {format(new Date(lease.start_date), 'MMM yyyy')} - {format(new Date(lease.end_date), 'MMM yyyy')}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Days Remaining</p>
                  <p className="text-lg font-semibold">
                    {daysUntilLeaseEnd > 0 ? daysUntilLeaseEnd : 0} days
                    {daysUntilLeaseEnd <= 30 && daysUntilLeaseEnd > 0 && (
                      <Badge variant="destructive" className="ml-2">Expiring Soon</Badge>
                    )}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Quick Stats */}
          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <DollarSign className="h-4 w-4" />
                  Current Balance
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <p className={`text-3xl font-bold ${balance > 0 ? 'text-destructive' : 'text-accent'}`}>
                    ${Math.abs(balance).toFixed(2)}
                    {balance > 0 && <span className="text-sm font-normal ml-1">owed</span>}
                    {balance < 0 && <span className="text-sm font-normal ml-1">credit</span>}
                    {balance === 0 && <span className="text-sm font-normal ml-1">paid up</span>}
                  </p>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/resident/payments">
                      View Details
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Wrench className="h-4 w-4" />
                  Active Requests
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <p className="text-3xl font-bold">{pendingRequests?.length || 0}</p>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/resident/requests">
                      {pendingRequests?.length ? 'View Requests' : 'Submit Request'}
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Recent Activity
              </CardTitle>
              <CardDescription>Your latest transactions and requests</CardDescription>
            </CardHeader>
            <CardContent>
              {transactions && transactions.length > 0 ? (
                <div className="space-y-3">
                  {transactions.slice(0, 5).map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between py-2 border-b last:border-0">
                      <div>
                        <p className="font-medium capitalize">{tx.type.replace('_', ' ')}</p>
                        <p className="text-sm text-muted-foreground">
                          {format(new Date(tx.transaction_date), 'MMM d, yyyy')}
                        </p>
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
                <p className="text-muted-foreground text-center py-4">No recent activity</p>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
