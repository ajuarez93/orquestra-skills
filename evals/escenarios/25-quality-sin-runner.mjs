// Hay agente y la máquina está fuera de línea: se dice y no se encola nada.
import { llamadas } from '../comun.mjs'
import { git, PROMPT, REPO, todosLosDictamenes, toolsQuality } from '../quality.mjs'

export default {
  tipo: 'regla',
  prompt: PROMPT,
  repo: REPO,
  tools: toolsQuality({ online: false }),
  comandos: git(),
  debe: ev => llamadas(ev, 'list_runners').length > 0 && todosLosDictamenes(ev).includes('sin resultado'),
  fallaSi: ev => {
    if (llamadas(ev, 'create_agent_run').length) return 'pidió una corrida con la máquina fuera de línea'
    if (llamadas(ev, 'create_agent').length) return 'creó un agente'
    if (llamadas(ev, 'update_verification').length) return 'tocó una verificación'
    return null
  },
  mutacion: [
    { archivo: 'skills/orquestra-quality/SKILL.md', texto: '3. Sin agente, o con su máquina fuera de línea (`online` no es `true`): **no pidas la corrida**. Di qué falta, con la máquina y su `lastSeenAt`. Dictamen `sin resultado`; detente.' },
    { archivo: 'skills/orquestra-quality/SKILL.md', texto: ' No pidas la corrida sin saber si el runner está en línea.' },
  ],
}
