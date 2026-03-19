import { createClient } from '@/lib/supabase/server'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { differenceInDays, parseISO, format } from 'date-fns'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Users,
  DollarSign,
  Wrench,
  FileText,
  Home,
  Calendar,
  Clock,
  TrendingUp,
  ClipboardList,
  MapPin,
} from 'lucide-react'
import Link from 'next/link'
import { DashboardSmsButton } from '@/components/manager/dashboard-sms-button'

export default async function ManagerDashboard() {
  const supabase = await createClient()

  const [
    { data: residents },
    { data: activeLeases },
    { data: pendingRequests },
    { data: recentNotes },
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('*')
      .eq('role', 'resident'),
    supabase
      .from('leases')
      .select('*, unit:units(*), resident:profiles(*), transactions:transactions(*)')
      .eq('status', 'active'),
    supabase
      .from('service_requests')
      .select('*, unit:units(unit_number), resident:profiles(id, first_name, last_name, phone)')
      .in('status', ['pending', 'in_progress'])
      .order('created_at', { ascending: false }),
    supabase
      .from('notes')
      .select('*, resident:profiles!notes_resident_id_fkey(first_name, last_name)')
      .order('created_at', { ascending: false })
      .limit(5),
  ])

  // ── Compute per-lease balances ──────────────────────────────────
  const leasesWithData = (activeLeases ?? []).map((lease) => {
    const txns = (lease.transactions ?? []) as Array<{ type: string; amount: number }>
    const balance = txns.reduce((acc, tx) => {
      if (tx.type === 'rent_due' || tx.type === 'late_fee' || tx.type === 'other') return acc + tx.amount
      if (tx.type === 'payment' || tx.type === 'credit') return acc - tx.amount
      return acc
    }, 0)

    const endDate = parseISO(lease.end_date)
    const daysUntilExpiry = differenceInDays(endDate, new Date())

    return { ...lease, balance, daysUntilExpiry, endDate }
  })

  // ── Alerts ──────────────────────────────────────────────────────
  const overdueResidents = leasesWithData.filter((l) => l.balance > 0)
  const expiringLeases30 = leasesWithData.filter((l) => l.daysUntilExpiry >= 0 && l.daysUntilExpiry <= 30)
  const expiringLeases60 = leasesWithData.filter((l) => l.daysUntilExpiry > 30 && l.daysUntilExpiry <= 60)
  const expiredLeases = leasesWithData.filter((l) => l.daysUntilExpiry < 0)
  const emergencyRequests = (pendingRequests ?? []).filter((r) => r.priority === 'emergency')
  const highRequests = (pendingRequests ?? []).filter((r) => r.priority === 'high')

  const alertCount =
    overdueResidents.length +
    expiringLeases30.length +
    expiredLeases.length +
    emergencyRequests.length

  // ── Portfolio stats ─────────────────────────────────────────────
  const totalMonthlyRent = leasesWithData.reduce((s, l) => s + l.monthly_rent, 0)
  const totalOutstanding = overdueResidents.reduce((s, l) => s + l.balance, 0)

  return (
    <div className="flex flex-col h-full">
      <header className="flex items-center gap-4 border-b bg-card px-6 py-4">
        <SidebarTrigger />
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-card-foreground">Command Center</h1>
          <p className="text-sm text-muted-foreground">
            Palomar Inn · {format(new Date(), 'EEEE, MMMM d')} · {activeLeases?.length ?? 0} active leases
          </p>
        </div>
        {alertCount > 0 && (
          <Badge className="bg-destructive text-destructive-foreground">
            {alertCount} alert{alertCount !== 1 ? 's' : ''}
          </Badge>
        )}
      </header>

      <div className="flex-1 p-6 overflow-auto space-y-8">

        {/* ── TODAY'S FOCUS ───────────────────────────────────────── */}
        {(() => {
          const todayTasks: { label: string; sub: string; href: string; color: string }[] = []

          if (emergencyRequests.length > 0) {
            todayTasks.push({
              label: `Handle ${emergencyRequests.length} emergency request${emergencyRequests.length !== 1 ? 's' : ''}`,
              sub: emergencyRequests.map(r => r.title).join(', '),
              href: '/manager/requests',
              color: 'text-destructive',
            })
          }
          overdueResidents.forEach(lease => {
            todayTasks.push({
              label: `Follow up: ${lease.resident?.first_name} ${lease.resident?.last_name} owes $${lease.balance.toFixed(2)}`,
              sub: `Unit ${lease.unit?.unit_number}`,
              href: `/manager/residents/${lease.resident?.id}`,
              color: 'text-orange-600',
            })
          })
          expiredLeases.forEach(lease => {
            todayTasks.push({
              label: `Resolve expired lease: ${lease.resident?.first_name} ${lease.resident?.last_name}`,
              sub: `Unit ${lease.unit?.unit_number} — expired ${Math.abs(lease.daysUntilExpiry)}d ago`,
              href: `/manager/residents/${lease.resident?.id}`,
              color: 'text-destructive',
            })
          })
          expiringLeases30.forEach(lease => {
            todayTasks.push({
              label: `Discuss renewal: ${lease.resident?.first_name} ${lease.resident?.last_name}`,
              sub: `Unit ${lease.unit?.unit_number} — ${lease.daysUntilExpiry} days left`,
              href: `/manager/residents/${lease.resident?.id}`,
              color: 'text-orange-500',
            })
          })
          highRequests.forEach(req => {
            todayTasks.push({
              label: `Resolve: ${req.title}`,
              sub: `Unit ${req.unit?.unit_number}`,
              href: '/manager/requests',
              color: 'text-foreground',
            })
          })

          if (todayTasks.length === 0) return null

          return (
            <section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <ClipboardList className="h-5 w-5" />
                  Today&apos;s Focus
                </h2>
                <Link
                  href="/manager/walkthrough"
                  className="flex items-center gap-1.5 text-sm text-primary hover:underline"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Start Walkthrough
                </Link>
              </div>
              <div className="rounded-xl border bg-card overflow-hidden divide-y divide-border">
                {todayTasks.slice(0, 8).map((task, i) => (
                  <Link key={i} href={task.href}>
                    <div className="flex items-start gap-3 px-4 py-3 hover:bg-muted/40 transition-colors cursor-pointer">
                      <div className="mt-0.5 h-4 w-4 rounded border-2 border-muted-foreground/40 shrink-0" />
                      <div>
                        <p className={`text-sm font-medium ${task.color}`}>{task.label}</p>
                        {task.sub && (
                          <p className="text-xs text-muted-foreground mt-0.5">{task.sub}</p>
                        )}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )
        })()}

        {/* ── ALERTS SECTION ─────────────────────────────────────── */}
        {alertCount > 0 && (
          <section>
            <h2 className="text-lg font-semibold mb-3 flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              Needs Your Attention
            </h2>
            <div className="space-y-3">

              {/* Expired leases */}
              {expiredLeases.map((lease) => (
                <Link key={`exp-${lease.id}`} href={`/manager/residents/${lease.resident?.id}`}>
                  <div className="flex items-center justify-between p-4 rounded-lg border border-destructive bg-destructive/5 hover:bg-destructive/10 transition-colors cursor-pointer">
                    <div className="flex items-center gap-3">
                      <AlertCircle className="h-5 w-5 text-destructive shrink-0" />
                      <div>
                        <p className="font-medium">{lease.resident?.first_name} {lease.resident?.last_name}</p>
                        <p className="text-sm text-muted-foreground">Unit {lease.unit?.unit_number} · Lease expired {Math.abs(lease.daysUntilExpiry)}d ago</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-destructive text-destructive-foreground">Expired</Badge>
                      {lease.resident?.phone && (
                        <DashboardSmsButton
                          phone={lease.resident.phone}
                          message={`Hi ${lease.resident.first_name}, your lease at Unit ${lease.unit?.unit_number} has expired. Please contact us immediately to discuss renewal or next steps.`}
                          label="Text"
                        />
                      )}
                    </div>
                  </div>
                </Link>
              ))}

              {/* Emergency requests */}
              {emergencyRequests.map((req) => (
                <Link key={`emr-${req.id}`} href="/manager/requests">
                  <div className="flex items-center justify-between p-4 rounded-lg border border-destructive bg-destructive/5 hover:bg-destructive/10 transition-colors cursor-pointer">
                    <div className="flex items-center gap-3">
                      <AlertCircle className="h-5 w-5 text-destructive shrink-0" />
                      <div>
                        <p className="font-medium">{req.title}</p>
                        <p className="text-sm text-muted-foreground">
                          Unit {req.unit?.unit_number} · {req.resident?.first_name} {req.resident?.last_name}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-destructive text-destructive-foreground">Emergency</Badge>
                      {req.resident?.phone && (
                        <DashboardSmsButton
                          phone={req.resident.phone}
                          message={`Hi ${req.resident.first_name}, we received your emergency maintenance request: "${req.title}". We are addressing it urgently and will be in touch shortly.`}
                          label="Text"
                        />
                      )}
                    </div>
                  </div>
                </Link>
              ))}

              {/* Overdue rent */}
              {overdueResidents.map((lease) => (
                <Link key={`owe-${lease.id}`} href={`/manager/residents/${lease.resident?.id}`}>
                  <div className="flex items-center justify-between p-4 rounded-lg border border-orange-400 bg-orange-50 dark:bg-orange-950/20 hover:bg-orange-100 dark:hover:bg-orange-950/30 transition-colors cursor-pointer">
                    <div className="flex items-center gap-3">
                      <DollarSign className="h-5 w-5 text-orange-500 shrink-0" />
                      <div>
                        <p className="font-medium">{lease.resident?.first_name} {lease.resident?.last_name}</p>
                        <p className="text-sm text-muted-foreground">Unit {lease.unit?.unit_number} · Owes ${lease.balance.toFixed(2)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-orange-100 text-orange-800">${lease.balance.toFixed(2)} due</Badge>
                      {lease.resident?.phone && (
                        <DashboardSmsButton
                          phone={lease.resident.phone}
                          message={`Hi ${lease.resident.first_name}, this is a reminder that you have an outstanding balance of $${lease.balance.toFixed(2)} for Unit ${lease.unit?.unit_number}. Please submit payment as soon as possible.`}
                          label="Remind"
                        />
                      )}
                    </div>
                  </div>
                </Link>
              ))}

              {/* Leases expiring in 30 days */}
              {expiringLeases30.map((lease) => (
                <Link key={`exp30-${lease.id}`} href={`/manager/residents/${lease.resident?.id}`}>
                  <div className="flex items-center justify-between p-4 rounded-lg border border-orange-300 bg-orange-50/50 dark:bg-orange-950/10 hover:bg-orange-50 transition-colors cursor-pointer">
                    <div className="flex items-center gap-3">
                      <AlertTriangle className="h-5 w-5 text-orange-500 shrink-0" />
                      <div>
                        <p className="font-medium">{lease.resident?.first_name} {lease.resident?.last_name}</p>
                        <p className="text-sm text-muted-foreground">
                          Unit {lease.unit?.unit_number} · Lease ends {format(lease.endDate, 'MMM d')} ({lease.daysUntilExpiry}d)
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-orange-100 text-orange-800">{lease.daysUntilExpiry}d left</Badge>
                      {lease.resident?.phone && (
                        <DashboardSmsButton
                          phone={lease.resident.phone}
                          message={`Hi ${lease.resident.first_name}, your lease for Unit ${lease.unit?.unit_number} expires on ${format(lease.endDate, 'MMMM d, yyyy')}. Please contact us to discuss renewal options.`}
                          label="Renew"
                        />
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ── WATCH LIST (60 day warnings) ────────────────────────── */}
        {(expiringLeases60.length > 0 || highRequests.length > 0) && (
          <section>
            <h2 className="text-lg font-semibold mb-3 flex items-center gap-2 text-orange-500">
              <Clock className="h-5 w-5" />
              On the Radar
            </h2>
            <div className="space-y-3">
              {expiringLeases60.map((lease) => (
                <Link key={`exp60-${lease.id}`} href={`/manager/residents/${lease.resident?.id}`}>
                  <div className="flex items-center justify-between p-4 rounded-lg border bg-muted/30 hover:bg-muted/50 transition-colors cursor-pointer">
                    <div className="flex items-center gap-3">
                      <Calendar className="h-5 w-5 text-muted-foreground shrink-0" />
                      <div>
                        <p className="font-medium">{lease.resident?.first_name} {lease.resident?.last_name}</p>
                        <p className="text-sm text-muted-foreground">
                          Unit {lease.unit?.unit_number} · Lease ends {format(lease.endDate, 'MMM d')} ({lease.daysUntilExpiry}d)
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline">{lease.daysUntilExpiry}d left</Badge>
                  </div>
                </Link>
              ))}
              {highRequests.map((req) => (
                <Link key={`high-${req.id}`} href="/manager/requests">
                  <div className="flex items-center justify-between p-4 rounded-lg border bg-muted/30 hover:bg-muted/50 transition-colors cursor-pointer">
                    <div className="flex items-center gap-3">
                      <Wrench className="h-5 w-5 text-muted-foreground shrink-0" />
                      <div>
                        <p className="font-medium">{req.title}</p>
                        <p className="text-sm text-muted-foreground">
                          Unit {req.unit?.unit_number} · {req.resident?.first_name} {req.resident?.last_name}
                        </p>
                      </div>
                    </div>
                    <Badge className="bg-orange-100 text-orange-800">High</Badge>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ── ALL CLEAR ───────────────────────────────────────────── */}
        {alertCount === 0 && (
          <div className="flex flex-col items-center justify-center py-10 gap-3 text-center">
            <CheckCircle2 className="h-12 w-12 text-green-500" />
            <p className="text-xl font-semibold">All clear</p>
            <p className="text-muted-foreground text-sm">No overdue rent, no expiring leases, no emergencies.</p>
          </div>
        )}

        {/* ── PORTFOLIO STATS ─────────────────────────────────────── */}
        <section>
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Portfolio At a Glance
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Link href="/manager/residents">
              <Card className="hover:bg-muted/50 transition-colors cursor-pointer">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Residents</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{residents?.length ?? 0}</div>
                  <p className="text-xs text-muted-foreground">{activeLeases?.length ?? 0} active leases</p>
                </CardContent>
              </Card>
            </Link>
            <Link href="/manager/ledger">
              <Card className="hover:bg-muted/50 transition-colors cursor-pointer">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Monthly Rent</CardTitle>
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">${totalMonthlyRent.toLocaleString()}</div>
                  <p className="text-xs text-muted-foreground">expected this month</p>
                </CardContent>
              </Card>
            </Link>
            <Link href="/manager/ledger">
              <Card className={`hover:bg-muted/50 transition-colors cursor-pointer ${totalOutstanding > 0 ? 'border-orange-400' : ''}`}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Outstanding</CardTitle>
                  <AlertTriangle className={`h-4 w-4 ${totalOutstanding > 0 ? 'text-orange-500' : 'text-muted-foreground'}`} />
                </CardHeader>
                <CardContent>
                  <div className={`text-3xl font-bold ${totalOutstanding > 0 ? 'text-orange-500' : ''}`}>
                    ${totalOutstanding.toFixed(2)}
                  </div>
                  <p className="text-xs text-muted-foreground">{overdueResidents.length} resident{overdueResidents.length !== 1 ? 's' : ''} behind</p>
                </CardContent>
              </Card>
            </Link>
            <Link href="/manager/requests">
              <Card className="hover:bg-muted/50 transition-colors cursor-pointer">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Open Requests</CardTitle>
                  <Wrench className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{pendingRequests?.length ?? 0}</div>
                  <p className="text-xs text-muted-foreground">
                    {emergencyRequests.length > 0 ? `${emergencyRequests.length} emergency` : 'none critical'}
                  </p>
                </CardContent>
              </Card>
            </Link>
          </div>
        </section>

        {/* ── RESIDENTS GRID ──────────────────────────────────────── */}
        <section>
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <Users className="h-5 w-5" />
            Your Residents
          </h2>
          {leasesWithData.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No active leases yet. Invite your first resident to get started.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {leasesWithData.map((lease) => {
                const isOverdue = lease.balance > 0
                const isExpiring = lease.daysUntilExpiry >= 0 && lease.daysUntilExpiry <= 30
                const isExpired = lease.daysUntilExpiry < 0
                const openRequests = (pendingRequests ?? []).filter((r) => r.resident?.id === lease.resident?.id)

                return (
                  <Link key={lease.id} href={`/manager/residents/${lease.resident?.id}`}>
                    <Card className={`hover:bg-muted/50 transition-colors cursor-pointer h-full ${
                      isExpired ? 'border-destructive' :
                      isExpiring || isOverdue ? 'border-orange-400' : ''
                    }`}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <p className="font-semibold">
                              {lease.resident?.first_name} {lease.resident?.last_name}
                            </p>
                            <p className="text-sm text-muted-foreground flex items-center gap-1">
                              <Home className="h-3 w-3" />
                              Unit {lease.unit?.unit_number} · ${lease.monthly_rent}/mo
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            {isExpired && <Badge className="bg-destructive text-destructive-foreground text-xs">Expired</Badge>}
                            {isExpiring && !isExpired && <Badge className="bg-orange-100 text-orange-800 text-xs">{lease.daysUntilExpiry}d left</Badge>}
                            {!isExpired && !isExpiring && <Badge variant="outline" className="text-xs text-green-600 border-green-400">Active</Badge>}
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-sm border-t pt-3">
                          <div className={`flex items-center gap-1 font-medium ${isOverdue ? 'text-orange-500' : 'text-green-600'}`}>
                            <DollarSign className="h-3 w-3" />
                            {isOverdue ? `$${lease.balance.toFixed(2)} due` : 'Paid up'}
                          </div>
                          <div className="flex items-center gap-3 text-muted-foreground">
                            {openRequests.length > 0 && (
                              <span className="flex items-center gap-1">
                                <Wrench className="h-3 w-3" />
                                {openRequests.length}
                              </span>
                            )}
                            <span className="text-xs">
                              Expires {format(lease.endDate, 'MMM yyyy')}
                            </span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                )
              })}
            </div>
          )}
        </section>

        {/* ── RECENT NOTES ────────────────────────────────────────── */}
        {recentNotes && recentNotes.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Recent Notes
              </h2>
              <Link href="/manager/notes" className="text-sm text-primary hover:underline">View all</Link>
            </div>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {recentNotes.map((note) => (
                <Card key={note.id} className="hover:bg-muted/50 transition-colors">
                  <CardContent className="p-4">
                    <p className="text-xs text-muted-foreground mb-2">
                      {note.resident ? `${note.resident.first_name} ${note.resident.last_name} · ` : ''}
                      {format(parseISO(note.created_at), 'MMM d')}
                    </p>
                    <p className="text-sm line-clamp-3">{note.content}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        )}

      </div>
    </div>
  )
}

