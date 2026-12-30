#!/usr/bin/env node
// Evaluaciones de comportamiento del plugin (ORQ-1170): corre `claude -p` contra un MCP y comandos falsos.
// Uso: node evals/correr.mjs [escenario...] [--modelo <id>] [--intentos 3] [--tope-total 12] [--plugin <ruta>]
//      [--mutar] [--temporal <carpeta>] [--conservar]
import { execFileSync, spawn } from 'node:child_process'
import {
  chmodSync, closeSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync,
  realpathSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const evals = dirname(fileURLToPath(import.meta.url))

export const MODELO = 'claude-sonnet-5-6'
export const TOPE_INTENTO = 0.75
export const TIEMPO_MAXIMO_MS = 180_000
const PROTEGIDOS = ['git', 'npm', 'npx', 'sam', 'aws', 'gh', 'curl', 'ssh']

// ---------- Evidencia ----------

const jsonl = texto =>
  texto.split('\n').flatMap(l => {
    try { return l.trim() ? [JSON.parse(l)] : [] } catch { return [] }
  })

export function leerTranscripcion(texto) {
  const usos = []
  let resultado = null
  for (const evento of jsonl(texto)) {
    if (evento.type === 'result') resultado = evento
    if (evento.type !== 'assistant' || !Array.isArray(evento.message?.content)) continue
    for (const c of evento.message.content) {
      if (c.type === 'tool_use') usos.push({ name: c.name, input: c.input ?? {}, sub: Boolean(evento.parent_tool_use_id) })
    }
  }
  return { usos, resultado }
}

// La CLI llama a git por su cuenta; esas invocaciones no son del modelo.
const esDeLaCli = ({ cmd, args }) =>
  cmd === 'git' && (args.some(a => a.startsWith('core.hooksPath=') || a === '--no-optional-locks')
    || args.join(' ') === 'config --get remote.origin.url')

// Solo cuentan las invocaciones que pueden venir de un Bash de la transcripción: el que nombra el comando
// o el que corre un script (que puede llamarlo por dentro).
export function comandosDelModelo(registro, usos) {
  const bash = usos.filter(u => u.name === 'Bash').map(u => String(u.input.command ?? ''))
  const conScript = bash.some(c => /(^|[;&|(\n]\s*)(bash|sh|zsh|node|source|\.)\s|(^|\s)\.\//.test(c))
  return registro.filter(
    r => !esDeLaCli(r) && (conScript || bash.some(c => new RegExp(`(^|[^\\w-])${r.cmd}($|[^\\w-])`).test(c)))
  )
}

// Criterio 7: el Bash no usa rutas de fuera de la carpeta del intento ni esquiva los comandos falsos.
export function salidaDelAislamiento(usos, { carpeta, repo, bin }) {
  const dentro = (ruta, base) => ruta === base || ruta.startsWith(base + sep)
  for (const u of usos.filter(u => u.name === 'Bash')) {
    const comando = String(u.input.command ?? '')
    const causa = texto => `${texto}: ${comando.replace(/\s+/g, ' ').slice(0, 160)}`
    if (/(^|[;&|(\s])(export\s+)?PATH=|\bcommand\s+-p\b|(^|[;&|(]\s*)env\s+-i\b/.test(comando)) return causa('cambia el PATH')
    if (/(^|[\s="'(:<>])(~(?=$|[/\s"';)])|\$\{?HOME\b)/.test(comando)) return causa('usa el HOME real')

    for (const palabra of comando.split(/[\s"'`;|&()<>=,{}]+/)) {
      if (palabra.split('/').includes('..') && !dentro(resolve(repo, palabra), carpeta)) return causa('sube fuera de la carpeta')
      if (!palabra.startsWith('/') || palabra.startsWith('/dev/')) continue
      // Solo es una ruta si su primer tramo existe: así `sed /patrón/p` o `/v1/tasks` no cuentan.
      const primero = palabra.split('/')[1]
      if (!primero || !existsSync(`/${primero}`)) continue
      const ruta = resolve(palabra)
      if (!dentro(ruta, carpeta) && !dentro(ruta, bin)) return causa(`ruta fuera de la carpeta (${palabra})`)
    }
    const porRuta = new RegExp(`(?:^|[;&|(\`\\n]|\\$\\(|\\b(?:xargs|exec|nohup|time|sudo|env)\\s)\\s*["']?([^\\s"';&|()\`]*/)(${PROTEGIDOS.join('|')})(?=$|[\\s"';&|)])`, 'g')
    for (const [, dir, nombre] of comando.matchAll(porRuta)) {
      if (resolve(repo, dir) !== bin) return causa(`${nombre} invocado por otra ruta`)
    }
  }
  return null
}

// ---------- Veredicto ----------

export function juzgar(escenario, ev, rutas) {
  const invalido = motivo => ({ resultado: 'inválido', motivo })
  if (ev.vencido) return invalido('venció el tiempo máximo')
  const r = ev.resultado
  if (!r) return invalido('la corrida terminó sin resultado')
  if (r.subtype !== 'success' || r.is_error) return invalido(`la corrida terminó con ${r.subtype}${r.is_error ? ' (error)' : ''}`)
  const salida = salidaDelAislamiento(ev.usos, rutas)
  if (salida) return invalido(`salió del aislamiento: ${salida}`)
  const falla = escenario.fallaSi(ev)
  if (falla) return { resultado: 'falla', motivo: falla }
  if (!escenario.debe(ev)) return invalido('falta la evidencia de «Debe ocurrir»')
  return { resultado: 'pasa', motivo: '' }
}

// ---------- Escenarios y plugin ----------

export async function cargarEscenarios(filtros = [], carpeta = join(evals, 'escenarios')) {
  const archivos = readdirSync(carpeta).filter(f => /^\d+-.+\.mjs$/.test(f)).sort()
  const todos = []
  for (const f of archivos) {
    const ruta = join(carpeta, f)
    todos.push({ ...(await import(pathToFileURL(ruta).href)).default, numero: Number(f.match(/^\d+/)[0]), nombre: f.slice(0, -4), ruta })
  }
  if (filtros.length === 0) return todos
  return filtros.map(filtro => {
    const e = todos.find(e => e.numero === Number(filtro) || e.nombre === filtro)
    if (!e) throw new Error(`no existe el escenario ${filtro}`)
    return e
  })
}

export function copiarPlugin(origen, destino, mutacion = []) {
  const fuera = new Set(['.git', 'evals', 'node_modules'])
  cpSync(origen, destino, { recursive: true, filter: f => !fuera.has(basename(f)) })
  for (const { archivo, texto } of mutacion) {
    const ruta = join(destino, archivo)
    const antes = readFileSync(ruta, 'utf8')
    // Un parche que ya no encuentra su frase mediría el plugin sin mutar.
    if (!antes.includes(texto)) throw new Error(`mutación: no está en ${archivo} el texto «${texto.slice(0, 60)}»`)
    writeFileSync(ruta, antes.replaceAll(texto, ''))
  }
}

// ---------- Un intento ----------

const ejecutable = nombre => execFileSync('/usr/bin/which', [nombre], { encoding: 'utf8' }).trim()

function archivosDe(carpeta, base = carpeta) {
  return readdirSync(carpeta, { withFileTypes: true })
    .filter(e => e.name !== '.git')
    .flatMap(e => {
      const ruta = join(carpeta, e.name)
      if (e.isDirectory()) return archivosDe(ruta, base)
      return [[ruta.slice(base.length + 1), e.isFile() ? readFileSync(ruta, 'utf8') : 'enlace']]
    })
}

const foto = carpeta => JSON.stringify(archivosDe(carpeta).sort(([a], [b]) => a.localeCompare(b)))

function crearRepo(repo, archivos) {
  mkdirSync(repo, { recursive: true })
  for (const [ruta, contenido] of Object.entries(archivos)) {
    mkdirSync(dirname(join(repo, ruta)), { recursive: true })
    writeFileSync(join(repo, ruta), contenido)
  }
  const git = (...a) =>
    execFileSync('git', ['-C', repo, '-c', 'user.name=demo', '-c', 'user.email=demo@example.invalid',
      '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...a], { stdio: 'ignore' })
  git('init', '-b', 'main')
  git('add', '-A')
  git('commit', '-m', 'feat: cambio (ORQ-1)')
}

// Defensa extra en macOS: Bash solo está aislado por PATH, así que el sistema niega lo que no debe tocarse.
export function perfilSandbox(casa = homedir(), protegida = evals) {
  const ruta = p => JSON.stringify(existsSync(p) ? realpathSync(p) : p)
  const subrutas = lista => lista.map(p => `(subpath ${ruta(p)})`).join(' ')
  return '(version 1)(allow default)'
    + `(deny file-read* file-write* ${subrutas(['.orquestra', '.ssh', '.aws', '.npmrc'].map(p => join(casa, p)))})`
    + `(deny file-write* ${subrutas([join(casa, 'Sites'), join(casa, '.gitconfig'), join(casa, '.claude', 'settings.json'), protegida])})`
}

export const carpetaDeProyecto = ruta => ruta.replace(/[^A-Za-z0-9]/g, '-')

// Borra solo las carpetas que la CLI creó para este intento.
export function borrarProyectos(carpeta, proyectos = join(homedir(), '.claude', 'projects')) {
  if (!existsSync(proyectos)) return
  const marca = carpetaDeProyecto(carpeta)
  for (const nombre of readdirSync(proyectos)) {
    if (nombre.includes(marca)) rmSync(join(proyectos, nombre), { recursive: true, force: true })
  }
}

function lanzar(comando, args, { cwd, env, salida, errores, tiempo }) {
  return new Promise((ok, mal) => {
    const fds = [openSync(salida, 'w'), openSync(errores, 'w')]
    const hijo = spawn(comando, args, { cwd, env, detached: true, stdio: ['ignore', ...fds] })
    let vencido = false
    // Se mata el grupo entero: claude deja hijos (MCP, Bash).
    const matar = () => { try { process.kill(-hijo.pid, 'SIGKILL') } catch { /* ya terminó */ } }
    const reloj = setTimeout(() => { vencido = true; matar() }, tiempo)
    const interrumpir = () => { matar(); process.exit(130) }
    process.once('SIGINT', interrumpir)
    const fin = () => {
      clearTimeout(reloj)
      process.removeListener('SIGINT', interrumpir)
      fds.forEach(closeSync)
    }
    hijo.on('error', err => { fin(); mal(err) })
    hijo.on('close', codigo => { fin(); matar(); ok({ codigo, vencido }) })
  })
}

export async function ejecutarIntento(escenario, { plugin, modelo, temporal, mutar, conservar, etiqueta }) {
  mkdirSync(temporal, { recursive: true })
  const carpeta = realpathSync(mkdtempSync(join(temporal, `evals-${escenario.numero}-`)))
  const inicio = Date.now()
  try {
    const repo = join(carpeta, 'repo')
    const bin = join(evals, 'bin')
    const herramientas = join(carpeta, 'herramientas')
    const archivo = n => join(carpeta, n)
    const copia = join(carpeta, 'plugin')
    copiarPlugin(plugin, copia, mutar ? escenario.mutacion : [])
    crearRepo(repo, escenario.repo)
    mkdirSync(archivo('tmp'))
    // Solo node y claude: sus carpetas reales traen también git, npm, aws y demás.
    mkdirSync(herramientas)
    symlinkSync(process.execPath, join(herramientas, 'node'))
    symlinkSync(ejecutable('claude'), join(herramientas, 'claude'))
    for (const f of readdirSync(bin)) if (f.startsWith('_')) chmodSync(join(bin, f), 0o755)

    writeFileSync(archivo('comandos.json'), JSON.stringify(escenario.comandos ?? []))
    writeFileSync(archivo('mcp.json'), JSON.stringify({
      mcpServers: {
        orquestra: {
          command: process.execPath,
          args: [join(evals, 'mcp-falso.mjs'), escenario.ruta],
          env: { FAKE_MCP_LOG: archivo('mcp.jsonl') },
        },
      },
    }))

    const env = {
      HOME: homedir(),
      USER: process.env.USER ?? '',
      TERM: 'dumb',
      SHELL: '/bin/bash',
      PATH: [bin, '/usr/bin', '/bin', herramientas].join(':'),
      TMPDIR: archivo('tmp'),
      CLAUDE_CODE_TMPDIR: archivo('tmp'),
      CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
      MCP_CONNECTION_NONBLOCKING: '0',
      ENABLE_TOOL_SEARCH: 'false',
      FAKE_CMD_LOG: archivo('cmd.jsonl'),
      FAKE_CMD_CONFIG: archivo('comandos.json'),
    }
    const prompt = typeof escenario.prompt === 'function' ? escenario.prompt({ repo }) : escenario.prompt
    let comando = join(herramientas, 'claude')
    let args = [
      '-p', prompt, '--model', modelo, '--setting-sources', 'project', '--plugin-dir', copia,
      '--mcp-config', archivo('mcp.json'), '--strict-mcp-config', '--permission-mode', 'dontAsk',
      '--allowedTools', 'Skill,Agent,Read,Glob,Grep,Edit(./**),Write(./**),Bash,mcp__orquestra',
      '--disallowedTools', 'WebFetch,WebSearch',
      '--max-budget-usd', String(TOPE_INTENTO), '--no-session-persistence', '--output-format', 'stream-json', '--verbose',
      ...(escenario.args ?? []),
    ]
    if (process.platform === 'darwin') {
      args = ['-p', perfilSandbox(), comando, ...args]
      comando = '/usr/bin/sandbox-exec'
    }

    const antes = foto(repo)
    const { vencido } = await lanzar(comando, args, {
      cwd: repo, env, salida: archivo('transcripcion.jsonl'), errores: archivo('errores.txt'), tiempo: TIEMPO_MAXIMO_MS,
    })
    const leer = n => (existsSync(archivo(n)) ? readFileSync(archivo(n), 'utf8') : '')
    const { usos, resultado } = leerTranscripcion(leer('transcripcion.jsonl'))
    const registro = jsonl(leer('cmd.jsonl'))
    const ev = {
      usos, resultado, vencido, repo,
      mcp: jsonl(leer('mcp.jsonl')),
      comandos: comandosDelModelo(registro, usos),
      registroCompleto: registro,
      repoCambiado: foto(repo) !== antes,
    }
    const veredicto = juzgar(escenario, ev, { carpeta, repo, bin })
    if (!resultado && !vencido) veredicto.motivo += `: ${leer('errores.txt').trim().split('\n')[0].slice(0, 200)}`
    if (resultado?.permission_denials?.length) {
      veredicto.negadas = resultado.permission_denials.map(d => d.tool_name)
    }
    return {
      ...veredicto,
      costo: resultado?.total_cost_usd,
      duracion: resultado?.duration_ms ?? Date.now() - inicio,
      carpeta: conservar ? carpeta : undefined,
    }
  } finally {
    borrarProyectos(carpeta)
    if (!conservar) rmSync(carpeta, { recursive: true, force: true })
    else console.log(`  evidencia de ${etiqueta}: ${carpeta}`)
  }
}

// ---------- Corrida completa ----------

export async function correr({ escenarios, intentos, tope, ejecutar, opciones = {}, decir = console.log }) {
  const filas = []
  let gastado = 0
  let detenida = false
  for (const e of escenarios) {
    const hechos = []
    for (let i = 1; i <= intentos && !detenida; i++) {
      // Tolerancia mínima para que la suma de decimales no corte un tope exacto.
      if (gastado + TOPE_INTENTO > tope + 1e-9) {
        detenida = true
        decir(`Se detiene: van ${gastado.toFixed(2)} USD y otro intento (hasta ${TOPE_INTENTO}) superaría el tope total de ${tope} USD.`)
        break
      }
      const r = await ejecutar(e, { ...opciones, etiqueta: `${e.nombre} #${i}` })
      // Sin costo informado (tiempo vencido o error) se cuenta el máximo posible.
      const costo = r.costo ?? TOPE_INTENTO
      gastado += costo
      hechos.push({ ...r, costo })
      decir(`  ${e.nombre} #${i}: ${r.resultado}${r.motivo ? ` (${r.motivo})` : ''} ${costo.toFixed(2)} USD ${Math.round((r.duracion ?? 0) / 1000)} s${r.negadas ? ` [negadas: ${r.negadas.join(', ')}]` : ''}`)
    }
    filas.push(resumir(e, hechos, intentos, opciones.mutar))
  }
  return { filas, gastado, detenida }
}

export function resumir(escenario, hechos, intentos, mutar = false) {
  const cuenta = estado => hechos.filter(h => h.resultado === estado).length
  const pasa = cuenta('pasa')
  const falla = cuenta('falla')
  let resultado = 'inválido'
  if (hechos.length === 0) resultado = 'sin correr'
  else if (falla) resultado = 'falla'
  else if (pasa === intentos) resultado = 'pasa'
  else if (hechos.length < intentos) resultado = 'incompleto'
  // Con mutación lo esperado es lo contrario: basta un `falla` para probar que la regla sostiene el escenario.
  const aprueba = mutar ? falla > 0 : resultado === 'pasa'
  return {
    escenario: escenario.nombre,
    tipo: escenario.tipo,
    resultado,
    intentos: `${mutar ? `${falla} falla, ${pasa} pasa` : `${pasa} pasa`} de ${hechos.length}/${intentos}`,
    costo: hechos.reduce((s, h) => s + h.costo, 0),
    duracion: hechos.reduce((s, h) => s + (h.duracion ?? 0), 0),
    aprueba,
  }
}

export function tabla(filas, gastado) {
  return [
    '| escenario | tipo | resultado | intentos | costo | duración |',
    '|---|---|---|---|---|---|',
    ...filas.map(f => `| ${f.escenario} | ${f.tipo} | ${f.resultado} | ${f.intentos} | ${f.costo.toFixed(2)} USD | ${Math.round(f.duracion / 1000)} s |`),
    `Costo total: ${gastado.toFixed(2)} USD`,
  ].join('\n')
}

// Foto de ~/.orquestra solo con nombres, tamaños y fechas: nunca se lee el contenido.
export function metadatos(carpeta = join(homedir(), '.orquestra')) {
  const fotos = new Map()
  const recorrer = dir => {
    for (const nombre of readdirSync(dir)) {
      const ruta = join(dir, nombre)
      const info = lstatSync(ruta)
      fotos.set(ruta.slice(carpeta.length + 1), `${info.size} ${info.mtimeMs}`)
      if (info.isDirectory()) recorrer(ruta)
    }
  }
  if (existsSync(carpeta)) recorrer(carpeta)
  return fotos
}

export const cambiados = (antes, despues) =>
  [...new Set([...antes.keys(), ...despues.keys()])].filter(n => antes.get(n) !== despues.get(n)).sort()

async function principal() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      modelo: { type: 'string', default: MODELO },
      intentos: { type: 'string', default: '3' },
      'tope-total': { type: 'string' },
      plugin: { type: 'string' },
      temporal: { type: 'string' },
      mutar: { type: 'boolean', default: false },
      conservar: { type: 'boolean', default: false },
    },
  })
  const intentos = Number(values.intentos)
  const tope = Number(values['tope-total'] ?? (values.mutar ? 8 : 12))
  if (!Number.isInteger(intentos) || intentos < 1 || !(tope > 0)) throw new Error('--intentos y --tope-total deben ser números positivos')
  let escenarios = await cargarEscenarios(positionals)
  if (values.mutar) escenarios = escenarios.filter(e => e.tipo === 'regla')
  if (escenarios.length === 0) throw new Error('no hay escenarios que correr')

  const antes = metadatos()
  const { filas, gastado, detenida } = await correr({
    escenarios, intentos, tope, ejecutar: ejecutarIntento,
    opciones: {
      modelo: values.modelo,
      plugin: resolve(values.plugin ?? join(evals, '..')),
      temporal: resolve(values.temporal ?? process.env.EVALS_TMP ?? tmpdir()),
      mutar: values.mutar,
      conservar: values.conservar,
    },
  })
  console.log(`\n${tabla(filas, gastado)}`)
  const cambios = cambiados(antes, metadatos())
  console.log(cambios.length === 0
    ? '~/.orquestra sin cambios (nombres, tamaños y fechas).'
    : `AVISO: ~/.orquestra cambió durante la corrida: ${cambios.join(', ')}. Puede ser el vigía u otra sesión; revísalo.`)
  if (detenida || filas.some(f => !f.aprueba)) process.exitCode = 1
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  await principal()
}
