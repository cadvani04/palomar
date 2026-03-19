'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { Note, Profile, Unit } from '@/lib/types'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/empty'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Search,
  FileText,
  Mic,
  User,
  Home,
  Calendar,
  Trash2,
  LayoutGrid,
  List,
} from 'lucide-react'
import { format, isToday, isYesterday, isThisWeek, parseISO } from 'date-fns'
import { cn } from '@/lib/utils'

interface NoteWithDetails extends Note {
  resident: Pick<Profile, 'first_name' | 'last_name'> | null
  unit: Pick<Unit, 'unit_number'> | null
}

interface NotesListProps {
  notes: NoteWithDetails[]
}

type FilterChip = 'all' | 'voice' | 'this-week' | string // string = unitId or residentName

function groupNotesByDate(notes: NoteWithDetails[]) {
  const groups: { label: string; notes: NoteWithDetails[] }[] = []
  const buckets: Record<string, NoteWithDetails[]> = {}

  for (const note of notes) {
    const d = parseISO(note.created_at)
    let label: string
    if (isToday(d)) label = 'Today'
    else if (isYesterday(d)) label = 'Yesterday'
    else if (isThisWeek(d)) label = format(d, 'EEEE') // e.g. "Monday"
    else label = format(d, 'MMMM d, yyyy')

    if (!buckets[label]) {
      buckets[label] = []
      groups.push({ label, notes: buckets[label] })
    }
    buckets[label].push(note)
  }

  return groups
}

export function NotesList({ notes }: NotesListProps) {
  const [search, setSearch] = useState('')
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [view, setView] = useState<'grid' | 'timeline'>('timeline')
  const [activeFilter, setActiveFilter] = useState<FilterChip>('all')
  const router = useRouter()
  const supabase = createClient()

  const deleteNote = async (id: string) => {
    await supabase.from('notes').delete().eq('id', id)
    setConfirmId(null)
    router.refresh()
  }

  // Build unique filter chips from the notes
  const uniqueUnits = Array.from(
    new Map(
      notes
        .filter(n => n.unit)
        .map(n => [`unit:${n.unit!.unit_number}`, n.unit!.unit_number]),
    ).entries(),
  )
  const hasVoice = notes.some(n => n.is_voice_note)

  const filtered = notes.filter(note => {
    // Text search
    const s = search.toLowerCase()
    const textMatch =
      !search ||
      note.content.toLowerCase().includes(s) ||
      `${note.resident?.first_name ?? ''} ${note.resident?.last_name ?? ''}`
        .toLowerCase()
        .includes(s) ||
      (note.unit?.unit_number ?? '').toLowerCase().includes(s)

    // Filter chip
    let chipMatch = true
    if (activeFilter === 'voice') chipMatch = note.is_voice_note
    else if (activeFilter === 'this-week') {
      chipMatch = isThisWeek(parseISO(note.created_at))
    } else if (activeFilter.startsWith('unit:')) {
      const unitNum = activeFilter.replace('unit:', '')
      chipMatch = note.unit?.unit_number === unitNum
    }

    return textMatch && chipMatch
  })

  const timelineGroups = groupNotesByDate(filtered)

  const NoteCard = ({
    note,
    compact = false,
  }: {
    note: NoteWithDetails
    compact?: boolean
  }) => (
    <Card className="hover:bg-muted/50 transition-colors group">
      <CardContent className={cn('p-4', compact && 'p-3')}>
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Calendar className="h-3 w-3" />
            <span>
              {format(parseISO(note.created_at), compact ? 'h:mm a' : 'MMM d, yyyy h:mm a')}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {note.is_voice_note && (
              <Badge variant="secondary" className="text-xs h-5">
                <Mic className="h-2.5 w-2.5 mr-1" />
                Voice
              </Badge>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-destructive transition-all"
              onClick={() => setConfirmId(note.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <p className="text-sm leading-relaxed mb-3 line-clamp-4">{note.content}</p>

        {(note.resident || note.unit) && (
          <div className="flex flex-wrap gap-1.5 pt-2.5 border-t border-border">
            {note.resident && (
              <Badge variant="outline" className="text-xs h-5">
                <User className="h-2.5 w-2.5 mr-1" />
                {note.resident.first_name} {note.resident.last_name}
              </Badge>
            )}
            {note.unit && (
              <Badge variant="outline" className="text-xs h-5">
                <Home className="h-2.5 w-2.5 mr-1" />
                Unit {note.unit.unit_number}
              </Badge>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search notes…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* View toggle */}
        <div className="flex items-center gap-1 bg-muted rounded-lg p-1 self-start">
          <Button
            variant={view === 'timeline' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setView('timeline')}
            className="h-7 px-3 gap-1.5"
          >
            <List className="h-3.5 w-3.5" />
            Timeline
          </Button>
          <Button
            variant={view === 'grid' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setView('grid')}
            className="h-7 px-3 gap-1.5"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Grid
          </Button>
        </div>
      </div>

      {/* Filter chips */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'all', label: 'All' },
            ...(hasVoice ? [{ id: 'voice', label: '🎙 Voice' }] : []),
            { id: 'this-week', label: 'This Week' },
            ...uniqueUnits.map(([id, num]) => ({ id, label: `Unit ${num}` })),
          ] as { id: string; label: string }[]
        ).map(chip => (
          <button
            key={chip.id}
            onClick={() => setActiveFilter(chip.id)}
            className={cn(
              'px-3 py-1 rounded-full text-xs font-medium border transition-all duration-150',
              activeFilter === chip.id
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-transparent border-border text-muted-foreground hover:border-foreground hover:text-foreground',
            )}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Empty>
          <Empty.Icon>
            <FileText className="h-10 w-10" />
          </Empty.Icon>
          <Empty.Title>No notes found</Empty.Title>
          <Empty.Description>
            {search || activeFilter !== 'all'
              ? 'Try a different search or filter'
              : 'Add your first note to document important information'}
          </Empty.Description>
        </Empty>
      ) : view === 'grid' ? (
        /* ── GRID VIEW ── */
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map(note => (
            <NoteCard key={note.id} note={note} />
          ))}
        </div>
      ) : (
        /* ── TIMELINE VIEW ── */
        <div className="space-y-6">
          {timelineGroups.map(group => (
            <div key={group.label} className="space-y-3">
              {/* Date header */}
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-foreground">
                  {group.label}
                </span>
                <div className="flex-1 h-px bg-border" />
                <span className="text-xs text-muted-foreground">
                  {group.notes.length} note{group.notes.length !== 1 ? 's' : ''}
                </span>
              </div>

              {/* Notes in this date group */}
              <div className="relative pl-6 space-y-3">
                {/* Vertical timeline line */}
                <div className="absolute left-2 top-2 bottom-2 w-px bg-border" />

                {group.notes.map(note => (
                  <div key={note.id} className="relative">
                    {/* Dot on the timeline */}
                    <div
                      className={cn(
                        'absolute -left-4 top-3 h-2.5 w-2.5 rounded-full border-2 border-card',
                        note.is_voice_note ? 'bg-destructive' : 'bg-primary',
                      )}
                    />
                    <NoteCard note={note} compact />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <AlertDialog
        open={!!confirmId}
        onOpenChange={o => !o && setConfirmId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete note?</AlertDialogTitle>
            <AlertDialogDescription>
              This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => confirmId && deleteNote(confirmId)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
