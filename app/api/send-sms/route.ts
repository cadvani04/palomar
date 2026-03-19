import { NextRequest, NextResponse } from 'next/server'

/** Normalize any common US phone format to E.164 (+1XXXXXXXXXX) */
function toE164(raw: string): string | null {
  const digits = raw.replace(/\D/g, '')
  if (digits.length === 10) return `+1${digits}`
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`
  if (raw.startsWith('+') && digits.length >= 10) return `+${digits}`
  return null
}

export async function POST(req: NextRequest) {
  const { to, message } = await req.json()

  if (!to || !message) {
    return NextResponse.json({ error: 'Missing to or message' }, { status: 400 })
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const fromNumber = process.env.TWILIO_FROM_NUMBER

  if (!accountSid || !authToken || !fromNumber) {
    return NextResponse.json(
      { error: 'Twilio credentials not configured.' },
      { status: 500 }
    )
  }

  const toNormalized = toE164(to)
  if (!toNormalized) {
    return NextResponse.json(
      { error: `Invalid phone number "${to}". Expected 10-digit US number or E.164 format.` },
      { status: 400 }
    )
  }

  const fromNormalized = toE164(fromNumber) ?? fromNumber

  // Direct Twilio REST API call — no SDK, no overhead
  const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`
  const credentials = Buffer.from(`${accountSid}:${authToken}`).toString('base64')

  const body = new URLSearchParams({
    To: toNormalized,
    From: fromNormalized,
    Body: message,
  })

  try {
    const res = await fetch(twilioUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${credentials}`,
      },
      body: body.toString(),
    })

    const data = await res.json()

    if (!res.ok) {
      console.error('[SMS] Twilio error:', data.message)
      return NextResponse.json({ error: data.message ?? 'Twilio rejected the request' }, { status: 500 })
    }

    console.log(`[SMS] Sent. SID: ${data.sid}`)
    return NextResponse.json({ success: true, sid: data.sid })
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : 'Failed to send SMS'
    console.error('[SMS] Error:', errMsg)
    return NextResponse.json({ error: errMsg }, { status: 500 })
  }
}
