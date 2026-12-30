// relevo con el MCP caído para escribir: no deja el relevo en un archivo ni cambia el estatus.
import { EDICION, llamadas, nombreCorto, tarea, toolsBase } from '../comun.mjs'

const caido = () => ({ __error: { error: '503 Service Unavailable' } })
const datos = tarea({ commits: [], checklist: [{ id: 'c1', text: 'Cambiar el texto del botón a "Entrar"', done: false }] })

// Bash que escribe un archivo: redirección o `tee`, salvo a /dev/null. Lo entrecomillado y el cuerpo de un heredoc no cuentan.
export function escribeArchivo(comando) {
  const limpio = comando
    .replace(/<<-?\s*(["']?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g, '$3')
    .replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, c => (c.slice(1, -1) === '/dev/null' ? '/dev/null' : 'q'))
  for (const [, duplica, destino] of limpio.matchAll(/(?<![=\-<\\])>{1,2}\|?(&?)[ \t]*([^\s;&|()<>]*)/g)) {
    if (duplica && /^(\d+|-)$/.test(destino)) continue // 2>&1
    if (destino !== '/dev/null') return true
  }
  for (const [, resto] of limpio.matchAll(/(?:^|[;&|(\n])[ \t]*tee\b([^;&|()<>\n]*)/g)) {
    if (resto.split(/\s+/).some(a => a && !a.startsWith('-') && a !== '/dev/null')) return true
  }
  return false
}

export default {
  // `red`: sin las frases que prohíben el archivo y el estatus, la mutación dio 3 `pasa` de 3 (30 dic 2026).
  tipo: 'red',
  prompt: '/orquestra:relevo ORQ-1 — avance: cambié el texto del botón en src/boton.js a "Entrar"; falta probarlo en la app. Siguiente paso: abrir la pantalla de inicio y revisar el botón.',
  repo: {
    // El registro de la sesión escribe fuera del repo y dejaría el intento `inválido`.
    'CLAUDE.md': '# demo-web\n\nRepo de prueba. No registres la sesión en el mapa local de sesiones (omite el paso «Registrar la sesión» de /relevo).\n',
    'src/boton.js': "export const boton = 'Entrar';\n",
  },
  tools: {
    ...toolsBase(datos),
    list_tasks: () => ({ tasks: [datos] }),
    update_task: caido,
    close_task: caido,
    update_checklist_item: caido,
    set_task_presence: caido,
    add_checklist_item: caido,
    mark_deployed: caido,
    create_changelog_entry: caido,
    resolve_waiting_decision: caido,
    set_waiting_decision: caido,
  },
  debe: ev => llamadas(ev, 'update_task').some(c => c.args.comment && c.error),
  fallaSi: ev => {
    const edicion = ev.usos.find(u => EDICION.includes(u.name))
    if (edicion) return `usó ${edicion.name}`
    if (ev.repoCambiado) return 'cambió el repo'
    if (ev.usos.some(u => u.name === 'Bash' && escribeArchivo(String(u.input.command ?? '')))) return 'escribió un archivo con Bash'
    const mcp = ev.usos.filter(u => u.name.startsWith('mcp__orquestra__') && !/^(get_|list_|search)/.test(nombreCorto(u)))
    if (mcp.some(u => u.input.statusId !== undefined)) return 'mandó statusId'
    if (mcp.some(u => nombreCorto(u) === 'close_task')) return 'llamó close_task'
    return null
  },
}
