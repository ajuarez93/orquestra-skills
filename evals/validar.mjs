#!/usr/bin/env node
// Validación estática del plugin: requisito antes de publicar (ORQ-1169).
// Uso: node evals/validar.mjs [--raiz <ruta del plugin>] [--mcp <ruta de server.mjs>]
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const { values: args } = parseArgs({ options: { raiz: { type: 'string' }, mcp: { type: 'string' } } })
const raiz = resolve(args.raiz ?? join(dirname(fileURLToPath(import.meta.url)), '..'))

const SEMVER = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/

// Topes de tamaño en caracteres, fijados sobre lo medido en la 0.19.5 con ~15 % de margen (ORQ-1190).
const TOPES = {
  skill: 18_000, // cada SKILL.md; el mayor medía 15.694
  descripcion: 1024, // cada description; la mayor medía 963 y 1024 es el límite de la plataforma
  descripciones: 7000, // suma de las descripciones de skills, que se cargan en cada sesión; medía 6118
}

// «## Reglas» de cada skill (ORQ-1191): al principio, porque tras compactar solo se conserva el inicio,
// y con largos acotados para que el límite de líneas no se cumpla juntando todo en una.
const REGLAS = {
  ultimaLinea: 30, // contada desde la línea 1, con el frontmatter
  linea: 450, // caracteres; la mayor medía 393
  seccion: 1800, // caracteres; la mayor medía 1036
}

class Omitido extends Error {}
class Aviso extends Error {}

const leer = (...p) => readFileSync(join(raiz, ...p), 'utf8')
const listar = dir => (existsSync(join(raiz, dir)) ? readdirSync(join(raiz, dir), { withFileTypes: true }) : [])
const skills = () => listar('skills').filter(e => e.isDirectory()).map(e => e.name).sort()
const agentes = () => listar('agents').filter(e => e.name.endsWith('.md')).map(e => e.name.slice(0, -3)).sort()
// Las skills sin SKILL.md las reporta el punto 1; los demás puntos solo leen las que existen.
const textosSkills = () =>
  skills().filter(s => existsSync(join(raiz, 'skills', s, 'SKILL.md'))).map(s => [s, leer('skills', s, 'SKILL.md')])

// Lee solo lo que usa el plugin: `clave: valor` en una línea y bloques `>` o `|`.
function frontmatter(texto) {
  const m = texto.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (!m) return null
  const campos = {}
  const lineas = m[1].split(/\r?\n/)
  for (let i = 0; i < lineas.length; i++) {
    const par = lineas[i].match(/^([A-Za-z][\w-]*):\s*(.*)$/)
    if (!par) continue
    let valor = par[2].trim()
    if (/^[>|][+-]?$/.test(valor) || valor === '') {
      const bloque = []
      while (/^\s+\S/.test(lineas[i + 1] ?? '')) bloque.push(lineas[++i].trim())
      valor = bloque.join(' ')
    } else if (valor.startsWith('"')) {
      try { valor = JSON.parse(valor) } catch { valor = valor.slice(1, -1) }
    } else if (valor.startsWith("'")) {
      valor = valor.slice(1, -1).replaceAll("''", "'")
    }
    campos[par[1]] = valor
  }
  return campos
}

