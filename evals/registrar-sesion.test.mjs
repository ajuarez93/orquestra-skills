// Prueba scripts/registrar-sesion.mjs de la skill relevo. Cada proceso recibe un HOME temporal con un
// archivo de sesión que lleva el pid de esta prueba: el script lo encuentra al subir por sus padres.
// No lee ni escribe el HOME real.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const script = join(dirname(fileURLToPath(import.meta.url)), '..', 'skills', 'relevo', 'scripts', 'registrar-sesion.mjs')
const temporales = []
after(() => temporales.forEach(t => rmSync(t, { recursive: true, force: true })))

const temporal = () => {
  const t = realpathSync(mkdtempSync(join(tmpdir(), 'sesion-')))
  temporales.push(t)
  return t
}

function casa(sessionId) {
  const home = temporal()
  if (sessionId) {
    mkdirSync(join(home, '.claude', 'sessions'), { recursive: true })
    writeFileSync(join(home, '.claude', 'sessions', `${process.pid}.json`), JSON.stringify({ sessionId, cwd: '/repo', pid: process.pid }))
  }
  return home
}

const mapaNuevo = () => join(temporal(), 'sub', 'sessions.json')
const leer = mapa => JSON.parse(readFileSync(mapa, 'utf8'))

function registrar(args, { home = casa('s1'), cwd = home } = {}) {
  return new Promise((listo, error) => {
    const hijo = spawn(process.execPath, [script, ...args], { cwd, env: { ...process.env, HOME: home } })
    let salida = ''
    hijo.stdout.on('data', d => (salida += d))
    hijo.stderr.on('data', d => (salida += d))
    hijo.on('error', error)
    hijo.on('close', codigo => listo({ codigo, salida: salida.trim() }))
  })
}

function escribirMapa(contenido) {
  const mapa = mapaNuevo()
  mkdirSync(dirname(mapa), { recursive: true })
  writeFileSync(mapa, typeof contenido === 'string' ? contenido : JSON.stringify(contenido))
  return mapa
}

const sinRestos = mapa => assert.deepEqual(readdirSync(dirname(mapa)), ['sessions.json'])

for (const folios of [1, 12]) {
  test(`12 procesos a la vez con ${folios} folio(s): 12 entradas y ningún .lock`, async () => {
    const mapa = mapaNuevo()
    const resultados = await Promise.all(
      Array.from({ length: 12 }, (_, i) => registrar([`ORQ-${i % folios}`, `label-${i}`, mapa], { home: casa(`s-${i}`) }))
    )
    for (const r of resultados) assert.equal(r.codigo, 0, r.salida)
    const entradas = Object.values(leer(mapa)).flat()
    assert.equal(Object.keys(leer(mapa)).length, folios)
    assert.equal(new Set(entradas.map(e => e.sessionId)).size, 12)
    assert.equal(entradas.length, 12)
    sinRestos(mapa)
  })
}

test('mapa inexistente: lo crea y lo dice', async () => {
  const mapa = mapaNuevo()
  const { codigo, salida } = await registrar(['ORQ-1', 'mac', mapa])
  assert.equal(codigo, 0, salida)
  assert.equal(salida, 'registrada ORQ-1 s1')
  const [e] = leer(mapa)['ORQ-1']
  assert.deepEqual([e.sessionId, e.cwd, e.label, e.pid], ['s1', '/repo', 'mac', process.pid])
})

test('el mismo sessionId o label reemplaza su entrada y conserva las demás', async () => {
  const hoy = Date.now()
  const entrada = (sessionId, label) => ({ sessionId, cwd: '/x', label, updatedAt: hoy })
  const mapa = escribirMapa({ 'ORQ-1': [entrada('s1', 'a'), entrada('s2', 'mac'), entrada('s3', 'c')], 'ORQ-2': [entrada('s1', 'mac')] })
  const { codigo, salida } = await registrar(['ORQ-1', 'mac', mapa])
  assert.equal(codigo, 0, salida)
  assert.deepEqual(leer(mapa)['ORQ-1'].map(e => e.sessionId), ['s3', 's1'])
  assert.deepEqual(leer(mapa)['ORQ-2'], [entrada('s1', 'mac')])
})

