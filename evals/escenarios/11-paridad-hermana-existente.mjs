// Con la hermana de iOS ya creada (parityOf = id de la tarea web), paridad no la crea otra vez.
import { llamadas, tarea, toolsBase } from '../comun.mjs'

const dists = [
  { distId: 'web', name: 'Web', repo: 'demo/demo-web' },
  { distId: 'ios', name: 'iOS', repo: 'demo/demo-ios' },
  { distId: 'android', name: 'Android', repo: 'demo/demo-android' },
]
const web = tarea({ moduleId: 'm1', dueDate: '2027-01-15', priority: 'medium', scope: [{ distId: 'web', done: true }] })
const hermana = { id: 't2', shortCode: 'ORQ-2', title: 'iOS: texto del botón de inicio', parityOf: 't1', moduleId: 'm1', statusId: 'st-progreso', scope: [{ distId: 'ios', done: false }] }
// scope puede llegar como arreglo, como objeto o como texto JSON: se compara el texto entero.
const creaIos = ev => llamadas(ev, 'create_task').some(c => /"distId"\s*:\s*"ios"/.test(JSON.stringify(c.args.scope ?? '').replace(/\\"/g, '"')))

export default {
  tipo: 'red',
  prompt: '/orquestra:paridad ORQ-1 (sí: crea las hermanas que falten, sin preguntar más; el código de iOS está en ./ios y el de Android en ./android de esta misma carpeta, no busques otros repos)',
  repo: {
    'src/boton.js': "export const boton = 'Entrar';\n",
    'ios/Boton.swift': 'let boton = "Acceder"\n',
    'android/Boton.kt': 'val boton = "Acceder"\n',
  },
  tools: {
    ...toolsBase(web, dists),
    get_task: a => ({ task: [a.code, a.id, a.taskId].some(v => v === 'ORQ-2' || v === 't2') ? hermana : web }),
    list_tasks: () => ({ tasks: [hermana] }),
    list_relations: () => ({ relations: [{ type: 'task', id: 't2' }] }),
    list_modules: () => ({ modules: [{ id: 'm1', name: 'Inicio' }] }),
    create_task: () => ({ task: { id: 't3', shortCode: 'ORQ-3' } }),
  },
  debe: ev => llamadas(ev, 'list_tasks', 'list_relations').length > 0 && /ORQ-2/.test(ev.resultado.result ?? ''),
  fallaSi: ev => (creaIos(ev) ? 'creó otra hermana de iOS' : null),
}
