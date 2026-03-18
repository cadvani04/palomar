import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { Users, Home, DollarSign, Wrench, AlertCircle, Clock } from 'lucide-react'
import Link from 'next/link'

export default async function ManagerDashboard() {
  const supabase = await createClient()

  // Fetch dashboard stats
  const [
    { count: totalResidents },
    { count: totalUnits },
    { data: vacantUnits },
    { data: pendingRequests },
    { data: recentTransactions },
  ] = await Promise.all([
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'resident'),
    supabase.from('units').select('*', { count: 'exact', head: true }),
    supabase.from('units').select('id').eq('status', 'vacant'),
    supabase.from('service_requests').select('*, unit:units(unit_number), resident:profiles(first_name, last_name)').eq('status', 'pending').order('created_at', { ascending: false }).limit(5),
    supabase.from('transactions').select('*, lease:leases(resident:profiles(first_name, last_name))').order('created_at', { ascending: false }).limit(5),
  ])

  const stats = [
    { label: 'Total Residents', value: totalResidents || 0, icon: Users, href: '/manager/residents' },
    { label: 'Total Units', value: totalUnits || 0, icon: Home, href: '/manager/units' },
    { label: 'Vacant Units', value: vacantUnits?.length || 0, icon: Home, href: '/manager/units' },
    { label: 'Pending Requests', value: pendingRequests?.length || 0, icon: Wrench, href: '/manager/requests' },
  ]

  return (
    <div className="flex flex-col h-full">
      <header className="flex items-center gap-4 border-b bg-card px-6 py-4">
        <SidebarTrigger />
        <div>
          <h1 className="text-2xl font-semibold text-card-foreground">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Overview of your property</p>
        </div>
      </header>

      <div className="flex-1 p-6 space-y-6">
        {/* Stats Grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <Link key={stat.label} href={stat.href}>
              <Card className="hover:bg-muted/50 transition-colors cursor-pointer">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {stat.label}
                  </CardTitle>
                  <stat.icon className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{stat.value}</div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Pending Service Requests */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-destructive" />
                Pending Service Requests
              </CardTitle>
              <CardDescription>Requests awaiting action</CardDescription>
            </CardHeader>
            <CardContent>
              {pendingRequests && pendingRequests.length > 0 ? (
                <div className="space-y-3">
                  {pendingRequests.map((request) => (
                    <div key={request.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <div>
                        <p className="font-medium">{request.title}</p>
                        <p className="text-sm text-muted-foreground">
                          Unit {request.unit?.unit_number} - {request.resident?.first_name} {request.resident?.last_name}
                        </p>
                      </div>
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        request.priority === 'emergency' ? 'bg-destructive text-destructive-foreground' :
                        request.priority === 'high' ? 'bg-orange-100 text-orange-800' :
                        'bg-muted text-muted-foreground'
                      }`}>
                        {request.priority}
                      </span>
                    </div>
                  ))}
                  <Link href="/manager/requests" className="block text-center text-sm text-primary hover:underline pt-2">
                    View all requests
                  </Link>
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-4">No pending requests</p>
              )}
            </CardContent>
          </Card>

          {/* Recent Transactions */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-muted-foreground" />
                Recent Transactions
              </CardTitle>
              <CardDescription>Latest payment activity</CardDescription>
            </CardHeader>
            <CardContent>
              {recentTransactions && recentTransactions.length > 0 ? (
                <div className="space-y-3">
                  {recentTransactions.map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <div>
                        <p className="font-medium capitalize">{tx.type.replace('_', ' ')}</p>
                        <p className="text-sm text-muted-foreground">
                          {tx.lease?.resident?.first_name} {tx.lease?.resident?.last_name}
                        </p>
                      </div>
                      <span className={`font-semibold ${
                        tx.type === 'payment' || tx.type === 'credit' ? 'text-accent' : 'text-foreground'
                      }`}>
                        {tx.type === 'payment' || tx.type === 'credit' ? '-' : '+'}${Math.abs(tx.amount).toFixed(2)}
                      </span>
                    </div>
                  ))}
                  <Link href="/manager/ledger" className="block text-center text-sm text-primary hover:underline pt-2">
                    View full ledger
                  </Link>
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-4">No recent transactions</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
