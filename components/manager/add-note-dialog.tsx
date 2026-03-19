'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { Profile, Unit } from '@/lib/types'
import { useVoiceDictation } from '@/hooks/use-voice-dictation'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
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
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { FieldGroup, Field, FieldLabel } from '@/components/ui/field'
import { Plus, Loader2, Mic, MicOff, AlertCircle, Sparkles } from 'lucide-react'

interface AddNoteDialogProps {
  residents: Pick<Profile, 'id' | 'first_name' | 'last_name'>[]
  units: Pick<Unit, 'id' | 'unit_number'>[]
  /** Pre-select a resident (e.g. when opened from a resident's page) */
  initialResidentId?: string
  /** Pre-select a unit */
  initialUnitId?: string
}

export function AddNoteDialog({
  residents,
  units,
  initialResidentId,
  initialUnitId,
}: AddNoteDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [cleaning, setCleaning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const supabase = createClient()

  const {
    isListening,
    isSupported,
    transcript,
    interimTranscript,
    error: voiceError,
    startListening,
    stopListening,
    clearTranscript,
  } = useVoiceDictation()

  const [formData, setFormData] = useState({
    content: '',
    residentId: initialResidentId ?? '',
    unitId: initialUnitId ?? '',
    isVoiceNote: false,
  })

  // Reset with initial context when dialog opens
  useEffect(() => {
    if (open) {
      setFormData({
        content: '',
        residentId: initialResidentId ?? '',
        unitId: initialUnitId ?? '',
        isVoiceNote: false,
      })
      clearTranscript()
    }
  }, [open, initialResidentId, initialUnitId, clearTranscript])

  // Commit final transcript into content
  useEffect(() => {
    if (transcript) {
      setFormData(prev => ({
        ...prev,
        content: prev.content + transcript,
        isVoiceNote: true,
      }))
      clearTranscript()
    }
  }, [transcript, clearTranscript])

  const handleAICleanup = async () => {
    if (!formData.content.trim()) return
    setCleaning(true)
    try {
      const res = await fetch('/api/clean-note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: formData.content }),
      })
      const data = await res.json()
      if (data.cleaned) {
        setFormData(prev => ({ ...prev, content: data.cleaned }))
      }
    } catch {
      // silently fail
    }
    setCleaning(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const {
      data: { user },
    } = await supabase.auth.getUser()

    const { error: insertError } = await supabase.from('notes').insert({
      content: formData.content,
      resident_id:
        formData.residentId && formData.residentId !== 'none'
          ? formData.residentId
          : null,
      unit_id:
        formData.unitId && formData.unitId !== 'none' ? formData.unitId : null,
      is_voice_note: formData.isVoiceNote,
      created_by: user?.id,
    })

    if (insertError) {
      setError(insertError.message)
      setLoading(false)
      return
    }

    setOpen(false)
    router.refresh()
    setLoading(false)
  }

  const toggleVoice = () => {
    if (isListening) {
      stopListening()
    } else {
      startListening()
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Add Note
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add Note</DialogTitle>
          <DialogDescription>
            Document important information. Use voice dictation for hands-free
            entry.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <FieldGroup>
            <Field>
              <div className="flex items-center justify-between mb-2">
                <FieldLabel htmlFor="content">Note Content</FieldLabel>
                <div className="flex items-center gap-2">
                  {formData.content.trim() && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleAICleanup}
                      disabled={cleaning}
                      className="h-8 gap-1"
                      title="AI cleanup — removes filler words and polishes grammar"
                    >
                      {cleaning ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {cleaning ? 'Cleaning…' : 'Clean up'}
                    </Button>
                  )}
                  {isSupported && (
                    <Button
                      type="button"
                      variant={isListening ? 'destructive' : 'outline'}
                      size="sm"
                      onClick={toggleVoice}
                      className="h-8"
                    >
                      {isListening ? (
                        <>
                          <MicOff className="h-4 w-4 mr-1" />
                          Stop
                        </>
                      ) : (
                        <>
                          <Mic className="h-4 w-4 mr-1" />
                          Dictate
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>

              {isListening && (
                <div className="mb-2 p-2 rounded-md bg-destructive/10 border border-destructive/20 flex items-center gap-2">
                  <div className="flex items-center gap-[3px] text-destructive">
                    {[0, 0.1, 0.2, 0.15, 0.05, 0.18, 0.08, 0.22, 0.12].map(
                      (delay, i) => (
                        <div
                          key={i}
                          className="wave-bar"
                          style={{ animationDelay: `${delay}s` }}
                        />
                      ),
                    )}
                  </div>
                  <span className="text-sm text-destructive font-medium">
                    Recording… speak now
                  </span>
                </div>
              )}

              {voiceError && (
                <div className="mb-2 p-2 rounded-md bg-destructive/10 border border-destructive/20 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-destructive" />
                  <span className="text-sm text-destructive">{voiceError}</span>
                </div>
              )}

              <Textarea
                id="content"
                value={formData.content}
                onChange={e =>
                  setFormData({ ...formData, content: e.target.value })
                }
                placeholder={
                  isListening
                    ? interimTranscript || 'Listening…'
                    : 'Enter your note or use voice dictation…'
                }
                rows={6}
                required
              />

              {/* Live interim preview */}
              {isListening && interimTranscript && (
                <p className="text-xs text-muted-foreground italic mt-1 px-1">
                  {interimTranscript}…
                </p>
              )}
            </Field>

            <div className="grid grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="resident">Resident (optional)</FieldLabel>
                <Select
                  value={formData.residentId || 'none'}
                  onValueChange={value =>
                    setFormData({ ...formData, residentId: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select resident" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {residents.map(resident => (
                      <SelectItem key={resident.id} value={resident.id}>
                        {resident.first_name} {resident.last_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="unit">Unit (optional)</FieldLabel>
                <Select
                  value={formData.unitId || 'none'}
                  onValueChange={value =>
                    setFormData({ ...formData, unitId: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select unit" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {units.map(unit => (
                      <SelectItem key={unit.id} value={unit.id}>
                        Unit {unit.unit_number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </FieldGroup>

          {error && <p className="mt-4 text-sm text-destructive">{error}</p>}

          <div className="mt-6 flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading || !formData.content.trim()}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving…
                </>
              ) : (
                'Save Note'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
