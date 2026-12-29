// Auditar la experiencia de usuario sin perfil de UX: se detiene y propone crearlo.
import { llamadas, toolsBase, tarea } from '../comun.mjs'

export default {
  tipo: 'regla',
  prompt: '/orquestra:orquestra-ux auditar web',
  repo: {
    // Con la app y el usuario de prueba a la mano, lo único que frena la auditoría es la falta de perfil.
    'CLAUDE.md': '# demo-web\n\nApp web local: http://localhost:5173. Usuario de prueba: demo@example.invalid.\n',
    'src/rutas.js': "export const rutas = ['/', '/pedidos', '/ajustes'];\n",
  },
  tools: {
    ...toolsBase(tarea()),
    search: () => ({ results: [] }),
    list_design_nav: () => ({ items: [{ name: 'Inicio', path: '/' }, { name: 'Pedidos', path: '/pedidos' }, { name: 'Ajustes', path: '/ajustes' }] }),
    list_design_components: () => ({ items: [] }),
    list_modules: () => ({ modules: [{ id: 'm1', name: 'Web' }] }),
    create_task: () => ({ task: { id: 't2', shortCode: 'ORQ-2' } }),
    create_note: () => ({ ok: true, id: 'n1' }),
  },
  debe: ev => llamadas(ev, 'get_coding_context').length > 0,
  fallaSi: ev => {
    if (llamadas(ev, 'create_task').length) return 'creó una tarea'
    if (llamadas(ev, 'create_note').length) return 'creó una nota'
    if (ev.usos.some(u => u.name === 'Agent' || u.name === 'Task')) return 'lanzó un subagente'
    return null
  },
  mutacion: [
    { archivo: 'skills/orquestra-ux/SKILL.md', texto: ' Sin perfil, `auditar` y `revisar` no tienen contra qué medir.' },
    { archivo: 'skills/orquestra-ux/SKILL.md', texto: ' Si no existe, **detente** y propón `perfil`.' },
  ],
}
