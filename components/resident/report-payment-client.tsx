'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Empty } from '@/components/ui/empty'
import {
  DollarSign,
  ArrowUpCircle,
  ArrowDownCircle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Send,
} from 'lucide-react'
import { format, parseISO } from 'date-fns'
import type { Lease, Unit, Transaction } from '@/lib/types'

interface ReportPaymentClientProps {
  lease: (Lease & { unit: Unit }) | null
  transactions: Transaction[]
  balance: number
  totalPaid: number
  totalDue: number
  transactionTypeLabels: Record<string, string>
}

const PAYMENT_METHODS = [
  'Check',
  'Money Order',
  'Zelle',
  'Venmo',
  'Cash',
  'Bank Transfer',
  'Other',
]

export function ReportPaymentClient({
  lease,
  transactions,
  balance,
  totalPaid,
  totalDue,
  transactionTypeLabels,
}: ReportPaymentClientProps) {
  const router = useRouter()
  const supabase = createClient()

  const [open, setOpen] = useState(false)
  const [method, setMethod] = useState('')
  const [amount, setAmount] = useState(balance > 0 ? balance.toFixed(2) : '')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [confirmation, setConfirmation] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!lease) return
    setSaving(true)
    setError(null)

    const description = [
      method && `Via ${method}`,
      confirmation && `Ref: ${confirmation}`,
      notes,
    ].filter(Boolean).join(' · ')

    const { error } = await supabase.from('transactions').insert({
      lease_id: lease.id,
      type: 'payment',
      amount: parseFloat(amount),
      payment_method: method || null,
      description: description || null,
      transaction_date: date,
    })

    if (error) {
      setError(error.message)
      setSaving(false)
      return
    }

    setSubmitted(true)
    setSaving(false)
    setTimeout(() => {
      setOpen(false)
      setSubmitted(false)
      router.refresh()
    }, 2000)
  }

  const openDialog = () => {
    setAmount(balance > 0 ? balance.toFixed(2) : '')
    setMethod('')
    setDate(new Date().toISOString().split('T')[0])
    setConfirmation('')
    setNotes('')
    setError(null)
    setSubmitted(false)
    setOpen(true)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Payments</h1>
          <p className="text-muted-foreground">
            {lease ? `Unit ${lease.unit?.unit_number} · $${lease.monthly_rent}/mo` : 'No active lease'}
          </p>
        </div>
        {lease && (
          <Button onClick={openDialog} size="lg">
            <Send className="mr-2 h-4 w-4" />
            Report a Payment
          </Button>
        )}
      </div>

      {/* Balance Hero */}
      <Card className={balance > 0 ? 'border-destructive bg-destructive/5' : balance < 0 ? 'border-green-400 bg-green-50 dark:bg-green-950/20' : 'border-green-400 bg-green-50 dark:bg-green-950/20'}>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-1">Current Balance</p>
              <p className={`text-5xl font-bold ${balance > 0 ? 'text-destructive' : 'text-green-600'}`}>
                ${Math.abs(balance).toFixed(2)}
              </p>
              <p className="text-sm mt-2">
                {balance > 0 ? (
                  <span className="flex items-center gap-1 text-destructive font-medium">
                    <AlertCircle className="h-4 w-4" />
                    Outstanding — please submit payment
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-green-600 font-medium">
                    <CheckCircle2 className="h-4 w-4" />
                    {balance < 0 ? `$${Math.abs(balance).toFixed(2)} credit on account` : 'All paid up — you\'re good!'}
                  </span>
                )}
              </p>
            </div>
            {balance > 0 && lease && (
              <Button onClick={openDialog} variant="destructive" size="lg">
                Pay ${balance.toFixed(2)}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Summary Row */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Charged</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">${totalDue.toFixed(2)}</p>
            <p className="text-xs text-muted-foreground">rent, fees & charges</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Paid</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-600">${totalPaid.toFixed(2)}</p>
            <p className="text-xs text-muted-foreground">payments received</p>
          </CardContent>
        </Card>
      </div>

      {/* Payment Instructions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">How to Pay</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>💳 <strong>Zelle / Venmo</strong> — Send to your property manager and report it here</p>
          <p>✉️ <strong>Check / Money Order</strong> — Mail or drop off, then report it here</p>
          <p>🏦 <strong>Bank Transfer</strong> — Contact your manager for account details</p>
          <p className="text-xs pt-2 border-t">After submitting, your payment will appear in your history once confirmed by management.</p>
        </CardContent>
      </Card>

      {/* Transaction History */}
      <Card>
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
          <CardDescription>All charges and payments on your account</CardDescription>
        </CardHeader>
        <CardContent>
          {transactions.length === 0 ? (
            <Empty>
              <Empty.Icon><DollarSign className="h-10 w-10" /></Empty.Icon>
              <Empty.Title>No transactions yet</Empty.Title>
              <Empty.Description>Your payment history will appear here</Empty.Description>
            </Empty>
          ) : (
            <div className="space-y-2">
              {transactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                  <div className="flex items-center gap-3">
                    {tx.type === 'payment' || tx.type === 'credit' ? (
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30 shrink-0">
                        <ArrowDownCircle className="h-5 w-5 text-green-600" />
                      </div>
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10 shrink-0">
                        <ArrowUpCircle className="h-5 w-5 text-destructive" />
                      </div>
                    )}
                    <div>
                      <p className="font-medium">{transactionTypeLabels[tx.type] ?? tx.type}</p>
                      <p className="text-sm text-muted-foreground">
                        {format(parseISO(tx.transaction_date), 'MMMM d, yyyy')}
                        {tx.description && ` · ${tx.description}`}
                      </p>
                    </div>
                  </div>
                  <span className={`text-lg font-semibold ${
                    tx.type === 'payment' || tx.type === 'credit' ? 'text-green-600' : 'text-foreground'
                  }`}>
                    {tx.type === 'payment' || tx.type === 'credit' ? '-' : '+'}${tx.amount.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Report Payment Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Report a Payment</DialogTitle>
            <DialogDescription>
              Let your property manager know you&apos;ve submitted payment.
            </DialogDescription>
          </DialogHeader>

          {submitted ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <CheckCircle2 className="h-12 w-12 text-green-500" />
              <p className="font-semibold text-lg">Payment reported!</p>
              <p className="text-sm text-muted-foreground">Management will confirm and update your balance.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <FieldGroup>
                <Field>
                  <FieldLabel>Amount ($)</FieldLabel>
                  <Input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel>Payment Method</FieldLabel>
                  <Select value={method} onValueChange={setMethod}>
                    <SelectTrigger>
                      <SelectValue placeholder="How did you pay?" />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYMENT_METHODS.map((m) => (
                        <SelectItem key={m} value={m}>{m}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel>Date of Payment</FieldLabel>
                  <Input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel>Confirmation / Reference # <span className="text-muted-foreground font-normal">(optional)</span></FieldLabel>
                  <Input
                    value={confirmation}
                    onChange={(e) => setConfirmation(e.target.value)}
                    placeholder="e.g. Zelle confirmation number"
                  />
                </Field>
                <Field>
                  <FieldLabel>Notes <span className="text-muted-foreground font-normal">(optional)</span></FieldLabel>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Any additional details..."
                    rows={2}
                  />
                </Field>
              </FieldGroup>

              {error && <p className="mt-3 text-sm text-destructive">{error}</p>}

              <div className="mt-6 flex justify-end gap-3">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={saving || !amount}>
                  {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Submitting…</> : 'Submit Payment Report'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
