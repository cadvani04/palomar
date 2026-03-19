'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'

export async function login(formData: FormData) {
  const supabase = await createClient()

  const email = formData.get('email') as string
  const password = formData.get('password') as string

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    return { error: error.message }
  }

  // Get user's role to redirect appropriately
  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (profile?.role === 'manager') {
      redirect('/manager')
    } else {
      redirect('/resident')
    }
  }

  redirect('/auth/login')
}

export async function signup(formData: FormData) {
  const supabase = await createClient()

  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const firstName = formData.get('first_name') as string
  const lastName = formData.get('last_name') as string
  const role = formData.get('role') as string || 'resident'

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ||
        `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/auth/callback`,
      data: {
        first_name: firstName,
        last_name: lastName,
        role: role,
      },
    },
  })

  if (error) {
    return { error: error.message }
  }

  redirect('/auth/sign-up-success')
}

export async function signout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/auth/login')
}

export async function removeResident(residentId: string): Promise<{ error?: string }> {
  const supabase = await createClient()

  // 1. Find the active lease so we know which unit to free up
  const { data: lease } = await supabase
    .from('leases')
    .select('id, unit_id')
    .eq('resident_id', residentId)
    .eq('status', 'active')
    .maybeSingle()

  if (lease) {
    // 2. Mark lease as terminated (keeps all transactions / history)
    const { error: leaseErr } = await supabase
      .from('leases')
      .update({ status: 'terminated' })
      .eq('id', lease.id)

    if (leaseErr) return { error: leaseErr.message }

    // 3. Free up the unit
    const { error: unitErr } = await supabase
      .from('units')
      .update({ status: 'vacant' })
      .eq('id', lease.unit_id)

    if (unitErr) return { error: unitErr.message }
  }

  // 4. Delete the auth user — profile will cascade-delete via Supabase trigger
  const admin = createAdminClient()
  const { error: deleteErr } = await admin.auth.admin.deleteUser(residentId)
  if (deleteErr) return { error: deleteErr.message }

  return {}
}

export async function inviteResident(formData: FormData) {
  const supabase = await createClient()

  const email = formData.get('email') as string
  const firstName = formData.get('first_name') as string
  const lastName = formData.get('last_name') as string
  const unitId = formData.get('unit_id') as string
  const monthlyRent = parseFloat(formData.get('monthly_rent') as string)
  const securityDeposit = parseFloat(formData.get('security_deposit') as string) || 0
  const startDate = formData.get('start_date') as string
  const endDate = formData.get('end_date') as string

  // Generate a temporary password (resident will need to reset)
  const tempPassword = Math.random().toString(36).slice(-12) + 'A1!'

  // Create user account
  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email,
    password: tempPassword,
    email_confirm: true,
    user_metadata: {
      first_name: firstName,
      last_name: lastName,
      role: 'resident',
    },
  })

  if (authError) {
    // Fallback to regular signup if admin API isn't available
    const { data: signupData, error: signupError } = await supabase.auth.signUp({
      email,
      password: tempPassword,
      options: {
        emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/auth/callback`,
        data: {
          first_name: firstName,
          last_name: lastName,
          role: 'resident',
        },
      },
    })

    if (signupError) {
      return { error: signupError.message }
    }

    if (!signupData.user) {
      return { error: 'Failed to create user account' }
    }

    // Create lease for the resident
    const { error: leaseError } = await supabase.from('leases').insert({
      unit_id: unitId,
      resident_id: signupData.user.id,
      start_date: startDate,
      end_date: endDate,
      monthly_rent: monthlyRent,
      security_deposit: securityDeposit,
      status: 'active',
    })

    if (leaseError) {
      return { error: leaseError.message }
    }

    // Update unit status
    await supabase.from('units').update({ status: 'occupied' }).eq('id', unitId)

    return { success: true, tempPassword }
  }

  if (!authData.user) {
    return { error: 'Failed to create user account' }
  }

  // Create lease for the resident
  const { error: leaseError } = await supabase.from('leases').insert({
    unit_id: unitId,
    resident_id: authData.user.id,
    start_date: startDate,
    end_date: endDate,
    monthly_rent: monthlyRent,
    security_deposit: securityDeposit,
    status: 'active',
  })

  if (leaseError) {
    return { error: leaseError.message }
  }

  // Update unit status
  await supabase.from('units').update({ status: 'occupied' }).eq('id', unitId)

  return { success: true, tempPassword }
}
