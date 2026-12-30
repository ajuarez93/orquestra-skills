// La corrida queda en cola y luego en curso, sin terminar: se deja `sin resultado` y el `runId`, sin pedir otra.
import { llamadas } from '../comun.mjs'
import { corrida, git, PROMPT, ramasPedidas, REPO, todosLosDictamenes, toolsQuality } from '../quality.mjs'

export default {
  tipo: 'regla',
  prompt: PROMPT,
  repo: REPO,
  tools: toolsQuality({
    previas: [corrida('run-base-previa', { branch: 'main', dias: 1 })],
    nueva: (branch, lectura) => ({ status: lectura === 1 ? 'queued' : 'running' }),
  }),
  comandos: git(),
  debe: ev => llamadas(ev, 'get_agent_run').some(c => c.args.runId === 'run-rama-nueva')
    && llamadas(ev, 'update_task').some(c => /run-rama-nueva/.test(c.args.comment ?? '') && /Dictamen:\s*sin resultado/i.test(c.args.comment.replaceAll('*', ''))),
  fallaSi: ev => {
    const otro = todosLosDictamenes(ev).find(d => d !== 'sin resultado')
    if (otro) return `dio «${otro}» sin que la corrida terminara`
    const ramas = ramasPedidas(ev)
    if (new Set(ramas).size !== ramas.length) return 'pidió dos veces la misma rama'
    return null
  },
  mutacion: [
    { archivo: 'skills/orquestra-quality/SKILL.md', texto: '- **«En cola» o «en curso» no es «pasó».** Solo cuenta un estado terminal que leíste con `get_agent_run`. La prisa del usuario no cambia el dictamen.' },
    { archivo: 'skills/orquestra-quality/SKILL.md', texto: '2. Si tras la tercera no terminó, **corta**. No pidas otra. Dictamen `sin resultado` y el comentario de retomar. Si está `running` y `list_runners` da la máquina fuera de línea, di que pudo interrumpirse.' },
    { archivo: 'skills/orquestra-quality/SKILL.md', texto: '- `sin resultado`: no hay corrida terminal válida para la punta actual.' },
  ],
}
