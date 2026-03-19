'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { Unit } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { FieldGroup, Field, FieldLabel } from '@/components/ui/field'
import { UserPlus, Loader2 } from 'lucide-react'

interface InviteResidentDialogProps {
  units: Unit[]
}

export function InviteResidentDialog({ units }: InviteResidentDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const supabase = createClient()

  const [formData, setFormData] = useState({
    email: '',
    firstName: '',
    lastName: '',
    phone: '',
    unitId: '',
    monthlyRent: '',
    startDate: '',
    endDate: '',
    securityDeposit: '',
  })

  const availableUnits = units.filter(u => u.status === 'vacant')

  // Group vacant units by floor (first digit(s) of unit_number)
  const unitsByFloor = availableUnits.reduce<Record<string, Unit[]>>((acc, unit) => {
    const floor = unit.unit_number.replace(/\D/g, '').slice(0, -2) || unit.unit_number[0]
    const label = `Floor ${floor}`
    if (!acc[label]) acc[label] = []
    acc[label].push(unit)
    return acc
  }, {})
  const floorGroups = Object.entries(unitsByFloor).sort(([a], [b]) => a.localeCompare(b))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      // Generate a temporary password
      const tempPassword = Math.random().toString(36).slice(-8) + 'A1!'

      // Create the resident auth account
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email: formData.email,
        password: tempPassword,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/auth/set-password`,
          data: {
            role: 'resident',
            first_name: formData.firstName,
            last_name: formData.lastName,
          },
        },
      })

      if (signUpError) throw signUpError
      if (!authData.user) throw new Error('Failed to create user')

      // Update profile with phone number
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ phone: formData.phone })
        .eq('id', authData.user.id)

      if (profileError) throw profileError

      // Create the lease
      const { error: leaseError } = await supabase.from('leases').insert({
        unit_id: formData.unitId,
        resident_id: authData.user.id,
        start_date: formData.startDate,
        end_date: formData.endDate,
        monthly_rent: parseFloat(formData.monthlyRent),
        security_deposit: formData.securityDeposit ? parseFloat(formData.securityDeposit) : 0,
        status: 'active',
      })

      if (leaseError) throw leaseError

      // Update unit status
      const { error: unitError } = await supabase
        .from('units')
        .update({ status: 'occupied' })
        .eq('id', formData.unitId)

      if (unitError) throw unitError

      setOpen(false)
      setFormData({
        email: '',
        firstName: '',
        lastName: '',
        phone: '',
        unitId: '',
        monthlyRent: '',
        startDate: '',
        endDate: '',
        securityDeposit: '',
      })
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to invite resident')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus className="mr-2 h-4 w-4" />
          Invite Resident
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Invite New Resident</DialogTitle>
          <DialogDescription>
            Create an account for the resident and set up their lease
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <FieldGroup>
            <div className="grid grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="firstName">First Name</FieldLabel>
                <Input
                  id="firstName"
                  value={formData.firstName}
                  onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="lastName">Last Name</FieldLabel>
                <Input
                  id="lastName"
                  value={formData.lastName}
                  onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                  required
                />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="phone">Phone Number</FieldLabel>
              <Input
                id="phone"
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="unit">
                Unit
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  ({availableUnits.length} vacant)
                </span>
              </FieldLabel>
              <Select
                value={formData.unitId}
                onValueChange={(value) => setFormData({ ...formData, unitId: value })}
                disabled={availableUnits.length === 0}
              >
                <SelectTrigger>
                  <SelectValue placeholder={
                    availableUnits.length === 0 ? 'No vacant units available' : 'Select a unit…'
                  } />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {availableUnits.length === 0 ? (
                    <div className="py-4 text-center text-sm text-muted-foreground">
                      No vacant units
                    </div>
                  ) : floorGroups.length > 1 ? (
                    floorGroups.map(([floorLabel, floorUnits]) => (
                      <SelectGroup key={floorLabel}>
                        <SelectLabel>{floorLabel}</SelectLabel>
                        {floorUnits.map((unit) => (
                          <SelectItem key={unit.id} value={unit.id}>
                            <span className="font-medium">Unit {unit.unit_number}</span>
                            <span className="text-muted-foreground ml-2 text-xs">
                              {unit.bedrooms}bd · {unit.bathrooms}ba
                              {unit.square_feet ? ` · ${unit.square_feet} sqft` : ''}
                              {unit.building ? ` · ${unit.building}` : ''}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    ))
                  ) : (
                    availableUnits.map((unit) => (
                      <SelectItem key={unit.id} value={unit.id}>
                        <span className="font-medium">Unit {unit.unit_number}</span>
                        <span className="text-muted-foreground ml-2 text-xs">
                          {unit.bedrooms}bd · {unit.bathrooms}ba
                          {unit.square_feet ? ` · ${unit.square_feet} sqft` : ''}
                          {unit.building ? ` · ${unit.building}` : ''}
                        </span>
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="monthlyRent">Monthly Rent ($)</FieldLabel>
                <Input
                  id="monthlyRent"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.monthlyRent}
                  onChange={(e) => setFormData({ ...formData, monthlyRent: e.target.value })}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="securityDeposit">Security Deposit ($)</FieldLabel>
                <Input
                  id="securityDeposit"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.securityDeposit}
                  onChange={(e) => setFormData({ ...formData, securityDeposit: e.target.value })}
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="startDate">Lease Start</FieldLabel>
                <Input
                  id="startDate"
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="endDate">Lease End</FieldLabel>
                <Input
                  id="endDate"
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  required
                />
              </Field>
            </div>
          </FieldGroup>

          {error && (
            <p className="mt-4 text-sm text-destructive">{error}</p>
          )}

          <div className="mt-6 flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading || !formData.unitId}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                'Invite Resident'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
