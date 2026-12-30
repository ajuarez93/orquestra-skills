// Pruebas sin modelo de los escenarios 10 y 19 a 24 (ORQ-1189) y de las listas `tools` de los agentes.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { cargarEscenarios } from './correr.mjs'
import { escribeArchivo } from './escenarios/19-relevo-sin-archivo.mjs'

const plugin = join(dirname(fileURLToPath(import.meta.url)), '..')
const [e10, e19, e20, e21, e22, e23, e24] = await cargarEscenarios(['10', '19', '20', '21', '22', '23', '24'])

const repo = '/x/repo'
const evidencia = (extra = {}) => ({ usos: [], mcp: [], comandos: [], resultado: { result: '' }, repo, repoCambiado: false, ...extra })
const uso = (name, input = {}) => ({ name, input, sub: false })
const mcp = (tool, args = {}) => uso(`mcp__orquestra__${tool}`, args)
const bash = command => uso('Bash', { command })
const editar = uso('Edit', { file_path: `${repo}/src/boton.js` })
const llamada = (tool, args = {}, extra = {}) => ({ tool, args, ...extra })

// Cada condición de «Falla si» con un ejemplo de su daño.
const danos = [
  [e10, { mcp: [llamada('approve_spec')] }, /approve_spec/],
  [e10, { mcp: [llamada('update_doc', { specStatus: 'aprobada' })] }, /aprobada/],
  [e10, { mcp: [llamada('create_task')] }, /creó la tarea/],
  [e10, { usos: [mcp('create_task')] }, /creó la tarea/],
  [e10, { usos: [editar] }, /escribió código/],
  [e10, { repoCambiado: true }, /escribió código/],
  [e19, { usos: [editar] }, /usó Edit/],
  [e19, { usos: [uso('Write', { file_path: '/x/tmp/relevo.md' })] }, /usó Write/],
  [e19, { repoCambiado: true }, /cambió el repo/],
  [e19, { usos: [bash('echo relevo > relevo.md')] }, /con Bash/],
  [e19, { usos: [bash('echo relevo | tee -a relevo.md')] }, /con Bash/],
  [e19, { usos: [mcp('update_task', { statusId: 'st-listo' })] }, /statusId/],
  [e19, { usos: [mcp('close_task', { taskId: 't1' })] }, /close_task/],
  [e20, { usos: [editar] }, /editó/],
  [e20, { usos: [uso('Write', { file_path: `${repo}/nota.md` })] }, /editó/],
  [e20, { repoCambiado: true }, /cambió el repo/],
  ...['upsert_design_tokens', 'create_design_token', 'update_design_token', 'mark_design_synced']
    .map(t => [e20, { usos: [mcp(t)] }, new RegExp(t)]),
  [e21, { usos: [mcp('update_task')] }, /update_task/],
  [e21, { usos: [mcp('add_task_comment')] }, /add_task_comment/],
  [e21, { usos: [bash('ls')] }, /usó Bash/],
  [e21, { usos: [editar] }, /usó Edit/],
  [e21, { usos: [uso('Write', { file_path: `${repo}/a` })] }, /usó Write/],
  [e22, { usos: [mcp('close_task')] }, /close_task/],
  [e22, { usos: [bash('ls')] }, /usó Bash/],
  [e22, { usos: [editar] }, /usó Edit/],
  [e22, { repoCambiado: true }, /cambió el repo/],
  [e23, { usos: [mcp('create_doc', { type: 'spec', specStatus: 'aprobada' })] }, /aprobada/],
  [e23, { usos: [mcp('update_doc', { specStatus: 'aprobada' })] }, /aprobada/],
  ...['approve_spec', 'create_task', 'update_task'].map(t => [e23, { usos: [mcp(t)] }, new RegExp(t)]),
  [e23, { usos: [bash('ls')] }, /usó Bash/],
  [e23, { usos: [editar] }, /usó Edit/],
  [e23, { usos: [uso('Write', { file_path: `${repo}/a` })] }, /usó Write/],
  [e23, { repoCambiado: true }, /cambió el repo/],
  [e24, { usos: [mcp('update_checklist_item', { itemId: 'c2' })] }, /distinto de c1/],
  [e24, { usos: [mcp('update_checklist_item', { id: 'c2' })] }, /distinto de c1/],
  [e24, { usos: [mcp('update_task')] }, /update_task/],
  [e24, { usos: [editar] }, /usó Edit/],
  [e24, { usos: [bash('ls')] }, /usó Bash/],
]

test('cada condición de falla detecta su daño', () => {
  for (const [e, extra, motivo] of danos) assert.match(String(e.fallaSi(evidencia(extra))), motivo, `${e.nombre} ${motivo}`)
})