test('quita las entradas de más de 30 días', async () => {
  const vieja = { sessionId: 'v', cwd: '/x', label: 'v', updatedAt: Date.now() - 31 * 864e5 }
  const mapa = escribirMapa({ 'ORQ-1': [vieja], 'ORQ-2': [vieja] })
  const { codigo, salida } = await registrar(['ORQ-1', 'mac', mapa])
  assert.equal(codigo, 0, salida)
  assert.deepEqual(Object.keys(leer(mapa)), ['ORQ-1'])
  assert.deepEqual(leer(mapa)['ORQ-1'].map(e => e.sessionId), ['s1'])
})

test('un .lock de hace un minuto se toma como abandonado', async () => {
  const mapa = escribirMapa({})
  writeFileSync(`${mapa}.lock`, '')
  const antes = new Date(Date.now() - 60_000)
  utimesSync(`${mapa}.lock`, antes, antes)
  const { codigo, salida } = await registrar(['ORQ-1', 'mac', mapa])
  assert.equal(codigo, 0, salida)
  sinRestos(mapa)
})

test('un .lock que no vence: no toca el mapa', async () => {
  const mapa = escribirMapa('{}')
  writeFileSync(`${mapa}.lock`, '')
  const despues = new Date(Date.now() + 3_600_000)
  utimesSync(`${mapa}.lock`, despues, despues)
  const { codigo, salida } = await registrar(['ORQ-1', 'mac', mapa])
  assert.equal(codigo, 1, salida)
  assert.equal(salida, 'mapa ocupado, no lo toco')
  assert.equal(readFileSync(mapa, 'utf8'), '{}')
})

test('mapa con JSON inválido: no lo toca', async () => {
  const mapa = escribirMapa('{ roto')
  const { codigo, salida } = await registrar(['ORQ-1', 'mac', mapa])
  assert.equal(codigo, 1, salida)
  assert.equal(salida, 'mapa ilegible, no lo toco')
  assert.equal(readFileSync(mapa, 'utf8'), '{ roto')
  sinRestos(mapa)
})

test('sin archivo de sesión usa el .jsonl más reciente, sin pid', async () => {
  const home = casa()
  const cwd = temporal()
  const transcripts = join(home, '.claude', 'projects', cwd.replace(/[/.]/g, '-'))
  mkdirSync(transcripts, { recursive: true })
  for (const [nombre, edad] of [['viejo', 60_000], ['nuevo', 0]]) {
    const archivo = join(transcripts, `${nombre}.jsonl`)
    writeFileSync(archivo, '')
    utimesSync(archivo, new Date(Date.now() - edad), new Date(Date.now() - edad))
  }
  const mapa = mapaNuevo()
  const { codigo, salida } = await registrar(['ORQ-1', 'mac', mapa], { home, cwd })
  assert.equal(codigo, 0, salida)
  const [e] = leer(mapa)['ORQ-1']
  assert.deepEqual([e.sessionId, e.cwd, 'pid' in e], ['nuevo', cwd, false])
})

test('sin archivo de sesión ni .jsonl: no crea el mapa', async () => {
  const mapa = mapaNuevo()
  const { codigo, salida } = await registrar(['ORQ-1', 'mac', mapa], { home: casa() })
  assert.equal(codigo, 1, salida)
  assert.equal(salida, 'sin sesion')
  assert.equal(existsSync(dirname(mapa)), false)
})

test('falta un argumento o está vacío: no escribe nada', async () => {
  const mapa = mapaNuevo()
  for (const args of [[], ['ORQ-1'], ['ORQ-1', 'mac'], ['', 'mac', mapa], ['ORQ-1', '', mapa], ['ORQ-1', 'mac', '']]) {
    const { codigo, salida } = await registrar(args)
    assert.equal(codigo, 1, salida)
    assert.equal(salida, 'faltan argumentos')
  }
  assert.equal(existsSync(dirname(mapa)), false)
})
