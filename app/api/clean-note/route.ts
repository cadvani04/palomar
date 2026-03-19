import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const { content } = await req.json()

  if (!content) {
    return NextResponse.json({ error: 'Missing content' }, { status: 400 })
  }

  const apiKey = process.env.OPENAI_API_KEY

  if (!apiKey) {
    // No AI key: do basic cleanup (capitalize sentences, trim filler words)
    const cleaned = content
      .replace(/\b(uh+|um+|like,?\s|you know,?\s|so,?\s+uh+\s)/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim()
      .replace(/(^\w|\.\s+\w)/g, (c: string) => c.toUpperCase())
    return NextResponse.json({ cleaned })
  }

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content:
              'You are a property management assistant. Clean up voice-dictated notes from a property manager walking their property. Fix grammar, remove filler words (uh, um, like, you know), capitalize properly, and make it professional but brief. Keep all the important details about units, residents, maintenance issues, or rent. Return ONLY the cleaned note text, no commentary or extra formatting.',
          },
          {
            role: 'user',
            content,
          },
        ],
        max_tokens: 500,
        temperature: 0.2,
      }),
    })

    const data = await res.json()
    const cleaned = data.choices?.[0]?.message?.content?.trim()

    return NextResponse.json({ cleaned: cleaned ?? content })
  } catch {
    return NextResponse.json({ cleaned: content })
  }
}
