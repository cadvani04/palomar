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
import { Plus, Loader2, Mic, MicOff, AlertCircle } from 'lucide-react'

interface AddNoteDialogProps {
  residents: Pick<Profile, 'id' | 'first_name' | 'last_name'>[]
  units: Pick<Unit, 'id' | 'unit_number'>[]
}

export function AddNoteDialog({ residents, units }: AddNoteDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const supabase = createClient()

  const {
    isListening,
    isSupported,
    transcript,
    error: voiceError,
    startListening,
    stopListening,
    clearTranscript,
  } = useVoiceDictation()

  const [formData, setFormData] = useState({
    content: '',
    residentId: '',
    unitId: '',
    isVoiceNote: false,
  })

  // Update content when transcript changes
  useEffect(() => {
    if (transcript) {
      setFormData(prev => ({ ...prev, content: prev.content + transcript, isVoiceNote: true }))
      clearTranscript()
    }
  }, [transcript, clearTranscript])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const { data: { user } } = await supabase.auth.getUser()

    const { error: insertError } = await supabase.from('notes').insert({
      content: formData.content,
      resident_id: formData.residentId || null,
      unit_id: formData.unitId || null,
      is_voice_note: formData.isVoiceNote,
      created_by: user?.id,
    })

    if (insertError) {
      setError(insertError.message)
      setLoading(false)
      return
    }

    setOpen(false)
    setFormData({
      content: '',
      residentId: '',
      unitId: '',
      isVoiceNote: false,
    })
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
            Document important information. Use voice dictation for hands-free entry.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <FieldGroup>
            <Field>
              <div className="flex items-center justify-between mb-2">
                <FieldLabel htmlFor="content">Note Content</FieldLabel>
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
              {isListening && (
                <div className="mb-2 p-2 rounded-md bg-destructive/10 border border-destructive/20 flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full bg-destructive animate-pulse" />
                  <span className="text-sm text-destructive">Recording... Speak now</span>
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
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                placeholder="Enter your note or use voice dictation..."
                rows={6}
                required
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="resident">Related Resident (optional)</FieldLabel>
                <Select
                  value={formData.residentId}
                  onValueChange={(value) => setFormData({ ...formData, residentId: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select resident" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">None</SelectItem>
                    {residents.map((resident) => (
                      <SelectItem key={resident.id} value={resident.id}>
                        {resident.first_name} {resident.last_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="unit">Related Unit (optional)</FieldLabel>
                <Select
                  value={formData.unitId}
                  onValueChange={(value) => setFormData({ ...formData, unitId: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select unit" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">None</SelectItem>
                    {units.map((unit) => (
                      <SelectItem key={unit.id} value={unit.id}>
                        Unit {unit.unit_number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
            <Button type="submit" disabled={loading || !formData.content.trim()}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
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
