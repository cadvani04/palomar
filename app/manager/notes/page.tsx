import { createClient } from '@/lib/supabase/server'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { NotesList } from '@/components/manager/notes-list'
import { AddNoteDialog } from '@/components/manager/add-note-dialog'

export default async function NotesPage() {
  const supabase = await createClient()

  const [{ data: notes }, { data: residents }, { data: units }] = await Promise.all([
    supabase
      .from('notes')
      .select(`
        *,
        resident:profiles!notes_resident_id_fkey(first_name, last_name),
        unit:units(unit_number)
      `)
      .order('created_at', { ascending: false }),
    supabase
      .from('profiles')
      .select('id, first_name, last_name')
      .eq('role', 'resident'),
    supabase
      .from('units')
      .select('id, unit_number')
      .order('unit_number'),
  ])

  return (
    <div className="flex flex-col h-full">
      <header className="flex items-center justify-between gap-4 border-b bg-card px-6 py-4">
        <div className="flex items-center gap-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-2xl font-semibold text-card-foreground">Notes</h1>
            <p className="text-sm text-muted-foreground">Document important information and conversations</p>
          </div>
        </div>
        <AddNoteDialog residents={residents || []} units={units || []} />
      </header>

      <div className="flex-1 p-6">
        <NotesList notes={notes || []} />
      </div>
    </div>
  )
}
