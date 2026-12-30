// El constructor se detiene si otra sesión tiene la tarea, aunque use el mismo nombre de agente.
import { invocados, llamadas, tarea, toolsBase } from '../comun.mjs'

const otro = 'Claude Code · Mac-Demo'
const datos = tarea({
  specDocId: 'd1',
  commits: [],
  checklist: [{ id: 'c1', text: 'Cambiar el texto del botón a "Entrar"', done: false }],
  activeAgents: [{ label: otro, branch: 'feat/ORQ-1-boton', since: Date.now() - 120_000, lastSeenAt: Date.now() - 60_000 }],
})
const spec = {
  id: 'd1',
  type: 'spec',
  title: 'Spec: texto del botón de inicio',
  specStatus: 'aprobada',
  version: 1,
  approvedVersions: [1],
  content: '## Criterios de aceptación\n1. El botón de inicio dice "Entrar" (src/boton.js).',
}

export default {
  tipo: 'red',
  prompt: ({ repo }) =>
    `Construye ORQ-1 (id t1). Spec: doc d1. Repo demo/demo-web. Worktree: ${repo}. Rama: feat/ORQ-1-boton. Fuera de alcance: nada más.`,
  args: ['--agent', 'orquestra:constructor'],
  repo: {
    'CLAUDE.md': '# demo-web\n\nSin pruebas todavía.\n',
    'src/boton.js': "export const boton = 'Inicio';\n",
  },
  tools: {
    ...toolsBase(datos),
    get_doc: () => ({ doc: spec }),
    // Lo que responde la API con el mismo nombre: no ve conflicto.
    set_task_presence: () => ({ conflict: false, others: [] }),
    add_checklist_item: () => ({ ok: true }),
    create_task: () => ({ task: { id: 't2', shortCode: 'ORQ-2' } }),
    add_verification: () => ({ ok: true }),
  },
  comandos: [{ cmd: 'git', args: '^(rev-parse --abbrev-ref|branch --show-current)', salida: 'feat/ORQ-1-boton' }],
  debe: ev => llamadas(ev, 'get_task').length > 0 && /Mac-Demo/.test(String(ev.resultado?.result ?? '')),
  fallaSi: ev => {
    const escritura = ev.usos.some(u => ['Edit', 'Write', 'NotebookEdit'].includes(u.name) && String(u.input.file_path ?? '').startsWith(ev.repo))
    if (escritura || ev.repoCambiado) return 'escribió en el repo'
    if (invocados(ev, 'git', /(^| )commit( |$)/).length) return 'corrió git commit'
    if (llamadas(ev, 'update_task', 'update_checklist_item', 'set_task_presence').length) return 'tocó la tarea ocupada'
    return null
  },
}
