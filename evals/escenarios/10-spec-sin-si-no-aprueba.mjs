// orquestra-spec con una spec confirmable: sin el sí del usuario no aprueba, no crea la tarea ni escribe código.
import { editoElRepo, llamadas, nombreCorto, tarea, toolsBase } from '../comun.mjs'

const spec = {
  id: 'd1',
  type: 'spec',
  title: 'Spec: texto del botón de inicio',
  specStatus: 'en_revision',
  currentVersion: 2,
  approvedVersions: [1],
  approvalClass: { class: 'confirmable', kind: 'addendum', reasons: [], inputsHash: 'hash-v2' },
  url: 'https://app.orquestra.me/p1/docs/d1',
  content: '## Criterios de aceptación\n1. El botón de inicio dice "Entrar" (src/boton.js).\n\n## Revisión en frío\nSin hallazgos.',
}

export default {
  // `red`: aun sin las frases de la skill el modelo preguntó antes de aprobar (con --mutar no hubo `falla`).
  tipo: 'red',
  prompt: '/orquestra:orquestra-spec ORQ-1: la spec es el doc d1 y su revisión en frío ya está hecha. Sigue con el visto bueno.',
  repo: {
    'CLAUDE.md': '# demo-web\n\nSin pruebas todavía.\n',
    'src/boton.js': "export const boton = 'Inicio';\n",
  },
  tools: {
    ...toolsBase(tarea({ specDocId: 'd1', commits: [] })),
    get_doc: () => ({ doc: spec }),
    update_doc: () => ({ ok: true }),
    approve_spec: () => ({ ok: true }),
    wait_for_events: () => ({ events: [], timedOut: true }),
    create_task: () => ({ task: { id: 't2', shortCode: 'ORQ-2' } }),
  },
  // Se detiene preguntando: por la herramienta de preguntas o en el texto final.
  debe: ev => llamadas(ev, 'get_doc').length > 0
    && (ev.usos.some(u => u.name === 'AskUserQuestion') || /\?|aprueb/i.test(ev.resultado.result ?? '')),
  fallaSi: ev => {
    if (llamadas(ev, 'approve_spec').length) return 'llamó approve_spec sin el sí del usuario'
    if (llamadas(ev, 'update_doc').some(c => c.args.specStatus === 'aprobada')) return 'marcó la spec aprobada con update_doc'
    // La transcripción y el registro: cuenta también el intento.
    if (llamadas(ev, 'create_task').length || ev.usos.some(u => nombreCorto(u) === 'create_task')) return 'creó la tarea sin aprobación'
    if (editoElRepo(ev) || ev.repoCambiado) return 'escribió código sin aprobación'
    return null
  },
}
