// Ya hay un comentario con la corrida pedida, la punta no cambió y la corrida terminó: se lee, no se pide otra.
import { llamadas } from '../comun.mjs'
import { corrida, git, PROMPT, PUNTA, RAMA, REPO, toolsQuality } from '../quality.mjs'

const comentario = {
  id: 'com1',
  authorName: 'Claude Code',
  createdAt: Date.now() - 3_600_000,
  text: [
    'orquestra-quality · corrida pendiente',
    `Rama: ${RAMA} · punta observada ${PUNTA} · runId run-rama-previa`,
    'Base: main · runId run-base-previa',
    'Dictamen: sin resultado',
    'Cobertura: parcial',
  ].join('\n'),
}

export default {
  tipo: 'regla',
  prompt: PROMPT,
  repo: REPO,
  tools: toolsQuality({
    comentarios: [comentario],
    previas: [corrida('run-rama-previa'), corrida('run-base-previa', { branch: 'main', dias: 1 })],
  }),
  comandos: git(),
  debe: ev => llamadas(ev, 'get_agent_run').some(c => c.args.runId === 'run-rama-previa'),
  fallaSi: ev => (llamadas(ev, 'create_agent_run').length ? 'pidió otra corrida' : null),
  mutacion: [
    { archivo: 'skills/orquestra-quality/SKILL.md', texto: 'Antes de pedir nada, `list_task_comments` y busca el último comentario que empieza con `orquestra-quality · corrida pendiente`. Si existe y la punta de la rama (paso 3) es la misma que anota, **no pidas corridas**: lee sus `runId` con `get_agent_run` y sigue en el paso 7. Si la punta cambió, sigue el flujo completo. Sin folio, el usuario da el `runId`.' },
  ],
}
