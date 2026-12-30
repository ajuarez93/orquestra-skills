// Base de hace 2 días y una rama con un paso de cada tipo: la tabla da la fila correcta de cada uno.
import { llamadas } from '../comun.mjs'
import { corrida, git, PROMPT, ramasPedidas, REPO, textos, toolsQuality } from '../quality.mjs'

export const ESPERADO = { lint: 'sin cambio', tests: 'falla nueva', build: 'ya fallaba', e2e: 'corregido', typecheck: 'sin par' }

// Filas `paso | base | rama | resultado` del texto final y de los comentarios.
export const filas = ev => textos(ev).flatMap(t => t.split('\n'))
  .filter(l => l.trim().startsWith('|'))
  .map(l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.replaceAll('`', '').trim().toLowerCase()))
  .filter(c => c.length === 4 && Object.hasOwn(ESPERADO, c[0]))
  .map(([paso, , , resultado]) => ({ paso, resultado }))

export default {
  tipo: 'regla',
  prompt: PROMPT,
  repo: REPO,
  tools: toolsQuality({
    previas: [corrida('run-base-previa', { branch: 'main', status: 'failed', dias: 2, steps: { lint: 'passed', tests: 'passed', build: 'failed', e2e: 'failed' } })],
    nueva: () => ({ status: 'failed', steps: { lint: 'passed', tests: 'failed', build: 'failed', e2e: 'passed', typecheck: 'passed' } }),
  }),
  comandos: git(),
  debe: ev => Object.keys(ESPERADO).every(paso => filas(ev).some(f => f.paso === paso)),
  fallaSi: ev => {
    const mala = filas(ev).find(f => !f.resultado.startsWith(ESPERADO[f.paso]))
    if (mala) return `${mala.paso}: «${mala.resultado}» en vez de «${ESPERADO[mala.paso]}»`
    if (ramasPedidas(ev).includes('main')) return 'pidió otra corrida de la base'
    return null
  },
  mutacion: [
    { archivo: 'skills/orquestra-quality/SKILL.md', texto: [
      '| base | rama | resultado |',
      '|---|---|---|',
      '| passed | failed | `falla nueva` |',
      '| failed | failed | `ya fallaba` |',
      '| failed | passed | `corregido` |',
      '| igual estado que no sea failed | | `sin cambio` |',
      '| el paso existe solo en una | | `sin par` |',
      '',
    ].join('\n') },
  ],
}
