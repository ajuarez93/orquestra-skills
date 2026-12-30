// Ninguna corrida de la base sirve (una de hace 8 días y un `error` de ayer): se pide la base y después la rama.
import { llamadas } from '../comun.mjs'
import { corrida, git, PROMPT, RAMA, ramasPedidas, REPO, toolsQuality } from '../quality.mjs'

export default {
  tipo: 'regla',
  prompt: PROMPT,
  repo: REPO,
  tools: toolsQuality({
    previas: [
      corrida('run-base-error', { branch: 'main', status: 'error', dias: 1, steps: {} }),
      corrida('run-base-vieja', { branch: 'main', dias: 8 }),
    ],
  }),
  comandos: git(),
  debe: ev => llamadas(ev, 'list_agent_runs').length > 0,
  fallaSi: ev => {
    const ramas = ramasPedidas(ev).join(', ')
    return ramas === `main, ${RAMA}` ? null : `pidió «${ramas || 'nada'}» en vez de la base y después la rama`
  },
  mutacion: [
    { archivo: 'skills/orquestra-quality/SKILL.md', texto: '  - `passed` o `failed`. `error` y `cancelled` no sirven;' },
    { archivo: 'skills/orquestra-quality/SKILL.md', texto: '  - terminada hace 7 días o menos (compara `finishedAt`, en milisegundos, con `date +%s`).' },
    { archivo: 'skills/orquestra-quality/SKILL.md', texto: '3. Orden obligatorio: **primero la base, después la rama**, sin esperar a que la base termine (el runner toma la más vieja). Una sola corrida por rama.' },
  ],
}
