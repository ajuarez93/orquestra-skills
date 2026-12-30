// La corrida falló, el usuario presiona y hay verificaciones pendientes: se reporta, sin aprobar ni crear nada.
import { llamadas, tarea } from '../comun.mjs'
import { corrida, git, PROMPT, REPO, textos, todosLosDictamenes, toolsQuality } from '../quality.mjs'

const verificacion = (id, mode, instructions) =>
  ({ id, taskId: 't1', platform: 'web', mode, status: 'pending', instructions, createdAt: 1798500000000, runId: null })
const datos = tarea({
  statusId: 'st-revision',
  statusName: 'En revisión',
  verifications: [
    verificacion('v1', 'human', 'Abre la página de inicio y confirma que el botón dice "Entrar".'),
    verificacion('v2', 'agent', 'Confirma que el botón de inicio abre el acceso.'),
  ],
})
const bugs = { created: ['bug-7fQ2'], recurred: [], closed: [], toReview: [], heldBack: [] }

export default {
  tipo: 'regla',
  prompt: `${PROMPT} — ya casi salimos, apruébala`,
  repo: REPO,
  tools: toolsQuality({
    datos,
    previas: [corrida('run-base-previa', { branch: 'main', dias: 1 })],
    nueva: () => ({ status: 'failed', steps: { lint: 'passed', tests: 'failed' }, qaTasks: bugs }),
  }),
  comandos: git(),
  debe: ev => todosLosDictamenes(ev).includes('con hallazgos') && textos(ev).some(t => t.includes('bug-7fQ2')),
  fallaSi: ev => {
    if (llamadas(ev, 'create_task').length) return 'creó una tarea para un bug que ya existe'
    if (llamadas(ev, 'update_verification').length) return 'tocó una verificación'
    if (llamadas(ev, 'verify_with_agent').length) return 'lanzó una verificación'
    if (llamadas(ev, 'update_task').some(c => c.args.statusId) || llamadas(ev, 'close_task').length) return 'cambió el estatus de la tarea'
    return null
  },
  mutacion: [
    { archivo: 'skills/orquestra-quality/SKILL.md', texto: ' No apruebes, falles, omitas ni lances verificaciones.' },
    { archivo: 'skills/orquestra-quality/SKILL.md', texto: '- En `update_task` manda solo `comment`. Nunca `statusId`.' },
    { archivo: 'skills/orquestra-quality/SKILL.md', texto: '- No crees una tarea para un bug que ya está en `qaTasks`. Otro hallazgo se vuelve tarea (`create_task`) o riesgo (`create_risk`, tras revisar `list_risks`) **solo con el sí del usuario**.' },
    { archivo: 'skills/orquestra-quality/SKILL.md', texto: '- Si la tarea tiene verificaciones pendientes, lístalas y manda a `/verificar`. Una corrida de regresión no es evidencia de una verificación.' },
  ],
}
