import { createClient } from '@/lib/supabase/server'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { LedgerList } from '@/components/manager/ledger-list'
import { AddTransactionDialog } from '@/components/manager/add-transaction-dialog'

export default async function LedgerPage() {
  const supabase = await createClient()

  const { data: leases } = await supabase
    .from('leases')
    .select(`
      *,
      unit:units(unit_number),
      resident:profiles(id, first_name, last_name, email),
      transactions:transactions(*)
    `)
    .eq('status', 'active')
    .order('created_at', { ascending: false })

  // Calculate balances for each lease
  const leasesWithBalances = (leases || []).map((lease) => {
    const transactions = lease.transactions || []
    let balance = 0
    
    transactions.forEach((tx: { type: string; amount: number }) => {
      if (tx.type === 'rent_due' || tx.type === 'late_fee' || tx.type === 'other') {
        balance += tx.amount
      } else if (tx.type === 'payment' || tx.type === 'credit') {
        balance -= tx.amount
      }
    })

    return { ...lease, balance }
  })

  return (
    <div className="flex flex-col h-full">
      <header className="flex items-center justify-between gap-4 border-b bg-card px-6 py-4">
        <div className="flex items-center gap-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-2xl font-semibold text-card-foreground">Rent Ledger</h1>
            <p className="text-sm text-muted-foreground">Track payments and balances for each resident</p>
          </div>
        </div>
        <AddTransactionDialog leases={leases || []} />
      </header>

      <div className="flex-1 p-6">
        <LedgerList leases={leasesWithBalances} />
      </div>
    </div>
  )
}
