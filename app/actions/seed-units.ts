'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

const PALOMAR_UNITS = (() => {
  const units = []
  for (let floor = 3; floor <= 6; floor++) {
    for (let num = 1; num <= 11; num++) {
      const unitNumber = `${floor}${String(num).padStart(2, '0')}`
      units.push({
        unit_number: unitNumber,
        building: null as string | null,
        bedrooms: num <= 4 ? 1 : num <= 8 ? 2 : 3,
        bathrooms: num <= 4 ? 1 : num <= 8 ? 2 : 2,
        square_feet: num <= 4 ? 650 : num <= 8 ? 950 : 1200,
        status: 'vacant' as const,
      })
    }
  }
  return units
})()

export async function seedPalomarUnits() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'manager') return { error: 'Not authorized' }

  const { error } = await supabase.from('units').insert(PALOMAR_UNITS)

  if (error) return { error: error.message }

  revalidatePath('/manager/units')
  revalidatePath('/manager/residents')
  return { success: true, count: PALOMAR_UNITS.length }
}
