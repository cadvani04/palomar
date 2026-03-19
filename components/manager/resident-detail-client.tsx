'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { Profile, Lease, Unit, Transaction, Note, ServiceRequest } from '@/lib/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs'
import {
  Phone,
  Mail,
  Home,
  Calendar,
  DollarSign,
  FileText,
  Wrench,
  MessageSquare,
  ArrowDownCircle,
  ArrowUpCircle,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
  Mic,
  Plus,
  Trash2,
  UserMinus,
} from 'lucide-react'
import { format, differenceInDays, parseISO } from 'date-fns'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { removeResident } from '@/app/actions/auth'

interface ResidentDetailProps {
  resident: Profile
  lease: (Lease & { unit: Unit; transactions: Transaction[] }) | null
  notes: (Note & { resident: Pick<Profile, 'first_name' | 'last_name'> | null })[]
  requests: (ServiceRequest & { unit: Pick<Unit, 'unit_number'> })[]
}

const priorityColors: Record<string, string> = {
  low: 'bg-muted text-muted-foreground',
  medium: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  high: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300',
  emergency: 'bg-destructive text-destructive-foreground',
}

const statusColors: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
  in_progress: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  completed: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  cancelled: 'bg-muted text-muted-foreground',
}

export function ResidentDetailClient({ resident, lease, notes, requests }: ResidentDetailProps) {
  const router = useRouter()
  const supabase = createClient()

  // SMS state
  const [smsOpen, setSmsOpen] = useState(false)
  const [smsMessage, setSmsMessage] = useState('')
  const [smsSending, setSmsSending] = useState(false)
  const [smsResult, setSmsResult] = useState<string | null>(null)
  const [quickSmsResult, setQuickSmsResult] = useState<string | null>(null)

  // Note state
  const [noteOpen, setNoteOpen] = useState(false)
  const [noteContent, setNoteContent] = useState('')
  const [noteSaving, setNoteSaving] = useState(false)
  const [noteError, setNoteError] = useState<string | null>(null)
  const [deleteNoteId, setDeleteNoteId] = useState<string | null>(null)

  const deleteNote = async (id: string) => {
    await supabase.from('notes').delete().eq('id', id)
    setDeleteNoteId(null)
    router.refresh()
  }

  // Remove resident state
  const [removeOpen, setRemoveOpen] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [removeError, setRemoveError] = useState<string | null>(null)

  const handleRemoveResident = async () => {
    setRemoving(true)
    setRemoveError(null)
    const result = await removeResident(resident.id)
    if (result.error) {
      setRemoveError(result.error)
      setRemoving(false)
      return
    }
    router.push('/manager/residents')
    router.refresh()
  }

  // Transaction state
  const [txOpen, setTxOpen] = useState(false)
  const [txType, setTxType] = useState('payment')
  const [txAmount, setTxAmount] = useState('')
  const [txDesc, setTxDesc] = useState('')
  const [txSaving, setTxSaving] = useState(false)

  const balance = (lease?.transactions ?? []).reduce((acc, tx) => {
    if (tx.type === 'rent_due' || tx.type === 'late_fee' || tx.type === 'other') return acc + tx.amount
    if (tx.type === 'payment' || tx.type === 'credit') return acc - tx.amount
    return acc
  }, 0)

  const leaseEndDate = lease?.end_date ? parseISO(lease.end_date) : null
  const daysUntilExpiry = leaseEndDate ? differenceInDays(leaseEndDate, new Date()) : null

  const leaseExpiryStatus =
    daysUntilExpiry === null ? null
    : daysUntilExpiry < 0 ? 'expired'
    : daysUntilExpiry <= 30 ? 'critical'
    : daysUntilExpiry <= 60 ? 'warning'
    : 'ok'

  const sendSms = async (presetMsg?: string) => {
    const msg = presetMsg ?? smsMessage
    const isQuickAction = !!presetMsg
    if (!resident.phone || !msg.trim()) return
    setSmsSending(true)
    setSmsResult(null)
    setQuickSmsResult(null)
    try {
      const res = await fetch('/api/send-sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: resident.phone, message: msg }),
      })
      const data = await res.json()
      if (data.success) {
        if (isQuickAction) {
          setQuickSmsResult('✓ Message sent!')
          setTimeout(() => setQuickSmsResult(null), 3000)
        } else {
          setSmsResult('✓ Message sent!')
          setSmsMessage('')
          setTimeout(() => { setSmsOpen(false); setSmsResult(null) }, 1500)
        }
      } else {
        const errMsg = `✗ ${data.error}`
        if (isQuickAction) {
          setQuickSmsResult(errMsg)
          setTimeout(() => setQuickSmsResult(null), 6000)
        } else {
          setSmsResult(errMsg)
        }
      }
    } catch {
      const errMsg = '✗ Failed to send'
      if (isQuickAction) {
        setQuickSmsResult(errMsg)
        setTimeout(() => setQuickSmsResult(null), 6000)
      } else {
        setSmsResult(errMsg)
      }
    }
    setSmsSending(false)
  }

  const saveNote = async () => {
    if (!noteContent.trim()) return
    setNoteSaving(true)
    setNoteError(null)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setNoteError('Not authenticated. Please refresh and try again.')
      setNoteSaving(false)
      return
    }

    const { error } = await supabase.from('notes').insert({
      resident_id: resident.id,
      content: noteContent,
      is_voice_note: false,
      created_by: user.id,
    })

    if (error) {
      setNoteError(error.message)
      setNoteSaving(false)
      return
    }

    setNoteContent('')
    setNoteOpen(false)
    setNoteSaving(false)
    router.refresh()
  }

  const saveTransaction = async () => {
    if (!txAmount || !lease) return
    setTxSaving(true)
    await supabase.from('transactions').insert({
      lease_id: lease.id,
      type: txType,
      amount: parseFloat(txAmount),
      description: txDesc || null,
      transaction_date: new Date().toISOString().split('T')[0],
    })
    setTxAmount('')
    setTxDesc('')
    setTxOpen(false)
    setTxSaving(false)
    router.refresh()
  }

  const fullName = `${resident.first_name || ''} ${resident.last_name || ''}`.trim() || 'Resident'

  return (
    <div className="flex flex-col h-full">
      <header className="flex items-center gap-4 border-b bg-card px-6 py-4">
        <SidebarTrigger />
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-card-foreground">{fullName}</h1>
          <p className="text-sm text-muted-foreground">
            {lease ? `Unit ${lease.unit?.unit_number} · $${lease.monthly_rent}/mo` : 'No active lease'}
          </p>
        </div>
        <div className="flex gap-2">
          {resident.phone && (
            <Button variant="outline" size="sm" onClick={() => { setSmsOpen(true); setSmsMessage('') }}>
              <MessageSquare className="h-4 w-4 mr-1" />
              Text
            </Button>
          )}
          <Button size="sm" onClick={() => setNoteOpen(true)}>
            <Plus className="h-4 w-4 mr-1" />
            Note
          </Button>
          <Button variant="destructive" size="sm" onClick={() => setRemoveOpen(true)}>
            <UserMinus className="h-4 w-4 mr-1" />
            Remove
          </Button>
        </div>
      </header>

      <div className="flex-1 p-6 overflow-auto space-y-6">
        {/* Top Status Row */}
        <div className="grid gap-4 md:grid-cols-3">
          {/* Contact Card */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Contact</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {resident.email && (
                <div className="flex items-center gap-2 text-sm">
                  <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                  <a href={`mailto:${resident.email}`} className="text-primary hover:underline truncate">{resident.email}</a>
                </div>
              )}
              {resident.phone && (
                <div className="flex items-center gap-2 text-sm">
                  <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
                  <a href={`tel:${resident.phone}`} className="text-primary hover:underline">{resident.phone}</a>
                </div>
              )}
              {!resident.email && !resident.phone && (
                <p className="text-sm text-muted-foreground">No contact info</p>
              )}
            </CardContent>
          </Card>

          {/* Lease Card */}
          <Card className={leaseExpiryStatus === 'expired' || leaseExpiryStatus === 'critical' ? 'border-destructive' : leaseExpiryStatus === 'warning' ? 'border-orange-400' : ''}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
                <Home className="h-4 w-4" />
                Lease
                {leaseExpiryStatus === 'expired' && <Badge className="bg-destructive text-destructive-foreground text-xs">Expired</Badge>}
                {leaseExpiryStatus === 'critical' && <Badge className="bg-destructive text-destructive-foreground text-xs">{daysUntilExpiry}d left</Badge>}
                {leaseExpiryStatus === 'warning' && <Badge className="bg-orange-100 text-orange-800 text-xs">{daysUntilExpiry}d left</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              {lease ? (
                <>
                  <p><span className="text-muted-foreground">Unit:</span> {lease.unit?.unit_number}</p>
                  <p><span className="text-muted-foreground">Start:</span> {format(parseISO(lease.start_date), 'MMM d, yyyy')}</p>
                  <p><span className="text-muted-foreground">End:</span> {format(parseISO(lease.end_date), 'MMM d, yyyy')}</p>
                  <p><span className="text-muted-foreground">Rent:</span> ${lease.monthly_rent}/mo</p>
                  <p><span className="text-muted-foreground">Deposit:</span> ${lease.security_deposit}</p>
                </>
              ) : (
                <p className="text-muted-foreground">No active lease</p>
              )}
            </CardContent>
          </Card>

          {/* Balance Card */}
          <Card className={balance > 0 ? 'border-destructive' : ''}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                Balance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className={`text-3xl font-bold ${balance > 0 ? 'text-destructive' : balance < 0 ? 'text-green-600' : 'text-muted-foreground'}`}>
                {balance > 0 ? `+$${balance.toFixed(2)}` : balance < 0 ? `-$${Math.abs(balance).toFixed(2)} credit` : '$0.00'}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {balance > 0 ? 'Owes' : balance < 0 ? 'Overpaid / Credit' : 'All paid up'}
              </p>
              {lease && (
                <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => setTxOpen(true)}>
                  <Plus className="h-3 w-3 mr-1" />
                  Add Transaction
                </Button>
              )}
            </CardContent>
          </Card>
        </div>

        {/* SMS Quick Actions */}
        {resident.phone && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
                <MessageSquare className="h-4 w-4" />
                Quick SMS Reminders
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => sendSms(`Hi ${resident.first_name}, this is a reminder that your rent of $${lease?.monthly_rent ?? ''} is due. Please submit payment at your earliest convenience.`)}
                >
                  💰 Rent Reminder
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => sendSms(`Hi ${resident.first_name}, your lease is expiring on ${leaseEndDate ? format(leaseEndDate, 'MMMM d, yyyy') : 'soon'}. Please contact us to discuss renewal options.`)}
                >
                  📋 Lease Renewal
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => sendSms(`Hi ${resident.first_name}, your account has an outstanding balance of $${balance.toFixed(2)}. Please contact us to arrange payment and avoid late fees.`)}
                >
                  ⚠️ Balance Due
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => { setSmsOpen(true); setSmsMessage('') }}
                >
                  ✏️ Custom Message
                </Button>
              </div>
              {quickSmsResult && (
                <p className={`mt-2 text-sm font-medium ${quickSmsResult.startsWith('✓') ? 'text-green-600' : 'text-destructive'}`}>
                  {quickSmsResult}
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Tabs: Ledger, Notes, Service Requests */}
        <Tabs defaultValue="ledger">
          <TabsList>
            <TabsTrigger value="ledger">
              <DollarSign className="h-4 w-4 mr-1" />
              Ledger ({(lease?.transactions ?? []).length})
            </TabsTrigger>
            <TabsTrigger value="notes">
              <FileText className="h-4 w-4 mr-1" />
              Notes ({notes.length})
            </TabsTrigger>
            <TabsTrigger value="requests">
              <Wrench className="h-4 w-4 mr-1" />
              Requests ({requests.length})
            </TabsTrigger>
          </TabsList>

          {/* Ledger Tab */}
          <TabsContent value="ledger" className="mt-4">
            <Card>
              <CardContent className="pt-4">
                {(lease?.transactions ?? []).length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">No transactions yet</p>
                ) : (
                  <div className="space-y-2">
                    {[...(lease?.transactions ?? [])]
                      .sort((a, b) => new Date(b.transaction_date).getTime() - new Date(a.transaction_date).getTime())
                      .map((tx) => (
                        <div key={tx.id} className="flex items-center justify-between py-3 border-b last:border-0">
                          <div className="flex items-center gap-3">
                            {tx.type === 'payment' || tx.type === 'credit' ? (
                              <ArrowDownCircle className="h-5 w-5 text-green-500 shrink-0" />
                            ) : (
                              <ArrowUpCircle className="h-5 w-5 text-destructive shrink-0" />
                            )}
                            <div>
                              <p className="text-sm font-medium capitalize">{tx.type.replace('_', ' ')}</p>
                              <p className="text-xs text-muted-foreground">
                                {format(parseISO(tx.transaction_date), 'MMM d, yyyy')}
                                {tx.description && ` · ${tx.description}`}
                              </p>
                            </div>
                          </div>
                          <span className={`font-semibold ${tx.type === 'payment' || tx.type === 'credit' ? 'text-green-600' : 'text-foreground'}`}>
                            {tx.type === 'payment' || tx.type === 'credit' ? '-' : '+'}${tx.amount.toFixed(2)}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Notes Tab */}
          <TabsContent value="notes" className="mt-4">
            <div className="space-y-3">
              {notes.length === 0 ? (
                <Card>
                  <CardContent className="py-8 text-center text-muted-foreground">No notes yet. Add one above.</CardContent>
                </Card>
              ) : (
                notes.map((note) => (
                  <Card key={note.id}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {format(parseISO(note.created_at), 'MMM d, yyyy h:mm a')}
                        </span>
                        <div className="flex items-center gap-2">
                          {note.is_voice_note && (
                            <Badge variant="secondary" className="text-xs">
                              <Mic className="h-3 w-3 mr-1" />
                              Voice
                            </Badge>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-muted-foreground hover:text-destructive"
                            onClick={() => setDeleteNoteId(note.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                      <p className="text-sm leading-relaxed">{note.content}</p>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </TabsContent>

          {/* Requests Tab */}
          <TabsContent value="requests" className="mt-4">
            <div className="space-y-3">
              {requests.length === 0 ? (
                <Card>
                  <CardContent className="py-8 text-center text-muted-foreground">No service requests</CardContent>
                </Card>
              ) : (
                requests.map((req) => (
                  <Card key={req.id}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <p className="font-medium">{req.title}</p>
                            <Badge className={priorityColors[req.priority]}>{req.priority}</Badge>
                            <Badge className={statusColors[req.status]}>{req.status.replace('_', ' ')}</Badge>
                          </div>
                          {req.description && <p className="text-sm text-muted-foreground">{req.description}</p>}
                          <p className="text-xs text-muted-foreground mt-1">
                            <Calendar className="h-3 w-3 inline mr-1" />
                            {format(parseISO(req.created_at), 'MMM d, yyyy')}
                          </p>
                          {req.manager_notes && (
                            <p className="text-xs mt-2 p-2 bg-muted rounded italic">Note: {req.manager_notes}</p>
                          )}
                        </div>
                        {req.status !== 'completed' && req.status !== 'cancelled' ? (
                          <AlertCircle className="h-5 w-5 text-orange-500 shrink-0" />
                        ) : (
                          <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* SMS Dialog */}
      <Dialog open={smsOpen} onOpenChange={setSmsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Text {fullName}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">To: {resident.phone}</p>
            <Textarea
              value={smsMessage}
              onChange={(e) => setSmsMessage(e.target.value)}
              placeholder="Type your message..."
              rows={4}
            />
            {smsResult && (
              <p className={`text-sm ${smsResult.startsWith('✓') ? 'text-green-600' : 'text-destructive'}`}>{smsResult}</p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSmsOpen(false)}>Cancel</Button>
              <Button onClick={() => sendSms()} disabled={smsSending || !smsMessage.trim()}>
                {smsSending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Send
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Note Dialog */}
      <Dialog open={noteOpen} onOpenChange={(o) => { setNoteOpen(o); if (!o) setNoteError(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Note for {fullName}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Textarea
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Enter note..."
              rows={5}
            />
            {noteError && (
              <p className="text-sm text-destructive">{noteError}</p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setNoteOpen(false)}>Cancel</Button>
              <Button onClick={saveNote} disabled={noteSaving || !noteContent.trim()}>
                {noteSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Save Note
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Note Confirm */}
      <AlertDialog open={!!deleteNoteId} onOpenChange={(o) => !o && setDeleteNoteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete note?</AlertDialogTitle>
            <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteNoteId && deleteNote(deleteNoteId)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Remove Resident Confirm */}
      <AlertDialog open={removeOpen} onOpenChange={(o) => { setRemoveOpen(o); if (!o) setRemoveError(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {fullName}?</AlertDialogTitle>
            <AlertDialogDescription>
              This will terminate their lease, free up their unit, and delete their account.
              All ledger history, notes, and service requests will be kept on record.
              They can be re-invited at any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {removeError && (
            <p className="text-sm text-destructive px-1">{removeError}</p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removing}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleRemoveResident}
              disabled={removing}
            >
              {removing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Remove Resident
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Add Transaction Dialog */}
      <Dialog open={txOpen} onOpenChange={setTxOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Transaction</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Select value={txType} onValueChange={setTxType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="rent_due">Rent Due</SelectItem>
                <SelectItem value="payment">Payment</SelectItem>
                <SelectItem value="late_fee">Late Fee</SelectItem>
                <SelectItem value="credit">Credit</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
            <Input
              type="number"
              placeholder="Amount"
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
            />
            <Input
              placeholder="Description (optional)"
              value={txDesc}
              onChange={(e) => setTxDesc(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setTxOpen(false)}>Cancel</Button>
              <Button onClick={saveTransaction} disabled={txSaving || !txAmount}>
                {txSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Save
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
