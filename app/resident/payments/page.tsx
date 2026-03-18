import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Empty } from '@/components/ui/empty'
import { DollarSign, ArrowUpCircle, ArrowDownCircle } from 'lucide-react'
import { format } from 'date-fns'

const transactionTypeLabels: Record<string, string> = {
  rent_due: 'Rent Due',
  payment: 'Payment',
  late_fee: 'Late Fee',
  credit: 'Credit',
  other: 'Other',
}

export default async function ResidentPaymentsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Get active lease
  const { data: lease } = await supabase
    .from('leases')
    .select('*')
    .eq('resident_id', user?.id)
    .eq('status', 'active')
    .single()

  // Get all transactions for this lease
  const { data: transactions } = await supabase
    .from('transactions')
    .select('*')
    .eq('lease_id', lease?.id)
    .order('transaction_date', { ascending: false })

  // Calculate balance
  let balance = 0
  let totalPaid = 0
  let totalDue = 0

  if (transactions) {
    transactions.forEach((tx) => {
      if (tx.type === 'rent_due' || tx.type === 'late_fee' || tx.type === 'other') {
        balance += tx.amount
        totalDue += tx.amount
      } else if (tx.type === 'payment' || tx.type === 'credit') {
        balance -= tx.amount
        totalPaid += tx.amount
      }
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Payment History</h1>
        <p className="text-muted-foreground">View your rent charges and payment history</p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Current Balance</CardTitle>
          </CardHeader>
          <CardContent>
            <p className={`text-2xl font-bold ${balance > 0 ? 'text-destructive' : balance < 0 ? 'text-accent' : ''}`}>
              ${Math.abs(balance).toFixed(2)}
              {balance > 0 && <Badge variant="destructive" className="ml-2">Due</Badge>}
              {balance < 0 && <Badge className="ml-2">Credit</Badge>}
              {balance === 0 && <Badge variant="secondary" className="ml-2">Paid</Badge>}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Charged</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">${totalDue.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Paid</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-accent">${totalPaid.toFixed(2)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Transaction List */}
      <Card>
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
          <CardDescription>All charges and payments on your account</CardDescription>
        </CardHeader>
        <CardContent>
          {!transactions || transactions.length === 0 ? (
            <Empty>
              <Empty.Icon>
                <DollarSign className="h-10 w-10" />
              </Empty.Icon>
              <Empty.Title>No transactions yet</Empty.Title>
              <Empty.Description>
                Your payment history will appear here
              </Empty.Description>
            </Empty>
          ) : (
            <div className="space-y-2">
              {transactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                  <div className="flex items-center gap-3">
                    {tx.type === 'payment' || tx.type === 'credit' ? (
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent/20">
                        <ArrowDownCircle className="h-5 w-5 text-accent" />
                      </div>
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10">
                        <ArrowUpCircle className="h-5 w-5 text-destructive" />
                      </div>
                    )}
                    <div>
                      <p className="font-medium">{transactionTypeLabels[tx.type]}</p>
                      <p className="text-sm text-muted-foreground">
                        {format(new Date(tx.transaction_date), 'MMMM d, yyyy')}
                        {tx.description && ` • ${tx.description}`}
                      </p>
                    </div>
                  </div>
                  <span className={`text-lg font-semibold ${
                    tx.type === 'payment' || tx.type === 'credit' ? 'text-accent' : 'text-foreground'
                  }`}>
                    {tx.type === 'payment' || tx.type === 'credit' ? '-' : '+'}${tx.amount.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