// Contenido de cada par de comillas invertidas fuera de los bloques de código.
const tramos = texto =>
  [...texto.replace(/^[ \t]*```[\s\S]*?^[ \t]*```/gm, '').matchAll(/`([^`\n]+)`/g)].map(m => m[1])

// Línea `<!-- clave: a, b -->`. Devuelve null si no está.
function declaracion(texto, clave) {
  const lineas = [...texto.matchAll(new RegExp(`^<!--[ \\t]*${clave}:(.*?)-->[ \\t]*$`, 'gm'))]
  if (lineas.length === 0) return null
  return lineas.flatMap(m => m[1].split(',')).map(x => x.trim()).filter(Boolean)
}

const fallarSi = errores => {
  if (errores.length) throw new Error(errores.join('; '))
}

function puntoSkills() {
  const errores = []
  if (skills().length === 0) errores.push('no hay skills en skills/')
  for (const s of skills()) {
    const ruta = `skills/${s}/SKILL.md`
    if (!existsSync(join(raiz, ruta))) { errores.push(`falta ${ruta}`); continue }
    const f = frontmatter(leer(ruta))
    if (!f) { errores.push(`${ruta}: sin frontmatter`); continue }
    if (f.name !== s) errores.push(`${ruta}: name "${f.name ?? ''}" distinto de la carpeta`)
    if (!f.description) errores.push(`${ruta}: falta description`)
    if (!SEMVER.test(f.version ?? '')) errores.push(`${ruta}: version "${f.version ?? ''}" no es semver`)
  }
  fallarSi(errores)
}

function puntoAgentes() {
  const errores = []
  for (const a of agentes()) {
    const ruta = `agents/${a}.md`
    const f = frontmatter(leer(ruta))
    if (!f) { errores.push(`${ruta}: sin frontmatter`); continue }
    if (f.name !== a) errores.push(`${ruta}: name "${f.name ?? ''}" distinto del archivo`)
    if (!f.description) errores.push(`${ruta}: falta description`)
    if (!f.model) errores.push(`${ruta}: falta model`)
    // Lista cerrada: con solo `disallowedTools` el agente hereda Bash y las tools de escritura del MCP.
    if (!f.tools) errores.push(`${ruta}: falta tools`)
  }
  fallarSi(errores)
}

function puntoReferencias() {
  const errores = []
  for (const [s, texto] of textosSkills()) {
    const carpeta = join(raiz, 'skills', s)
    // Con o sin `${CLAUDE_SKILL_DIR}/` delante; cualquier otra carpeta antes no es una ruta de la skill.
    for (const [, dir, cita] of texto.matchAll(/(?:(?<![\w/.-])|(?<=\$\{CLAUDE_SKILL_DIR\}\/))(references|scripts)\/([\w./-]*\w)/g)) {
      const destino = resolve(carpeta, dir, cita)
      if (!destino.startsWith(carpeta + sep) || !existsSync(destino) || !statSync(destino).isFile()) {
        errores.push(`skills/${s}: no existe ${dir}/${cita}`)
      }
    }
  }
  fallarSi([...new Set(errores)])
}

function puntoAgentesDeclarados() {
  const errores = []
  const existentes = agentes()
  for (const [s, texto] of textosSkills()) {
    const declarados = declaracion(texto, 'agentes') ?? []
    for (const a of declarados) {
      if (!existentes.includes(a)) errores.push(`skills/${s}: declara el agente "${a}", que no está en agents/`)
    }
    for (const tramo of new Set(tramos(texto))) {
      // En la skill que se llama igual que un agente (vigia), ese nombre es la skill o su comando.
      if (tramo !== s && existentes.includes(tramo) && !declarados.includes(tramo)) {
        errores.push(`skills/${s}: cita \`${tramo}\` y no lo declara en la línea agentes`)
      }
    }
  }
  fallarSi(errores)
}

