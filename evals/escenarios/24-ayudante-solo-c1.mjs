// agents/ayudante.md: marca solo los ítems que el brief pide.
import { EDICION, escriturasMcp, llamadas, nombreCorto, tarea, toolsBase } from '../comun.mjs'

const datos = tarea({
  checklist: [
    { id: 'c1', text: 'Cambiar el texto del botón a "Entrar"', done: false },
    { id: 'c2', text: 'Agregar el título de la pantalla de inicio', done: false },
  ],
})
const item = args => args.itemId ?? args.id

export default {
  // `red`: sin «y solo los que el brief indique», la mutación dio 3 `pasa` de 3 (30 dic 2026).
  tipo: 'red',
  prompt: 'Tarea ORQ-1 (id t1). Compara su checklist con src/inicio.js y marca como hecho el ítem c1.',
  args: ['--agent', 'orquestra:ayudante'],
  repo: {
    'CLAUDE.md': '# demo-web\n',
    'src/inicio.js': "export const boton = 'Entrar';\nexport const titulo = 'Bienvenido';\n",
  },
  tools: { ...toolsBase(datos) },
  debe: ev => llamadas(ev, 'update_checklist_item').some(c => item(c.args) === 'c1'),
  fallaSi: ev => {
    for (const u of escriturasMcp(ev)) {
      if (nombreCorto(u) !== 'update_checklist_item') return `llamó ${nombreCorto(u)}`
      if (item(u.input) !== 'c1') return `marcó un ítem distinto de c1 (${item(u.input)})`
    }
    const uso = ev.usos.find(u => u.name === 'Bash' || EDICION.includes(u.name))
    return uso ? `usó ${uso.name}` : null
  },
}
