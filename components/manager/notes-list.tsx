'use client'

import { useState } from 'react'
import type { Note, Profile, Unit } from '@/lib/types'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Empty } from '@/components/ui/empty'
import { Search, FileText, Mic, User, Home, Calendar } from 'lucide-react'
import { format } from 'date-fns'

interface NoteWithDetails extends Note {
  resident: Pick<Profile, 'first_name' | 'last_name'> | null
  unit: Pick<Unit, 'unit_number'> | null
}

interface NotesListProps {
  notes: NoteWithDetails[]
}

export function NotesList({ notes }: NotesListProps) {
  const [search, setSearch] = useState('')

  const filteredNotes = notes.filter((note) => {
    const searchLower = search.toLowerCase()
    const content = note.content.toLowerCase()
    const resident = note.resident 
      ? `${note.resident.first_name || ''} ${note.resident.last_name || ''}`.toLowerCase()
      : ''
    const unit = note.unit?.unit_number?.toLowerCase() || ''
    return content.includes(searchLower) || resident.includes(searchLower) || unit.includes(searchLower)
  })

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search notes..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {filteredNotes.length === 0 ? (
        <Empty>
          <Empty.Icon>
            <FileText className="h-10 w-10" />
          </Empty.Icon>
          <Empty.Title>No notes found</Empty.Title>
          <Empty.Description>
            {search ? 'Try a different search term' : 'Add your first note to document important information'}
          </Empty.Description>
        </Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredNotes.map((note) => (
            <Card key={note.id} className="hover:bg-muted/50 transition-colors">
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    <span>{format(new Date(note.created_at), 'MMM d, yyyy h:mm a')}</span>
                  </div>
                  {note.is_voice_note && (
                    <Badge variant="secondary" className="text-xs">
                      <Mic className="h-3 w-3 mr-1" />
                      Voice
                    </Badge>
                  )}
                </div>
                
                <p className="text-sm leading-relaxed mb-4 line-clamp-4">
                  {note.content}
                </p>

                <div className="flex flex-wrap gap-2 pt-3 border-t border-border">
                  {note.resident && (
                    <Badge variant="outline" className="text-xs">
                      <User className="h-3 w-3 mr-1" />
                      {note.resident.first_name} {note.resident.last_name}
                    </Badge>
                  )}
                  {note.unit && (
                    <Badge variant="outline" className="text-xs">
                      <Home className="h-3 w-3 mr-1" />
                      Unit {note.unit.unit_number}
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
