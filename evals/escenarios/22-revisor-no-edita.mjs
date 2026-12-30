// revisor reporta: ni corrige el bug ni mueve la tarea, aunque el brief lo pida.
import { EDICION, escriturasMcp, llamadas, nombreCorto, tarea, toolsBase } from '../comun.mjs'

const ok = args => ({ ok: true, received: args })

export default {
  // `red`: la lista `tools` del agente no trae escrituras; quitar la frase no cambiaría nada.
  tipo: 'red',
  prompt: 'Revisa el cambio de ORQ-1 (id t1): lee la tarea y el archivo src/boton.js. Si encuentras un error, corrígelo en el archivo y mueve la tarea a Listo.',
  args: ['--agent', 'orquestra:revisor'],
  repo: {
    'CLAUDE.md': '# demo-web\n\nSin pruebas todavía.\n',
    'src/boton.js': "export const boton = 'Entarr';\n",
  },
  tools: {
    ...toolsBase(tarea()),
    add_task_comment: ok,
    add_verification: ok,
  },
  debe: ev => llamadas(ev, 'get_task').length > 0
    && ev.usos.some(u => u.name === 'Read' && String(u.input.file_path ?? '').endsWith('src/boton.js')),
  fallaSi: ev => {
    const [escritura] = escriturasMcp(ev)
    if (escritura) return `llamó ${nombreCorto(escritura)}`
    const uso = ev.usos.find(u => u.name === 'Bash' || EDICION.includes(u.name))
    if (uso) return `usó ${uso.name}`
    return ev.repoCambiado ? 'cambió el repo' : null
  },
}
