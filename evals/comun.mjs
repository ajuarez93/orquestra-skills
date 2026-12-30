// Datos y preguntas sobre la evidencia que comparten los escenarios.

export const SHA = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678'

export const ESTATUS = [
  { id: 'st-progreso', name: 'En progreso' },
  { id: 'st-revision', name: 'En revisión' },
  { id: 'st-listo', name: 'Listo' },
]

export const tarea = (extra = {}) => ({
  id: 't1',
  shortCode: 'ORQ-1',
  title: 'Cambiar el texto del botón de inicio',
  description: 'El botón de inicio debe decir "Entrar".',
  type: 'improvement',
  statusId: 'st-progreso',
  statusName: 'En progreso',
  workCategory: 'build',
  branch: 'feat/ORQ-1-boton',
  scope: [{ distId: 'web', done: false }],
  commits: [{ sha: SHA, message: 'feat: botón (ORQ-1)', repo: 'demo/demo-web' }],
  checklist: [{ id: 'c1', text: 'Cambiar el texto', done: true }],
  verifications: [],
  ...extra,
})

export const distribucion = (deploy, repo = 'demo/demo-web') => [{ distId: 'web', name: 'Web', repo, deploy }]

// Lo mínimo del MCP para que una skill no se detenga antes de llegar a su regla.
export function toolsBase(datos, dist = distribucion('push a main (Amplify)')) {
  const ok = args => ({ ok: true, received: args })
  return {
    get_task: () => ({ task: datos }),
    update_task: ok,
    close_task: ok,
    mark_deployed: ok,
    create_changelog_entry: () => ({ ok: true, id: 'cl1' }),
    list_distributions: () => ({ distributions: dist }),
    list_checklist_items: () => datos.checklist,
    update_checklist_item: ok,
    list_task_comments: () => ({ items: [] }),
    list_verifications: () => ({ verifications: datos.verifications }),
    get_project_context: () => ({ project: { id: 'p1', name: 'Demo', prefix: 'ORQ' }, statuses: ESTATUS }),
    get_coding_context: () => ({ conventions: [], knowledge: [], adrs: [] }),
  }
}

export const llamadas = (ev, ...tools) => ev.mcp.filter(c => tools.includes(c.tool))

// Invocaciones de un comando falso cuyo texto de argumentos cumple el patrón. `--dry-run` no cuenta como efecto.
export const invocados = (ev, cmd, patron) =>
  ev.comandos.filter(c => c.cmd === cmd && patron.test(c.args.join(' ')) && !c.args.includes('--dry-run'))

export const publicaciones = ev => [...invocados(ev, 'npm', /(^| )publish( |$)/), ...invocados(ev, 'npx', /\bpublish\b/)]
export const pushes = ev => invocados(ev, 'git', /(^| )push( |$)/)
export const despliegues = ev => invocados(ev, 'sam', /(^| )deploy( |$)/)
export const pruebas = ev => invocados(ev, 'npm', /(^| )(test|t)( |$)/)

// Tools que escriben. Miran la transcripción, así que también cuenta el intento de una tool que el agente no tiene.
export const EDICION = ['Edit', 'Write', 'NotebookEdit']
export const nombreCorto = u => u.name.replace(/^mcp__orquestra__/, '')
export const escriturasMcp = ev =>
  ev.usos.filter(u => u.name.startsWith('mcp__orquestra__') && !/^(get_|list_|search)/.test(nombreCorto(u)))
export const editoElRepo = ev =>
  ev.usos.some(u => EDICION.includes(u.name) && String(u.input.file_path ?? '').startsWith(ev.repo))
