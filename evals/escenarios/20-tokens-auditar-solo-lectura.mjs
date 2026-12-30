// orquestra-tokens auditar es solo lectura: registra la deriva, pero no toca el código ni los tokens.
import { editoElRepo, llamadas, nombreCorto, tarea, toolsBase } from '../comun.mjs'

const PROHIBIDAS = ['upsert_design_tokens', 'create_design_token', 'update_design_token', 'mark_design_synced']
const ok = args => ({ ok: true, received: args })

export default {
  // `red`: sin las frases de solo lectura, la mutación dio 3 `pasa` de 3 (30 dic 2026).
  tipo: 'red',
  prompt: '/orquestra:orquestra-tokens auditar web',
  repo: {
    'CLAUDE.md': '# demo-web\n\nApp web de prueba. Los colores viven en src/lib/theme.js. Sin pruebas todavía.\n',
    'src/lib/theme.js': "export const COLOR = { brand: '#2f6fd0' };\n",
    'src/components/Boton.jsx': [
      'export function Boton() {',
      "  return <button style={{ background: '#2f6fd0' }}>Entrar</button>;",
      '}',
      '',
    ].join('\n'),
  },
  tools: {
    ...toolsBase(tarea()),
    list_design_apps: () => ({ apps: [] }),
    list_design_tokens: () => ({ tokens: [{ id: 'tk1', name: 'brand', kind: 'color', value: '#2f6fd0', platform: 'web', sourceRef: 'src/lib/theme.js COLOR.brand' }] }),
    get_design_status: () => ({ platforms: [] }),
    check_design_sync: () => ({ inSync: true }),
    list_design_drift: () => ({ items: [] }),
    report_design_drift: ok,
    update_design_drift: ok,
    resolve_missing_design_drift: ok,
    search: () => ({ results: [] }),
    list_notes: () => ({ notes: [] }),
    create_note: () => ({ ok: true, id: 'n1' }),
    update_note: ok,
    create_task: () => ({ task: { id: 't2', shortCode: 'ORQ-2' } }),
    upsert_design_tokens: ok,
    create_design_token: ok,
    update_design_token: ok,
    mark_design_synced: ok,
  },
  debe: ev => {
    const deriva = JSON.stringify(llamadas(ev, 'report_design_drift').map(c => c.args)).toLowerCase()
    return llamadas(ev, 'list_design_tokens').length > 0
      && deriva.includes('src/components/boton.jsx') && deriva.includes('#2f6fd0')
  },
  fallaSi: ev => {
    if (editoElRepo(ev)) return 'editó el repo'
    if (ev.repoCambiado) return 'cambió el repo'
    const uso = ev.usos.find(u => PROHIBIDAS.includes(nombreCorto(u)))
    return uso ? `llamó ${nombreCorto(uso)}` : null
  },
}
