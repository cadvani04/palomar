'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { MessageSquare, Loader2, CheckCircle2, XCircle } from 'lucide-react'

interface DashboardSmsButtonProps {
  phone: string
  message: string
  label?: string
}

export function DashboardSmsButton({ phone, message, label = 'Text' }: DashboardSmsButtonProps) {
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const send = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (loading || sent) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/send-sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: phone, message }),
      })
      const data = await res.json()
      if (data.success) {
        setSent(true)
        setTimeout(() => setSent(false), 3000)
      } else {
        setError(data.error ?? 'Failed to send')
        setTimeout(() => setError(null), 5000)
      }
    } catch {
      setError('Network error')
      setTimeout(() => setError(null), 5000)
    } finally {
      setLoading(false)
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <Button
        size="sm"
        variant={error ? 'destructive' : 'outline'}
        onClick={send}
        disabled={loading}
        className="shrink-0"
      >
        {loading ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : sent ? (
          <CheckCircle2 className="h-3 w-3 text-green-500" />
        ) : error ? (
          <XCircle className="h-3 w-3" />
        ) : (
          <MessageSquare className="h-3 w-3" />
        )}
        <span className="ml-1">{sent ? 'Sent!' : error ? 'Failed' : label}</span>
      </Button>
      {error && (
        <span className="text-xs text-destructive max-w-[200px] leading-tight">{error}</span>
      )}
    </span>
  )
}
