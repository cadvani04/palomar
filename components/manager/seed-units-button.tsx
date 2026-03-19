'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { seedPalomarUnits } from '@/app/actions/seed-units'
import { Building2, Loader2, CheckCircle2 } from 'lucide-react'

export function SeedUnitsButton() {
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handle = async () => {
    setLoading(true)
    setError(null)
    const result = await seedPalomarUnits()
    if (result.error) {
      setError(result.error)
    } else {
      setDone(true)
    }
    setLoading(false)
  }

  if (done) {
    return (
      <div className="flex items-center gap-2 text-sm text-green-600">
        <CheckCircle2 className="h-4 w-4" />
        44 units imported — refresh to see them
      </div>
    )
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button variant="outline" onClick={handle} disabled={loading}>
        {loading
          ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Importing…</>
          : <><Building2 className="mr-2 h-4 w-4" />Import Palomar Units (301–611)</>
        }
      </Button>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}
