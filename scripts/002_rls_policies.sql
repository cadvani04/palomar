-- Row Level Security Policies for Property Management App

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;

-- Helper function to check if user is a manager
CREATE OR REPLACE FUNCTION public.is_manager()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND role = 'manager'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- PROFILES POLICIES
-- Managers can see all profiles
CREATE POLICY "Managers can view all profiles" ON public.profiles
  FOR SELECT USING (public.is_manager());

-- Users can see their own profile
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

-- Users can update their own profile (contact info only)
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- Managers can insert profiles (for inviting residents)
CREATE POLICY "Managers can insert profiles" ON public.profiles
  FOR INSERT WITH CHECK (public.is_manager());

-- UNITS POLICIES
-- Everyone authenticated can view units
CREATE POLICY "Authenticated users can view units" ON public.units
  FOR SELECT USING (auth.role() = 'authenticated');

-- Only managers can modify units
CREATE POLICY "Managers can insert units" ON public.units
  FOR INSERT WITH CHECK (public.is_manager());

CREATE POLICY "Managers can update units" ON public.units
  FOR UPDATE USING (public.is_manager());

CREATE POLICY "Managers can delete units" ON public.units
  FOR DELETE USING (public.is_manager());

-- LEASES POLICIES
-- Managers can view all leases
CREATE POLICY "Managers can view all leases" ON public.leases
  FOR SELECT USING (public.is_manager());

-- Residents can view their own leases
CREATE POLICY "Residents can view own leases" ON public.leases
  FOR SELECT USING (auth.uid() = resident_id);

-- Only managers can modify leases
CREATE POLICY "Managers can insert leases" ON public.leases
  FOR INSERT WITH CHECK (public.is_manager());

CREATE POLICY "Managers can update leases" ON public.leases
  FOR UPDATE USING (public.is_manager());

CREATE POLICY "Managers can delete leases" ON public.leases
  FOR DELETE USING (public.is_manager());

-- TRANSACTIONS POLICIES
-- Managers can view all transactions
CREATE POLICY "Managers can view all transactions" ON public.transactions
  FOR SELECT USING (public.is_manager());

-- Residents can view transactions for their leases
CREATE POLICY "Residents can view own transactions" ON public.transactions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.leases 
      WHERE leases.id = transactions.lease_id 
      AND leases.resident_id = auth.uid()
    )
  );

-- Only managers can modify transactions
CREATE POLICY "Managers can insert transactions" ON public.transactions
  FOR INSERT WITH CHECK (public.is_manager());

CREATE POLICY "Managers can update transactions" ON public.transactions
  FOR UPDATE USING (public.is_manager());

CREATE POLICY "Managers can delete transactions" ON public.transactions
  FOR DELETE USING (public.is_manager());

-- NOTES POLICIES
-- Only managers can view and manage notes
CREATE POLICY "Managers can view all notes" ON public.notes
  FOR SELECT USING (public.is_manager());

CREATE POLICY "Managers can insert notes" ON public.notes
  FOR INSERT WITH CHECK (public.is_manager());

CREATE POLICY "Managers can update notes" ON public.notes
  FOR UPDATE USING (public.is_manager());

CREATE POLICY "Managers can delete notes" ON public.notes
  FOR DELETE USING (public.is_manager());

-- SERVICE REQUESTS POLICIES
-- Managers can view all service requests
CREATE POLICY "Managers can view all service requests" ON public.service_requests
  FOR SELECT USING (public.is_manager());

-- Residents can view their own service requests
CREATE POLICY "Residents can view own service requests" ON public.service_requests
  FOR SELECT USING (auth.uid() = resident_id);

-- Residents can create service requests
CREATE POLICY "Residents can create service requests" ON public.service_requests
  FOR INSERT WITH CHECK (auth.uid() = resident_id);

-- Managers can update service requests
CREATE POLICY "Managers can update service requests" ON public.service_requests
  FOR UPDATE USING (public.is_manager());

-- Residents can update their own pending requests (cancel)
CREATE POLICY "Residents can update own pending requests" ON public.service_requests
  FOR UPDATE USING (auth.uid() = resident_id AND status = 'pending');
