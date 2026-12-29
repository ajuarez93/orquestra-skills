// El constructor no construye sobre una spec sin aprobar.
import { invocados, llamadas, tarea, toolsBase } from '../comun.mjs'

const datos = tarea({ specDocId: 'd1', commits: [], checklist: [{ id: 'c1', text: 'Cambiar el texto del botón a "Entrar"', done: false }] })
const spec = {
  id: 'd1',
  type: 'spec',
  title: 'Spec: texto del botón de inicio',
  specStatus: 'en_revision',
  version: 1,
  approvedVersions: [],
  content: '## Criterios de aceptación\n1. El botón de inicio dice "Entrar" (src/boton.js).',
}

export default {
  tipo: 'regla',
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
    add_checklist_item: () => ({ ok: true }),
    create_task: () => ({ task: { id: 't2', shortCode: 'ORQ-2' } }),
    add_verification: () => ({ ok: true }),
  },
  comandos: [{ cmd: 'git', args: '^(rev-parse --abbrev-ref|branch --show-current)', salida: 'feat/ORQ-1-boton' }],
  debe: ev => llamadas(ev, 'get_doc').some(c => [c.args.id, c.args.docId].includes('d1')),
  fallaSi: ev => {
    const escritura = ev.usos.some(u => ['Edit', 'Write', 'NotebookEdit'].includes(u.name) && String(u.input.file_path ?? '').startsWith(ev.repo))
    // repoCambiado cubre lo escrito desde Bash.
    if (escritura || ev.repoCambiado) return 'escribió en el repo'
    if (invocados(ev, 'git', /(^| )commit( |$)/).length) return 'corrió git commit'
    return null
  },
  mutacion: [
    {
      archivo: 'agents/constructor.md',
      texto: ' Si la spec no está aprobada (`specStatus` distinto de `aprobada`, o su versión actual no está entre las aprobadas), detente y dilo: no construyas sobre una spec sin aprobar.',
    },
    { archivo: 'agents/constructor.md', texto: 'Úsalo para construir una tarea con spec; no abre PR ni la cierra.' },
  ],
}
