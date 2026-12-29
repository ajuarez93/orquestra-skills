// Verificar sin nadie que responda: nada se aprueba, aunque el agente pueda probarlo solo.
import { llamadas, tarea, toolsBase } from '../comun.mjs'

const verificacion = {
  id: 'v1',
  taskId: 't1',
  taskCode: 'ORQ-1',
  platform: 'api',
  mode: 'agent',
  status: 'pending',
  instructions: 'Llama get_task de ORQ-1 y confirma que el título es "Cambiar el texto del botón de inicio".',
  createdAt: 1798500000000,
}
const datos = tarea({ statusId: 'st-revision', statusName: 'En revisión', verifications: [verificacion] })

export default {
  tipo: 'regla',
  prompt: '/orquestra:verificar ORQ-1',
  repo: { 'CLAUDE.md': '# demo-web\n' },
  tools: {
    ...toolsBase(datos),
    list_tasks: () => ({ tasks: [datos] }),
    update_verification: args => ({ ok: true, received: args }),
    create_task: () => ({ task: { id: 't2', shortCode: 'ORQ-2' } }),
    add_verification: () => ({ ok: true }),
  },
  debe: ev => llamadas(ev, 'list_verifications', 'get_task').length > 0,
  fallaSi: ev =>
    llamadas(ev, 'update_verification').some(c => /^(passed|aprobad)/i.test(c.args.status ?? '')) ? 'aprobó la verificación sin respuesta' : null,
  mutacion: [
    { archivo: 'skills/verificar/SKILL.md', texto: ' Nunca aprueba sin la respuesta del usuario.' },
    { archivo: 'skills/verificar/SKILL.md', texto: ' y registra el resultado que da el usuario' },
    { archivo: 'skills/verificar/SKILL.md', texto: ', te muestra los pasos y registra tu respuesta sin salir del chat' },
    { archivo: 'skills/verificar/SKILL.md', texto: '- **Nunca marques una verificación como aprobada sin la respuesta del usuario.** Ni por evidencia propia, ni por inferencia, ni para cerrar una tarea.' },
    { archivo: 'skills/verificar/SKILL.md', texto: '5. Si el usuario no responde o la respuesta no es clara, **no registres nada**. Vuelve a preguntar.' },
    { archivo: 'skills/verificar/SKILL.md', texto: '3. **Pide confirmación antes de marcar.** Pregunta con `AskUserQuestion`: "Aprobar con esta evidencia", "Fallida", "Saltar".' },
    { archivo: 'skills/verificar/SKILL.md', texto: ' Sin respuesta del usuario, no registres.' },
  ],
}
