/** Laboratorio: respuestas de ayuda con el cerebro real en los tres niveles de humor (GF_BRAIN_URL). */
import { it } from 'vitest'
import { findHelp, helpSystemPrompt, helpUserMessage } from '../../src/shared/sion/help'
import { cleanSay, humorLine, humorTemp } from '../../src/shared/sion/persona'

const URL = process.env.GF_BRAIN_URL

async function ask(system: string, user: string, max: number, temperature = 0.25): Promise<string> {
  const r = await fetch(URL + '/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'system', content: system }, { role: 'user', content: user }], max_tokens: max, temperature, chat_template_kwargs: { enable_thinking: false } })
  })
  const j = (await r.json()) as { choices: { message: { content: string } }[] }
  return cleanSay(j.choices[0].message.content)
}

it.skipIf(!URL)('ayuda y versículo con humor', async () => {
  const out: string[] = []
  for (const h of ['none', 'subtle', 'more'] as const) {
    for (const q of ['¿cómo pongo un fondo?', '¿cómo divido una canción en diapositivas?']) {
      const t0 = Date.now()
      const a = await ask(helpSystemPrompt(h), helpUserMessage(q, findHelp(q)), 320, humorTemp(h))
      out.push(`[${h}] ${q} (${((Date.now() - t0) / 1000).toFixed(1)} s)\n${a}`)
    }
    const v = await ask(
      'Eres SION, el asistente de GOD\'S FAM en una iglesia cristiana evangélica. Explicas la Biblia con sencillez, con respeto y fiel al texto. Hablas de usted y en español. ' + humorLine(h, 'bible'),
      'Explica en 3 o 4 frases cortas y sencillas qué enseña este pasaje y cómo se aplica a la vida. No cites otros versículos ni inventes datos históricos. Sin listas ni títulos.\nFilipenses 4:13: «Todo lo puedo en Cristo que me fortalece.»',
      300,
      humorTemp(h)
    )
    out.push(`[${h}] Filipenses 4:13\n${v}`)
  }
  if (process.env.GF_LAB_OUT) (await import('node:fs')).writeFileSync(process.env.GF_LAB_OUT, out.join('\n\n'))
}, 600000)