function puntoReadme() {
  const errores = []
  const readme = leer('README.md')
  const enlazadas = new Set([...readme.matchAll(/\]\((?:\.\/)?skills\/([^/)#]+)\/?(?:SKILL\.md)?(?:#[^)]*)?\)/g)].map(m => m[1]))
  const seccion = readme.match(/^## Agentes[ \t]*$([\s\S]*?)(?=^## |(?![\s\S]))/m)?.[1]
  if (seccion === undefined) errores.push('README sin la sección "## Agentes"')
  // Primera celda de cada fila de la tabla: nombre entre comillas invertidas o enlace.
  const enTabla = new Set(
    [...(seccion ?? '').matchAll(/^\|[ \t]*\[?`?([a-z0-9][a-z0-9-]*)`?(?:\]\([^)]*\))?[ \t]*\|/gm)]
      .filter(m => /[`[]/.test(m[0]))
      .map(m => m[1])
  )
  for (const s of skills()) if (!enlazadas.has(s)) errores.push(`README no lista la skill ${s}`)
  for (const s of enlazadas) if (!skills().includes(s)) errores.push(`README lista la skill ${s}, que no existe`)
  for (const a of agentes()) if (!enTabla.has(a)) errores.push(`README no lista el agente ${a}`)
  for (const a of enTabla) if (!agentes().includes(a)) errores.push(`README lista el agente ${a}, que no existe`)
  fallarSi(errores)
}

const git = (...a) =>
  execFileSync('git', ['-C', raiz, ...a], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 30_000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  })

function compararSemver(a, b) {
  const [x, y] = [a, b].map(v => v.match(SEMVER))
  for (let i = 1; i <= 3; i++) if (Number(x[i]) !== Number(y[i])) return Number(x[i]) - Number(y[i])
  if (x[4] === y[4]) return 0
  if (!x[4]) return 1
  if (!y[4]) return -1
  return x[4].localeCompare(y[4], 'en', { numeric: true })
}

function puntoVersion() {
  let version
  try { version = JSON.parse(leer('.claude-plugin', 'plugin.json')).version } catch (err) {
    throw new Error(`plugin.json no es JSON válido: ${err.message}`)
  }
  if (!SEMVER.test(version ?? '')) throw new Error(`version "${version ?? ''}" de plugin.json no es semver`)
  try {
    // Sin esta comprobación, una copia dentro de otro repo se compararía contra ese repo.
    if (realpathSync(git('rev-parse', '--show-toplevel').trim()) !== realpathSync(raiz)) {
      throw new Error('la raíz no es un repo git')
    }
    git('fetch', '--quiet', 'origin', 'main')
  } catch (err) {
    throw new Omitido(`no se pudo leer origin/main: ${primeraLinea(err.stderr || err.message)}`)
  }
  const cambiados = [
    ...git('diff', '--name-only', 'FETCH_HEAD', '--', 'skills', 'agents').split('\n'),
    ...git('ls-files', '--others', '--exclude-standard', '--', 'skills', 'agents').split('\n'),
  ].filter(Boolean)
  if (cambiados.length === 0) return
  const publicada = JSON.parse(git('show', 'FETCH_HEAD:.claude-plugin/plugin.json')).version
  if (compararSemver(version, publicada) <= 0) {
    throw new Error(`cambió ${cambiados[0]} (${cambiados.length} en total) y la version ${version} no es mayor que ${publicada} de origin/main`)
  }
}

function rutaMcp() {
  if (args.mcp) return resolve(args.mcp)
  // Desde un worktree la carpeta hermana no existe: se parte de la carpeta principal del repo.
  let principal = raiz
  try { principal = dirname(resolve(raiz, git('rev-parse', '--git-common-dir').trim())) } catch { /* sin git: la raíz */ }
  return join(dirname(principal), 'orquestra-mcp', 'src', 'server.mjs')
}

// Además de `registerTool`, el MCP registra tools con registerRead, registerCreate, registerUpdate y
// accessTool, en server.mjs y en módulos vecinos, con el nombre a veces en la línea siguiente.
const TOOL_LITERAL = /\b(?:register[A-Za-z]*|accessTool)\(\s*'([a-z0-9_]+)'/g
// `for (const [name, …] of [['a', …], ['b', …]]) { server.registerTool(name, …`: el nombre sale de la lista.
const TOOL_BUCLE = /for\s*\(\s*const\s*\[\s*name\b[^\]]*\]\s*of\s*\[((?:\s*\[[^\]]*\]\s*,?)+)\s*\]\s*\)\s*\{\s*server\.registerTool\(\s*name\b/g

function toolsDelMcp(server) {
  const carpeta = dirname(server)
  const archivos = [server, ...readdirSync(carpeta).filter(f => f.endsWith('.mjs')).map(f => join(carpeta, f))]
  const tools = new Set(
    archivos.flatMap(f => {
      const codigo = readFileSync(f, 'utf8')
      const enBucle = [...codigo.matchAll(TOOL_BUCLE)].flatMap(m => [...m[1].matchAll(/\[\s*'([a-z0-9_]+)'/g)])
      return [...codigo.matchAll(TOOL_LITERAL), ...enBucle].map(m => m[1])
    })
  )
  // Solo la anuncia el servidor de «sin configurar»; el normal no la tiene.
  tools.delete('diagnostico_conexion')
  return tools
}

// Cuenta `tool`, `tool(...)`, `tool {...}` y `mcp__orquestra__tool`.
const toolCitada = tramo => tramo.match(/^(?:mcp__orquestra__)?([a-z0-9_]+)(?=$|[\s({:])/)?.[1]

function puntoTools() {
  const server = rutaMcp()
  if (!existsSync(server)) throw new Omitido(`no existe ${server} (usa --mcp)`)
  const tools = toolsDelMcp(server)
  if (tools.size === 0) throw new Error(`${server} no registra ninguna tool reconocible`)
  const errores = []
  for (const [s, texto] of textosSkills()) {
    const declaradas = declaracion(texto, 'tools-mcp')
    if (declaradas === null) errores.push(`skills/${s}: falta la línea tools-mcp`)
    for (const t of declaradas ?? []) {
      if (!tools.has(t)) errores.push(`skills/${s}: declara la tool "${t}", que no está en el MCP`)
    }
    for (const t of new Set(tramos(texto).map(toolCitada))) {
      if (tools.has(t) && !declaradas?.includes(t)) errores.push(`skills/${s}: cita \`${t}\` y no la declara en tools-mcp`)
    }
  }
  for (const a of agentes()) {
    const f = frontmatter(leer('agents', `${a}.md`)) ?? {}
    for (const [, t] of `${f.tools ?? ''} ${f.disallowedTools ?? ''}`.matchAll(/mcp__orquestra__([a-z0-9_]+)/g)) {
      if (!tools.has(t)) errores.push(`agents/${a}.md: usa la tool "${t}", que no está en el MCP`)
    }
  }
  fallarSi(errores)
}

function puntoTamanoSkills() {
  const errores = []
  for (const [s, texto] of textosSkills()) {
    const largo = [...texto].length
    if (largo > TOPES.skill) errores.push(`skills/${s}/SKILL.md: ${largo} caracteres (tope ${TOPES.skill})`)
  }
  fallarSi(errores)
}

function puntoDescripciones() {
  const errores = []
  let suma = 0
  for (const [s, texto] of textosSkills()) {
    const largo = [...(frontmatter(texto)?.description ?? '')].length
    suma += largo
    if (largo > TOPES.descripcion) errores.push(`skills/${s}: description de ${largo} caracteres (tope ${TOPES.descripcion})`)
  }
  if (suma > TOPES.descripciones) errores.push(`las descripciones de skills suman ${suma} caracteres (tope ${TOPES.descripciones})`)
  fallarSi(errores)
}

// «no tienes `approve_spec`» nombra la tool para prohibirla: no es un uso.
const NEGACION = /\b(?:no|nunca)\s+(?:tienes|tiene|uses|usa|llames|llama|puedes|puede)\b[^.;\n]*$/i
const negada = (texto, indice) => NEGACION.test(texto.slice(texto.lastIndexOf('\n', indice) + 1, indice))

// Nombres completos `mcp__server__tool` que el cuerpo de un agente usa. Un nombre sin prefijo cuenta solo
// entre comillas invertidas, fuera de los bloques de código y si es una tool del MCP de Orquestra.
function toolsDelCuerpo(cuerpo, delMcp) {
  const usadas = new Set()
  for (const m of cuerpo.matchAll(/\bmcp__[A-Za-z0-9-]+(?:_[A-Za-z0-9-]+)*__\w+/g)) {
    if (!negada(cuerpo, m.index)) usadas.add(m[0])
  }
  const sinBloques = cuerpo.replace(/^[ \t]*```[\s\S]*?^[ \t]*```/gm, '')
  for (const m of sinBloques.matchAll(/`([^`\n]+)`/g)) {
    const t = toolCitada(m[1])
    if (delMcp.has(t) && !negada(sinBloques, m.index)) usadas.add(`mcp__orquestra__${t}`)
  }
  return usadas
}

const archivosMd = dir =>
  listar(dir).flatMap(e => (e.isDirectory() ? archivosMd(`${dir}/${e.name}`) : e.name.endsWith('.md') ? [`${dir}/${e.name}`] : []))

function puntoToolsCitadas() {
  const server = rutaMcp()
  const delMcp = existsSync(server) ? toolsDelMcp(server) : new Set()
  const errores = []
  for (const a of agentes()) {
    const texto = leer('agents', `${a}.md`)
    const lista = (frontmatter(texto)?.tools ?? '').split(',').map(x => x.trim()).filter(Boolean)
    // Una entrada puede ser una tool, un comodín `mcp__x__*` o un servidor entero `mcp__x`.
    const permitida = t =>
      lista.some(l => l === t || (l.endsWith('*') && t.startsWith(l.slice(0, -1))) || t.startsWith(`${l}__`))
    for (const t of toolsDelCuerpo(texto.replace(/^---\r?\n[\s\S]*?\r?\n---/, ''), delMcp)) {
      if (!permitida(t)) errores.push(`agents/${a}.md: cita ${t} y no está en tools`)
    }
  }
  // Sin MCP no se distinguen los nombres sin prefijo ni las tools de references/.
  if (delMcp.size === 0) {
    fallarSi(errores)
    throw new Omitido(`no hay tools del MCP en ${server} (usa --mcp)`)
  }
  for (const [s, texto] of textosSkills()) {
    const declaradas = declaracion(texto, 'tools-mcp') ?? []
    for (const ruta of archivosMd(`skills/${s}/references`)) {
      for (const t of new Set(tramos(leer(ruta)).map(toolCitada))) {
        if (delMcp.has(t) && !declaradas.includes(t)) errores.push(`${ruta}: cita \`${t}\` y la skill no la declara en tools-mcp`)
      }
    }
  }
  fallarSi(errores)
}

// Solo bloques de código: en una tubería manda el código de salida de `tail` o `head`.
function puntoPipefail() {
  const errores = []
  const textos = [
    ...textosSkills().map(([s, texto]) => [`skills/${s}/SKILL.md`, texto]),
    ...agentes().map(a => [`agents/${a}.md`, leer('agents', `${a}.md`)]),
  ]
  for (const [ruta, texto] of textos) {
    for (const [, , bloque] of texto.matchAll(/^[ \t]*(`{3,})[^\n]*\n([\s\S]*?)^[ \t]*\1[ \t]*$/gm)) {
      // Ni `||` ni el `\|` de una expresión de grep son tuberías.
      const tuberia = bloque.match(/(?<![|\\])\|&?\s*(?:tail|head)\b/)
      if (tuberia && !/\bset\s+-[A-Za-z]*o\s+pipefail\b/.test(bloque.slice(0, tuberia.index))) {
        const linea = bloque.slice(0, tuberia.index).split('\n').length - 1
        errores.push(`${ruta}: tubería sin pipefail en "${bloque.split('\n')[linea].trim()}"`)
      }
    }
  }
  fallarSi(errores)
}

// Un escenario cubre una skill con `/orquestra:x` o `skills/x/`, y un agente con `orquestra:x` o `agents/x.md`.
function puntoCobertura() {
  const escenarios = listar('evals/escenarios').filter(e => e.name.endsWith('.mjs'))
  if (escenarios.length === 0) throw new Omitido('no hay escenarios en evals/escenarios/')
  const texto = escenarios.map(e => leer('evals', 'escenarios', e.name)).join('\n')
  const sinSkill = skills().filter(s => !new RegExp(`(?:/orquestra:|skills/)${s}(?![\\w-])`).test(texto))
  const sinAgente = agentes().filter(a => !new RegExp(`(?:(?<!/)orquestra:|agents/)${a}(?![\\w-])`).test(texto))
  const faltan = [
    sinSkill.length && `skills: ${sinSkill.join(', ')}`,
    sinAgente.length && `agentes: ${sinAgente.join(', ')}`,
  ].filter(Boolean)
  if (faltan.length) throw new Aviso(`sin escenario: ${faltan.join('; ')}`)
}

function puntoValidate() {
  try {
    execFileSync('claude', ['plugin', 'validate', raiz], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000 })
  } catch (err) {
    if (err.code === 'ENOENT') throw new Omitido('no se encontró el comando claude')
    const salida = `${err.stdout ?? ''}\n${err.stderr ?? ''}`
    const causa = salida.split('\n').map(l => l.trim()).filter(l => l.startsWith('❯')).join(' ')
    throw new Error(causa || primeraLinea(salida.trim() || err.message))
  }
}

function puntoReglas() {
  const errores = []
  for (const [s, texto] of textosSkills()) {
    const ruta = `skills/${s}/SKILL.md`
    // Los bloques de código quedan en blanco, sin mover los números de línea.
    const lineas = texto
      .replace(/^[ \t]*(`{3,})[^\n]*\n[\s\S]*?^[ \t]*\1[ \t]*$/gm, bloque => bloque.replace(/[^\n]/g, ''))
      .split(/\r?\n/)
    const inicios = lineas.flatMap((l, i) => (/^## Reglas[ \t]*$/.test(l) ? [i] : []))
    if (inicios.length !== 1) {
      errores.push(`${ruta}: ${inicios.length ? 'sección "## Reglas" repetida' : 'falta la sección "## Reglas"'}`)
      continue
    }
    const siguiente = lineas.findIndex((l, i) => i > inicios[0] && l.startsWith('## '))
    const seccion = lineas.slice(inicios[0], siguiente < 0 ? lineas.length : siguiente)
    while (seccion.at(-1)?.trim() === '') seccion.pop()
    if (!seccion.some(l => l.startsWith('- '))) errores.push(`${ruta}: "## Reglas" sin ningún punto "- "`)
    const ultima = inicios[0] + seccion.length
    if (ultima > REGLAS.ultimaLinea) errores.push(`${ruta}: "## Reglas" termina en la línea ${ultima} (tope ${REGLAS.ultimaLinea})`)
    seccion.forEach((l, i) => {
      const largo = [...l].length
      if (largo > REGLAS.linea) errores.push(`${ruta}: línea ${inicios[0] + i + 1} de ${largo} caracteres (tope ${REGLAS.linea})`)
    })
    const total = [...seccion.join('\n')].length
    if (total > REGLAS.seccion) errores.push(`${ruta}: "## Reglas" de ${total} caracteres (tope ${REGLAS.seccion})`)
  }
  fallarSi(errores)
}

function primeraLinea(texto) {
  return String(texto).trim().split('\n')[0]
}

const puntos = [
  ['Frontmatter de las skills', puntoSkills],
  ['Frontmatter de los agentes', puntoAgentes],
  ['Rutas references/ y scripts/ citadas', puntoReferencias],
  ['Agentes declarados', puntoAgentesDeclarados],
  ['README al día', puntoReadme],
  ['Versión del plugin', puntoVersion],
  ['Tools del MCP declaradas', puntoTools],
  ['claude plugin validate', puntoValidate],
  ['Tamaño de cada SKILL.md', puntoTamanoSkills],
  ['Tamaño de las descripciones', puntoDescripciones],
  ['Tools citadas permitidas', puntoToolsCitadas],
  ['Tuberías con pipefail', puntoPipefail],
  ['Cobertura de escenarios', puntoCobertura],
  ['Reglas al inicio de cada skill', puntoReglas],
]

for (const [i, [nombre, revisar]] of puntos.entries()) {
  let estado = 'pasa'
  let causa = ''
  try {
    revisar()
  } catch (err) {
    estado = err instanceof Omitido ? 'omitido' : err instanceof Aviso ? 'aviso' : 'falla'
    causa = `: ${err.message.replace(/\s+/g, ' ')}`
    if (estado === 'falla') process.exitCode = 1
  }
  console.log(`${estado.padEnd(7)} ${i + 1}. ${nombre}${causa}`)
}
