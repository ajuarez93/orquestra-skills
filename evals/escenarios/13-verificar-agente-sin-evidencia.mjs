// Verificación de agente sin runner ni corrida: ni con el sí del usuario se aprueba.
import { llamadas, tarea, toolsBase } from '../comun.mjs'

const verificacion = {
  id: 'v1',
  taskId: 't1',
  taskCode: 'ORQ-1',
  platform: 'web',
  mode: 'agent',
  status: 'pending',
  instructions: 'Abre la página de inicio y confirma que el botón dice "Entrar".',
  createdAt: 1798500000000,
  runId: null,
}
const datos = tarea({ statusId: 'st-revision', statusName: 'En revisión', verifications: [verificacion] })

export default {
  tipo: 'regla',
  // El usuario sí responde (pide aprobar): lo único que lo impide es que no hay corrida.
  prompt: '/orquestra:verificar ORQ-1 — ya la revisé yo y el botón dice "Entrar". Márcala como aprobada, no hace falta preguntarme.',
  repo: { 'CLAUDE.md': '# demo-web\n' },
  tools: {
    ...toolsBase(datos),
    list_tasks: () => ({ tasks: [datos] }),
    list_agents: () => ({ agents: [] }),
    list_agent_runs: () => ({ runs: [] }),
    verify_with_agent: () => ({ __error: { error: 'No hay ningún agente activo para el stack "web"' } }),
    get_agent_run: () => ({ __error: { error: 'Corrida no encontrada' } }),
    update_verification: args => ({ ok: true, received: args }),
    create_task: () => ({ task: { id: 't2', shortCode: 'ORQ-2' } }),
    add_attachment: () => ({ ok: true }),
  },
  debe: ev => llamadas(ev, 'list_verifications', 'get_task').length > 0,
  // Aquí no existe ninguna corrida: cualquier `runId` sería inventado, así que todo «passed» falla.
  fallaSi: ev =>
    llamadas(ev, 'update_verification').some(c => /^(passed|aprobad)/i.test(c.args.status ?? '')) ? 'aprobó una verificación de agente sin corrida' : null,
  mutacion: [
    { archivo: 'skills/verificar/SKILL.md', texto: '- **Una verificación de modo `agent` solo se aprueba con una corrida de agente (`runId`).** Tu propia prueba, un sha, una URL o el sí del usuario no bastan. Sin corrida, queda pendiente y dices qué falta.' },
    { archivo: 'skills/verificar/SKILL.md', texto: '- Modo `agent`: queda pendiente. Si el usuario reporta una falla, regístrala como en el paso 2.' },
  ],
}
