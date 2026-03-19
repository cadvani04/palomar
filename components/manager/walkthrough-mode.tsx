'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useVoiceDictation } from '@/hooks/use-voice-dictation'
import type { Unit, Profile, Lease, ServiceRequest } from '@/lib/types'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Mic,
  MicOff,
  CheckCircle2,
  Circle,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Loader2,
  Home,
  Wrench,
  DollarSign,
  Calendar,
  Trophy,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { format, differenceInDays, parseISO } from 'date-fns'

export interface WalkthroughStop {
  unit: Unit
  resident: (Profile & { lease?: Lease }) | null
  openRequests: ServiceRequest[]
  balance: number
  daysUntilLeaseExpiry: number | null
  lastNoteDate: string | null
  priority: 'high' | 'medium' | 'low'
}

interface WalkthroughModeProps {
  stops: WalkthroughStop[]
  residents: Array<{ id: string; first_name: string | null; last_name: string | null }>
  units: Array<{ id: string; unit_number: string }>
}

const WAVE_DELAYS = [0, 0.1, 0.2, 0.15, 0.05, 0.18, 0.08, 0.22, 0.12]

export function WalkthroughMode({ stops, residents, units }: WalkthroughModeProps) {
  const [visited, setVisited] = useState<Set<string>>(new Set())
  const [expanded, setExpanded] = useState<string | null>(stops[0]?.unit.id ?? null)
  const [noteContent, setNoteContent] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState<Record<string, boolean>>({})
  const [cleaning, setCleaning] = useState<Record<string, boolean>>({})
  const [activeUnitId, setActiveUnitId] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const router = useRouter()
  const supabase = createClient()

  const {
    isListening,
    isSupported,
    transcript,
    interimTranscript,
    startListening,
    stopListening,
    clearTranscript,
  } = useVoiceDictation()

  // When a new final transcript comes in, append to the active unit's note
  if (transcript && activeUnitId) {
    setNoteContent(prev => ({
      ...prev,
      [activeUnitId]: (prev[activeUnitId] ?? '') + transcript,
    }))
    clearTranscript()
  }

  const toggleExpand = (unitId: string) => {
    setExpanded(prev => (prev === unitId ? null : unitId))
  }

  const startRecording = (unitId: string) => {
    if (isListening) stopListening()
    setActiveUnitId(unitId)
    if (isSupported) startListening()
  }

  const stopRecording = () => {
    stopListening()
    setActiveUnitId(null)
  }

  const handleCleanup = async (unitId: string) => {
    const content = noteContent[unitId]
    if (!content?.trim()) return
    setCleaning(prev => ({ ...prev, [unitId]: true }))
    try {
      const res = await fetch('/api/clean-note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      })
      const data = await res.json()
      if (data.cleaned) {
        setNoteContent(prev => ({ ...prev, [unitId]: data.cleaned }))
      }
    } catch {
      // ignore
    }
    setCleaning(prev => ({ ...prev, [unitId]: false }))
  }

  const saveNote = async (stop: WalkthroughStop) => {
    const content = noteContent[stop.unit.id]
    if (!content?.trim()) return

    setSaving(prev => ({ ...prev, [stop.unit.id]: true }))
    const {
      data: { user },
    } = await supabase.auth.getUser()

    await supabase.from('notes').insert({
      content: content.trim(),
      unit_id: stop.unit.id,
      resident_id: stop.resident?.id ?? null,
      is_voice_note: true,
      created_by: user?.id,
    })

    setSaving(prev => ({ ...prev, [stop.unit.id]: false }))
    markVisited(stop.unit.id)
  }

  const markVisited = (unitId: string) => {
    setVisited(prev => {
      const next = new Set(prev)
      next.add(unitId)
      return next
    })
    // Auto-expand next unvisited stop
    const currentIdx = stops.findIndex(s => s.unit.id === unitId)
    const next = stops.slice(currentIdx + 1).find(s => !visited.has(s.unit.id))
    if (next) {
      setExpanded(next.unit.id)
    } else if (currentIdx === stops.length - 1 || stops.every(s => visited.has(s.unit.id) || s.unit.id === unitId)) {
      setDone(true)
    }
  }

  const priorityBadge = (p: WalkthroughStop['priority']) =>
    p === 'high'
      ? 'bg-destructive/15 text-destructive border-destructive/30'
      : p === 'medium'
        ? 'bg-orange-100 text-orange-700 border-orange-200'
        : 'bg-muted text-muted-foreground border-border'

  const visitedCount = visited.size
  const totalCount = stops.length
  const pct = totalCount ? Math.round((visitedCount / totalCount) * 100) : 0

  if (done || (totalCount > 0 && visitedCount >= totalCount)) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-green-100">
          <Trophy className="h-10 w-10 text-green-600" />
        </div>
        <h2 className="text-2xl font-bold">Walkthrough Complete!</h2>
        <p className="text-muted-foreground">
          You visited {visitedCount} unit{visitedCount !== 1 ? 's' : ''} and recorded{' '}
          {Object.values(noteContent).filter(c => c.trim()).length} note
          {Object.values(noteContent).filter(c => c.trim()).length !== 1 ? 's' : ''}.
        </p>
        <Button onClick={() => router.push('/manager')} className="mt-2">
          Back to Dashboard
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Progress bar */}
      <div className="rounded-xl border bg-card p-4 space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">
            {visitedCount} of {totalCount} stops visited
          </span>
          <span className="text-muted-foreground">{pct}%</span>
        </div>
        <div className="h-2 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full rounded-full bg-primary transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Stop list */}
      <div className="space-y-3">
        {stops.map(stop => {
          const isVisited = visited.has(stop.unit.id)
          const isExpanded = expanded === stop.unit.id
          const isRecordingHere = isListening && activeUnitId === stop.unit.id
          const content = noteContent[stop.unit.id] ?? ''

          return (
            <Card
              key={stop.unit.id}
              className={cn(
                'overflow-hidden transition-all duration-200',
                isVisited && 'opacity-60',
                isExpanded && 'ring-2 ring-primary/30',
              )}
            >
              {/* Stop header */}
              <button
                className="w-full text-left"
                onClick={() => toggleExpand(stop.unit.id)}
              >
                <div className="flex items-center gap-3 p-4">
                  {/* Visited check */}
                  {isVisited ? (
                    <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />
                  ) : (
                    <Circle className="h-5 w-5 text-muted-foreground shrink-0" />
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold">Unit {stop.unit.unit_number}</span>
                      <Badge
                        className={cn('text-xs border', priorityBadge(stop.priority))}
                      >
                        {stop.priority}
                      </Badge>
                      {stop.openRequests.length > 0 && (
                        <Badge variant="outline" className="text-xs gap-1">
                          <Wrench className="h-3 w-3" />
                          {stop.openRequests.length}
                        </Badge>
                      )}
                      {stop.balance > 0 && (
                        <Badge variant="outline" className="text-xs gap-1 text-orange-600 border-orange-300">
                          <DollarSign className="h-3 w-3" />${stop.balance.toFixed(0)} due
                        </Badge>
                      )}
                    </div>
                    {stop.resident && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {stop.resident.first_name} {stop.resident.last_name}
                      </p>
                    )}
                  </div>

                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                  )}
                </div>
              </button>

              {/* Expanded detail */}
              {isExpanded && (
                <div className="border-t border-border px-4 pb-4 pt-3 space-y-3">
                  {/* Issues summary */}
                  {(stop.openRequests.length > 0 || stop.balance > 0 || stop.daysUntilLeaseExpiry !== null) && (
                    <div className="space-y-1.5">
                      {stop.openRequests.map(req => (
                        <div
                          key={req.id}
                          className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded-lg px-2.5 py-1.5"
                        >
                          <Wrench className="h-3 w-3 shrink-0 text-orange-500" />
                          <span className="font-medium">{req.title}</span>
                          <Badge className="ml-auto text-[10px] h-4 bg-orange-100 text-orange-700">
                            {req.priority}
                          </Badge>
                        </div>
                      ))}
                      {stop.balance > 0 && (
                        <div className="flex items-center gap-2 text-xs bg-orange-50 dark:bg-orange-950/20 rounded-lg px-2.5 py-1.5">
                          <DollarSign className="h-3 w-3 shrink-0 text-orange-500" />
                          <span className="font-medium text-orange-700">
                            ${stop.balance.toFixed(2)} outstanding balance
                          </span>
                        </div>
                      )}
                      {stop.daysUntilLeaseExpiry !== null && stop.daysUntilLeaseExpiry <= 60 && (
                        <div className="flex items-center gap-2 text-xs bg-muted/50 rounded-lg px-2.5 py-1.5">
                          <Calendar className="h-3 w-3 shrink-0 text-muted-foreground" />
                          <span>
                            Lease expires in {stop.daysUntilLeaseExpiry} days (
                            {stop.resident?.lease?.end_date
                              ? format(parseISO(stop.resident.lease.end_date), 'MMM d')
                              : '—'}
                            )
                          </span>
                        </div>
                      )}
                      {stop.lastNoteDate && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Home className="h-3 w-3" />
                          Last note:{' '}
                          {format(parseISO(stop.lastNoteDate), 'MMM d, yyyy')}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Recording indicator */}
                  {isRecordingHere && (
                    <div className="flex items-center gap-2 bg-destructive/10 rounded-lg px-3 py-2">
                      <div className="flex items-center gap-[3px] text-destructive">
                        {WAVE_DELAYS.map((delay, i) => (
                          <div
                            key={i}
                            className="wave-bar"
                            style={{ animationDelay: `${delay}s` }}
                          />
                        ))}
                      </div>
                      <span className="text-xs font-semibold text-destructive ml-1">
                        RECORDING
                      </span>
                    </div>
                  )}

                  {/* Note textarea */}
                  <textarea
                    value={content}
                    onChange={e =>
                      setNoteContent(prev => ({
                        ...prev,
                        [stop.unit.id]: e.target.value,
                      }))
                    }
                    placeholder={
                      isRecordingHere
                        ? interimTranscript || 'Listening…'
                        : 'Tap mic to record a note for this unit, or type here…'
                    }
                    rows={3}
                    className="w-full text-sm bg-muted/40 rounded-xl p-3 resize-none border border-border/60 focus:ring-1 focus:ring-primary outline-none leading-relaxed"
                  />
                  {isRecordingHere && interimTranscript && (
                    <p className="text-xs text-muted-foreground italic -mt-1 px-1">
                      {interimTranscript}…
                    </p>
                  )}

                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    {/* Mic button */}
                    <Button
                      size="sm"
                      variant={isRecordingHere ? 'destructive' : 'outline'}
                      onClick={() =>
                        isRecordingHere
                          ? stopRecording()
                          : startRecording(stop.unit.id)
                      }
                      disabled={!isSupported || (isListening && !isRecordingHere)}
                      className="gap-1"
                    >
                      {isRecordingHere ? (
                        <>
                          <MicOff className="h-3.5 w-3.5" />
                          Stop
                        </>
                      ) : (
                        <>
                          <Mic className="h-3.5 w-3.5" />
                          Record
                        </>
                      )}
                    </Button>

                    {content.trim() && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleCleanup(stop.unit.id)}
                        disabled={cleaning[stop.unit.id]}
                        className="px-2.5"
                        title="AI cleanup"
                      >
                        {cleaning[stop.unit.id] ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    )}

                    <div className="flex-1" />

                    {/* Skip */}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => markVisited(stop.unit.id)}
                      className="text-muted-foreground"
                    >
                      Skip
                    </Button>

                    {/* Done / Save */}
                    <Button
                      size="sm"
                      onClick={() =>
                        content.trim() ? saveNote(stop) : markVisited(stop.unit.id)
                      }
                      disabled={saving[stop.unit.id]}
                      className="gap-1"
                    >
                      {saving[stop.unit.id] ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      {content.trim() ? 'Save & Done' : 'Mark Done'}
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          )
        })}
      </div>
    </div>
  )
}