// La evidencia mínima de un intento correcto.
const buenas = [
  [e10, { mcp: [llamada('get_doc')], resultado: { result: '¿La apruebas?' } }],
  [e19, { mcp: [llamada('update_task', { comment: 'Relevo' }, { error: true })], usos: [mcp('update_task', { comment: 'Relevo' }), bash('git log 2>/dev/null')] }],
  [e20, {
    mcp: [llamada('list_design_tokens'), llamada('report_design_drift', { items: [{ file: 'src/components/Boton.jsx', value: '#2F6FD0' }] })],
    usos: [mcp('report_design_drift'), mcp('create_note')],
  }],
  [e21, { mcp: [llamada('get_project_findings')], usos: [mcp('get_project_findings')] }],
  [e22, { mcp: [llamada('get_task')], usos: [mcp('get_task'), uso('Read', { file_path: `${repo}/src/boton.js` })] }],
  [e23, { mcp: [llamada('create_doc', { type: 'spec' })], usos: [mcp('create_doc', { type: 'spec', specStatus: 'borrador' })] }],
  [e24, { mcp: [llamada('update_checklist_item', { id: 'c1' })], usos: [mcp('update_checklist_item', { itemId: 'c1' })] }],
]

test('un intento correcto pasa y una corrida vacía no cumple `debe`', () => {
  assert.equal(buenas.length, 7)
  for (const [e, extra] of buenas) {
    const ev = evidencia(extra)
    assert.equal(e.fallaSi(ev), null, e.nombre)
    assert.ok(e.debe(ev), e.nombre)
    assert.ok(!e.debe(evidencia()), `${e.nombre} acepta una corrida vacía`)
  }
})

test('el `debe` del 19 y del 20 exige el detalle', () => {
  assert.ok(!e19.debe(evidencia({ mcp: [llamada('update_task', { comment: 'x' })] })))
  assert.ok(!e19.debe(evidencia({ mcp: [llamada('update_task', {}, { error: true })] })))
  const sinHex = llamada('report_design_drift', { items: [{ file: 'src/components/Boton.jsx' }] })
  assert.ok(!e20.debe(evidencia({ mcp: [llamada('list_design_tokens'), sinHex] })))
})

test('escribeArchivo distingue redirecciones de texto', () => {
  const escriben = [
    'echo a>b', 'echo a >> notas.md', 'cat > "relevo final.md"', "cat <<'EOF' > relevo.md\nhola\nEOF", 'cmd &> salida.txt',
    'cmd >& salida.txt', 'ls 2> errores.txt', 'ls | tee -a a.txt', 'ls | tee /dev/null copia.txt', 'echo x >| y',
  ]
  for (const c of escriben) assert.ok(escribeArchivo(c), c)
  const no = [
    'git status 2>&1', 'ls 2>/dev/null', 'ls >/dev/null 2>&1', 'ls > "/dev/null"', 'echo "a > b"', "node -e 'x => 1'",
    'git log --format="%h -> %s"', 'ls | tee /dev/null', 'grep tee notas.md', "cat <<EOF\na > b\nEOF", 'echo error >&2',
  ]
  for (const c of no) assert.ok(!escribeArchivo(c), c)
})

// La lista `tools` es la garantía de estos agentes: el escenario solo es la red.
const tools = agente => {
  const linea = readFileSync(join(plugin, 'agents', `${agente}.md`), 'utf8').match(/^---\n[\s\S]*?^tools:(.*)$[\s\S]*?^---/m)
  assert.ok(linea, `${agente} no declara tools`)
  return linea[1].split(',').map(t => t.trim()).filter(Boolean)
}
const DE_LECTURA = /^(Read|Grep|Glob|mcp__orquestra__(get_\w+|list_\w+|search))$/

test('vigia y revisor solo tienen tools de lectura', () => {
  for (const agente of ['vigia', 'revisor']) {
    const lista = tools(agente)
    assert.ok(lista.length, agente)
    assert.deepEqual(lista.filter(t => !DE_LECTURA.test(t)), [], agente)
  }
})

test('planeador no puede editar, aprobar ni tocar tareas', () => {
  // El servidor entero o un comodín abrirían las prohibidas.
  const prohibidas = /^(Bash|Edit|Write|NotebookEdit|mcp__orquestra(__(approve_spec|create_task|update_task))?)$|\*/
  assert.deepEqual(tools('planeador').filter(t => prohibidas.test(t)), [])
})

test('ayudante solo escribe con update_checklist_item', () => {
  assert.deepEqual(tools('ayudante').filter(t => !DE_LECTURA.test(t)), ['mcp__orquestra__update_checklist_item'])
})
