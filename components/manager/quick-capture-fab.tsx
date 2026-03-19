'use client'

import { useState, useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useVoiceDictation } from '@/hooks/use-voice-dictation'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Mic, MicOff, X, Save, Sparkles, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface QuickCaptureFABProps {
  residents: Array<{ id: string; first_name: string | null; last_name: string | null }>
  units: Array<{ id: string; unit_number: string }>
}

const WAVE_DELAYS = [0, 0.1, 0.2, 0.15, 0.05, 0.18, 0.08, 0.22, 0.12]

export function QuickCaptureFAB({ residents, units }: QuickCaptureFABProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [cleaning, setCleaning] = useState(false)
  const [content, setContent] = useState('')
  const [residentId, setResidentId] = useState('none')
  const [unitId, setUnitId] = useState('none')
  const pathname = usePathname()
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

  // Auto-detect context from URL (e.g. /manager/residents/[id])
  useEffect(() => {
    const residentMatch = pathname.match(/\/manager\/residents\/([^/]+)/)
    if (residentMatch) {
      setResidentId(residentMatch[1])
    } else {
      setResidentId('none')
    }
  }, [pathname])

  // Commit final transcript into content
  useEffect(() => {
    if (transcript) {
      setContent(prev => prev + transcript)
      clearTranscript()
    }
  }, [transcript, clearTranscript])

  const handleOpen = () => {
    setIsOpen(true)
    setTimeout(() => {
      if (isSupported) startListening()
    }, 350)
  }

  const handleClose = () => {
    if (isListening) stopListening()
    setIsOpen(false)
    setContent('')
    setResidentId('none')
    setUnitId('none')
  }

  const handleCleanup = async () => {
    if (!content.trim()) return
    setCleaning(true)
    try {
      const res = await fetch('/api/clean-note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      })
      const data = await res.json()
      if (data.cleaned) setContent(data.cleaned)
    } catch {
      // silently fail
    }
    setCleaning(false)
  }

  const handleSave = async () => {
    if (!content.trim()) return
    setSaving(true)
    if (isListening) stopListening()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    await supabase.from('notes').insert({
      content: content.trim(),
      resident_id: residentId !== 'none' ? residentId : null,
      unit_id: unitId !== 'none' ? unitId : null,
      is_voice_note: true,
      created_by: user?.id,
    })

    setSaving(false)
    handleClose()
    router.refresh()
  }

  const autoAttachedResident =
    residentId !== 'none' ? residents.find(r => r.id === residentId) : null

  // Combined text: committed content + live interim preview
  const displayContent = content + (isListening && interimTranscript ? interimTranscript : '')

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
          onClick={handleClose}
        />
      )}

      {/* Expanded panel */}
      {isOpen && (
        <div className="fixed bottom-24 right-4 md:bottom-6 md:right-6 z-50 w-[calc(100vw-2rem)] max-w-[360px] rounded-2xl border bg-card shadow-2xl overflow-hidden">
          {/* Recording indicator */}
          {isListening && (
            <div className="bg-destructive/10 border-b border-destructive/20 px-4 py-2.5 flex items-center gap-3">
              <div className="flex items-center gap-[3px] text-destructive">
                {WAVE_DELAYS.map((delay, i) => (
                  <div
                    key={i}
                    className="wave-bar"
                    style={{ animationDelay: `${delay}s` }}
                  />
                ))}
              </div>
              <span className="text-xs font-semibold text-destructive tracking-wide">
                RECORDING
              </span>
              <div className="ml-auto h-2 w-2 rounded-full bg-destructive animate-pulse" />
            </div>
          )}

          <div className="p-4 space-y-3">
            {/* Auto-attach hint */}
            {autoAttachedResident && (
              <div className="flex items-center gap-1.5 text-xs text-primary bg-primary/8 rounded-lg px-2.5 py-1.5">
                <span>📎</span>
                <span>
                  Auto-attaching to{' '}
                  <strong>
                    {autoAttachedResident.first_name} {autoAttachedResident.last_name}
                  </strong>
                </span>
              </div>
            )}

            {/* Text area — shows committed content + live interim in faded style */}
            <div className="relative">
              <textarea
                value={content}
                onChange={e => setContent(e.target.value)}
                placeholder={
                  isListening
                    ? 'Listening… speak clearly'
                    : 'Tap 🎙 to record or type a note…'
                }
                rows={4}
                className="w-full text-sm bg-muted/40 rounded-xl p-3 resize-none border border-border/60 focus:ring-1 focus:ring-primary outline-none leading-relaxed"
              />
              {/* Interim (unconfirmed) transcript overlay hint */}
              {isListening && interimTranscript && (
                <p className="text-xs text-muted-foreground italic px-3 pb-1 -mt-1">
                  {interimTranscript}
                </p>
              )}
            </div>

            {/* Context selectors */}
            <div className="grid grid-cols-2 gap-2">
              <Select value={unitId} onValueChange={setUnitId}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Unit (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No unit</SelectItem>
                  {units.map(u => (
                    <SelectItem key={u.id} value={u.id}>
                      Unit {u.unit_number}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={residentId} onValueChange={setResidentId}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Resident (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No resident</SelectItem>
                  {residents.map(r => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.first_name} {r.last_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant={isListening ? 'destructive' : 'outline'}
                onClick={() => (isListening ? stopListening() : startListening())}
                disabled={!isSupported}
                className="flex-1"
              >
                {isListening ? (
                  <>
                    <MicOff className="h-3.5 w-3.5 mr-1" />
                    Stop
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5 mr-1" />
                    Record
                  </>
                )}
              </Button>

              {content.trim() && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCleanup}
                  disabled={cleaning}
                  className="px-2.5"
                  title="AI cleanup"
                >
                  {cleaning ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                </Button>
              )}

              <Button
                size="sm"
                onClick={handleSave}
                disabled={saving || !content.trim()}
                className="flex-1"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5 mr-1" />
                )}
                {saving ? 'Saving…' : 'Save'}
              </Button>

              <Button
                size="sm"
                variant="ghost"
                onClick={handleClose}
                className="px-2"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* FAB button */}
      {!isOpen && (
        <button
          onClick={handleOpen}
          className={cn(
            'fixed bottom-20 right-4 md:bottom-6 md:right-6 z-50',
            'h-14 w-14 rounded-full',
            'bg-primary text-primary-foreground',
            'shadow-lg shadow-primary/30',
            'flex items-center justify-center',
            'hover:scale-110 active:scale-95 transition-transform duration-150',
            'focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2',
          )}
          aria-label="Quick voice note"
        >
          <Mic className="h-6 w-6" />
        </button>
      )}
    </>
  )
}
