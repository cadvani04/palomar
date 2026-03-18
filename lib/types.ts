// Database types for the property management app

export type UserRole = 'manager' | 'resident'

export interface Profile {
  id: string
  role: UserRole
  first_name: string | null
  last_name: string | null
  phone: string | null
  email: string | null
  created_at: string
}

export interface Unit {
  id: string
  unit_number: string
  building: string | null
  bedrooms: number
  bathrooms: number
  square_feet: number | null
  status: 'vacant' | 'occupied' | 'maintenance'
  created_at: string
}

export interface Lease {
  id: string
  unit_id: string
  resident_id: string
  start_date: string
  end_date: string
  monthly_rent: number
  security_deposit: number
  status: 'active' | 'expired' | 'terminated'
  created_at: string
  // Joined data
  unit?: Unit
  resident?: Profile
}

export type TransactionType = 'rent_due' | 'payment' | 'late_fee' | 'credit' | 'other'

export interface Transaction {
  id: string
  lease_id: string
  type: TransactionType
  amount: number
  description: string | null
  payment_method: string | null
  transaction_date: string
  created_at: string
  created_by: string | null
  // Joined data
  lease?: Lease
}

export interface Note {
  id: string
  resident_id: string | null
  unit_id: string | null
  content: string
  is_voice_note: boolean
  created_at: string
  created_by: string
  // Joined data
  resident?: Profile
  unit?: Unit
}

export type ServiceRequestPriority = 'low' | 'medium' | 'high' | 'emergency'
export type ServiceRequestStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled'

export interface ServiceRequest {
  id: string
  unit_id: string
  resident_id: string
  title: string
  description: string | null
  priority: ServiceRequestPriority
  status: ServiceRequestStatus
  created_at: string
  completed_at: string | null
  manager_notes: string | null
  // Joined data
  unit?: Unit
  resident?: Profile
}

// Ledger summary for a resident
export interface LedgerSummary {
  total_due: number
  total_paid: number
  balance: number
  transactions: Transaction[]
}
