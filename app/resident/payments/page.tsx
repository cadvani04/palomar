import { createClient } from '@/lib/supabase/server'
import { ReportPaymentClient } from '@/components/resident/report-payment-client'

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

  const { data: lease } = await supabase
    .from('leases')
    .select('*, unit:units(*)')
    .eq('resident_id', user?.id)
    .eq('status', 'active')
    .single()

  const { data: transactions } = await supabase
    .from('transactions')
    .select('*')
    .eq('lease_id', lease?.id ?? '')
    .order('transaction_date', { ascending: false })

  let balance = 0
  let totalPaid = 0
  let totalDue = 0

  for (const tx of transactions ?? []) {
    if (tx.type === 'rent_due' || tx.type === 'late_fee' || tx.type === 'other') {
      balance += tx.amount
      totalDue += tx.amount
    } else if (tx.type === 'payment' || tx.type === 'credit') {
      balance -= tx.amount
      totalPaid += tx.amount
    }
  }

  return (
    <ReportPaymentClient
      lease={lease}
      transactions={transactions ?? []}
      balance={balance}
      totalPaid={totalPaid}
      totalDue={totalDue}
      transactionTypeLabels={transactionTypeLabels}
    />
  )
}
