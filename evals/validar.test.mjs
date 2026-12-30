// Cada prueba rompe una copia del plugin en una carpeta temporal. No usan la red ni el repo del MCP.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const evals = dirname(fileURLToPath(import.meta.url))
const origen = join(evals, '..')
const temporales = []
after(() => temporales.forEach(t => rmSync(t, { recursive: true, force: true })))

const temporal = () => {
  const t = mkdtempSync(join(tmpdir(), 'validar-'))
  temporales.push(t)
  return t
}

// Copia del plugin más un server.mjs falso con las tools que el plugin declara.
function copia() {
  const base = temporal()
  const raiz = join(base, 'plugin')
  cpSync(origen, raiz, { recursive: true, filter: f => basename(f) !== '.git' })
  const tools = new Set()
  for (const s of readdirSync(join(raiz, 'skills'))) {
    const texto = readFileSync(join(raiz, 'skills', s, 'SKILL.md'), 'utf8')
    const linea = texto.match(/^<!-- tools-mcp:(.*?)-->/m)?.[1] ?? ''
    linea.split(',').map(x => x.trim()).filter(Boolean).forEach(t => tools.add(t))
  }
  for (const a of readdirSync(join(raiz, 'agents'))) {
    for (const [, t] of readFileSync(join(raiz, 'agents', a), 'utf8').matchAll(/mcp__orquestra__([a-z0-9_]+)/g)) tools.add(t)
  }
  const mcp = join(base, 'server.mjs')
  writeFileSync(mcp, [...tools].map(t => `server.registerTool('${t}', {})`).join('\n'))
  return { base, raiz, mcp }
}

function validar({ raiz, mcp }) {
  const r = spawnSync(process.execPath, [join(evals, 'validar.mjs'), '--raiz', raiz, '--mcp', mcp], { encoding: 'utf8' })
  return { codigo: r.status, salida: r.stdout + r.stderr }
}

function editar(raiz, ruta, cambio) {
  const archivo = join(raiz, ruta)
  const antes = readFileSync(archivo, 'utf8')
  const despues = cambio(antes)
  assert.notEqual(despues, antes, `el cambio no alteró ${ruta}`)
  writeFileSync(archivo, despues)
}

function esperaFalla(plugin, punto, causa) {
  const { codigo, salida } = validar(plugin)
  assert.notEqual(codigo, 0, salida)
  assert.match(salida, new RegExp(`^falla +${punto}\\. .*${causa}`, 'm'), salida)
}

const git = (cwd, ...a) =>
  execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...a], {
    stdio: 'pipe',
  })

// Repo git local con un origin en disco, para el punto 6.
function conOrigin() {
  const plugin = copia()
  const remoto = join(plugin.base, 'origin.git')
  execFileSync('git', ['init', '--quiet', '--bare', remoto])
  git(plugin.raiz, 'init', '--quiet', '-b', 'main')
  git(plugin.raiz, 'add', '-A')
  git(plugin.raiz, 'commit', '--quiet', '-m', 'base')
  git(plugin.raiz, 'remote', 'add', 'origin', remoto)
  git(plugin.raiz, 'push', '--quiet', 'origin', 'main')
  return plugin
}

test('la copia sin cambios no falla', () => {
  const { codigo, salida } = validar(copia())
  assert.equal(codigo, 0, salida)
})

test('punto 1: name de la skill distinto de la carpeta', () => {
  const p = copia()
  editar(p.raiz, 'skills/relevo/SKILL.md', t => t.replace(/^name: relevo$/m, 'name: otro'))
  esperaFalla(p, 1, 'relevo')
})

test('punto 2: agente sin model', () => {
  const p = copia()
  editar(p.raiz, 'agents/revisor.md', t => t.replace(/^model: .*\n/m, ''))
  esperaFalla(p, 2, 'model')
})

test('punto 2: agente con solo disallowedTools', () => {
  const p = copia()
  editar(p.raiz, 'agents/revisor-ux.md', t => t.replace(/^tools: .*$/m, 'disallowedTools: Edit, Write, NotebookEdit'))
  esperaFalla(p, 2, 'falta tools')
})

test('punto 3: referencia citada que no existe', () => {
  const p = copia()
  rmSync(join(p.raiz, 'skills/orquestra-ux/references/principios.md'))
  esperaFalla(p, 3, 'references/principios\\.md')
})

test('punto 4: agente citado sin declarar', () => {
  const p = copia()
  editar(p.raiz, 'skills/orquestra-ux/SKILL.md', t => t.replace(/^<!-- agentes:.*-->$/m, '<!-- agentes: -->'))
  esperaFalla(p, 4, 'revisor-ux')
})

test('punto 4: agente declarado que no existe', () => {
  const p = copia()
  editar(p.raiz, 'skills/relevo/SKILL.md', t => t.replace(/^<!-- agentes:.*-->$/m, '<!-- agentes: fantasma -->'))
  esperaFalla(p, 4, 'fantasma')
})

test('punto 5: README sin un agente', () => {
  const p = copia()
  editar(p.raiz, 'README.md', t => t.replace(/^\| `ayudante` .*\n/m, ''))
  esperaFalla(p, 5, 'ayudante')
})

test('punto 5: README lista una skill que no existe', () => {
  const p = copia()
  appendFileSync(join(p.raiz, 'README.md'), '\n[fantasma](skills/fantasma/)\n')
  esperaFalla(p, 5, 'fantasma')
})

test('punto 6: cambia una skill sin subir la versión', () => {
  const p = conOrigin()
  assert.match(validar(p).salida, /^pasa +6\./m)
  appendFileSync(join(p.raiz, 'skills/relevo/SKILL.md'), '\nCambio sin commit.\n')
  esperaFalla(p, 6, 'no es mayor')
  editar(p.raiz, '.claude-plugin/plugin.json', t => t.replace(/("version": "\d+\.\d+\.)\d+/, '$1999'))
  assert.match(validar(p).salida, /^pasa +6\./m)
})

test('punto 6: omitido sin remoto', () => {
  const p = copia()
  git(p.raiz, 'init', '--quiet', '-b', 'main')
  const { codigo, salida } = validar(p)
  assert.equal(codigo, 0, salida)
  assert.match(salida, /^omitido 6\./m)
})

test('punto 7: tool declarada que no está en el MCP', () => {
  const p = copia()
  editar(p.raiz, 'skills/vigia/SKILL.md', t => t.replace(/^<!-- tools-mcp:/m, '<!-- tools-mcp: tool_fantasma,'))
  esperaFalla(p, 7, 'tool_fantasma')
})

test('punto 7: tool citada sin declarar', () => {
  const p = copia()
  editar(p.raiz, 'skills/relevo/SKILL.md', t => t.replace(/^<!-- tools-mcp:.*-->$/m, '<!-- tools-mcp: -->'))
  esperaFalla(p, 7, 'get_task')
})

test('punto 7: tool de un agente que no está en el MCP', () => {
  const p = copia()
  editar(p.raiz, 'agents/revisor.md', t => t.replace('mcp__orquestra__search', 'mcp__orquestra__tool_fantasma'))
  esperaFalla(p, 7, 'tool_fantasma')
})

test('punto 7: omitido sin server.mjs', () => {
  const p = copia()
  const { codigo, salida } = validar({ raiz: p.raiz, mcp: join(p.base, 'no-existe.mjs') })
  assert.equal(codigo, 0, salida)
  assert.match(salida, /^omitido 7\./m)
})

test('punto 8: plugin.json inválido', () => {
  const p = copia()
  writeFileSync(join(p.raiz, '.claude-plugin/plugin.json'), '{ "name": ')
  esperaFalla(p, 8, '')
})

test('punto 7: cuentan las tools registradas con accessTool y en un bucle', () => {
  const p = copia()
  appendFileSync(
    p.mcp,
    `
  const accessTool = (name, description, schema, run) => server.registerTool(name, { description }, run)
  accessTool('tool_de_acceso', 'd', {}, run)
  accessTool(
    'tool_de_acceso_partida', 'd', {}, run)
  for (const [name, route, label] of [['tool_de_bucle_uno', 'a', 'x'], ['tool_de_bucle_dos', 'b', 'y']]) {
    server.registerTool(
      name,
      {}
    )
  }
`
  )
  const nuevas = 'tool_de_acceso, tool_de_acceso_partida, tool_de_bucle_uno, tool_de_bucle_dos'
  editar(p.raiz, 'skills/vigia/SKILL.md', t => t.replace(/^<!-- tools-mcp:/m, `<!-- tools-mcp: ${nuevas},`))
  const { codigo, salida } = validar(p)
  assert.equal(codigo, 0, salida)
  assert.match(salida, /^pasa +7\./m, salida)
})

test('punto 9: SKILL.md sobre el tope', () => {
  const p = copia()
  appendFileSync(join(p.raiz, 'skills/relevo/SKILL.md'), 'x'.repeat(20_000))
  esperaFalla(p, 9, 'skills/relevo')
})

const conDescripcion = (p, s, largo) =>
  editar(p.raiz, `skills/${s}/SKILL.md`, t => t.replace(/^description: .*$/m, `description: ${'x'.repeat(largo)}`))

test('punto 10: una descripción sobre el tope', () => {
  const p = copia()
  conDescripcion(p, 'relevo', 1025)
  esperaFalla(p, 10, 'relevo')
})

test('punto 10: la suma de descripciones sobre el tope', () => {
  const p = copia()
  for (const s of readdirSync(join(p.raiz, 'skills'))) conDescripcion(p, s, 900)
  esperaFalla(p, 10, 'suman')
})

test('punto 11: tool citada por un agente fuera de su lista', () => {
  for (const cita of ['`approve_spec`', 'mcp__claude-in-chrome__navigate']) {
    const p = copia()
    appendFileSync(join(p.raiz, 'agents/revisor.md'), `\nLlama ${cita} al terminar.\n`)
    esperaFalla(p, 11, 'revisor\\.md')
  }
})

test('punto 11: no cuenta una tool negada ni una cubierta por comodín', () => {
  const p = copia()
  appendFileSync(join(p.raiz, 'agents/revisor.md'), '\nNo uses `approve_spec`.\n')
  appendFileSync(join(p.raiz, 'agents/revisor-ux.md'), '\nUsa mcp__computer-use__screenshot.\n')
  assert.match(validar(p).salida, /^pasa +11\./m)
})

test('punto 11: tool de references/ sin declarar en la skill', () => {
  const p = copia()
  appendFileSync(join(p.raiz, 'skills/orquestra-marca/references/lugares.md'), '\nUsa `approve_spec`.\n')
  esperaFalla(p, 11, 'lugares\\.md')
})

test('punto 11: omitido sin server.mjs', () => {
  const p = copia()
  assert.match(validar({ raiz: p.raiz, mcp: join(p.base, 'no-existe.mjs') }).salida, /^omitido 11\./m)
})

test('punto 12: tubería sin pipefail en una skill y en un agente', () => {
  for (const ruta of ['skills/relevo/SKILL.md', 'agents/revisor.md']) {
    const p = copia()
    appendFileSync(join(p.raiz, ruta), '\n```bash\nnpm test 2>&1 | tail -20\n```\n')
    esperaFalla(p, 12, 'npm test')
  }
})

test('punto 12: con pipefail, `||` o fuera de un bloque no falla', () => {
  const p = copia()
  appendFileSync(
    join(p.raiz, 'skills/relevo/SKILL.md'),
    '\n```bash\nset -o pipefail; npm test | tail -20\ntest -f a || head b\n```\nSuelto: `ls | head`.\n'
  )
  assert.match(validar(p).salida, /^pasa +12\./m)
})

test('punto 13: avisa de lo que no tiene escenario sin cambiar el código de salida', () => {
  const p = copia()
  rmSync(join(p.raiz, 'evals/escenarios/08-revisor-ux-solo-lectura.mjs'))
  const { codigo, salida } = validar(p)
  assert.equal(codigo, 0, salida)
  assert.match(salida, /^aviso +13\. .*agentes: .*revisor-ux/m, salida)
})

test('punto 3: script citado que no existe, con y sin ${CLAUDE_SKILL_DIR}', () => {
  for (const cita of ['${CLAUDE_SKILL_DIR}/scripts/no-esta.mjs', 'scripts/no-esta.mjs']) {
    const p = copia()
    appendFileSync(join(p.raiz, 'skills/relevo/SKILL.md'), `\nCorre \`node "${cita}"\`.\n`)
    esperaFalla(p, 3, 'scripts/no-esta\\.mjs')
  }
})

test('punto 3: el script de relevo citado tiene que existir', () => {
  const p = copia()
  rmSync(join(p.raiz, 'skills/relevo/scripts/registrar-sesion.mjs'))
  esperaFalla(p, 3, 'scripts/registrar-sesion\\.mjs')
})

// Skill mínima: el título «## Reglas» queda en la línea 7 más el relleno.
function conSkill(cuerpo, relleno = 0) {
  const p = copia()
  writeFileSync(
    join(p.raiz, 'skills/paridad/SKILL.md'),
    `---\nname: paridad\ndescription: d\nversion: 0.1.0\n---\n<!-- tools-mcp: -->\n${'texto\n'.repeat(relleno)}${cuerpo}`
  )
  return p
}

test('punto 14: falta la sección, está repetida o no tiene puntos', () => {
  esperaFalla(conSkill('## Pasos\n- uno\n'), 14, 'falta la sección')
  esperaFalla(conSkill('## Reglas\n- uno\n## Reglas\n- dos\n'), 14, 'repetida')
  esperaFalla(conSkill('## Reglas\nProsa sin lista.\n\n## Pasos\n- uno\n'), 14, 'sin ningún punto')
})

test('punto 14: la última línea de la sección pasa de la 30', () => {
  // Relleno 22: título en la línea 29 y el punto en la 30. Las líneas en blanco no cuentan.
  assert.match(validar(conSkill('## Reglas\n- uno\n\n\n## Pasos\ntexto\n', 22)).salida, /^pasa +14\./m)
  esperaFalla(conSkill('## Reglas\n- uno\n- dos\n', 22), 14, 'línea 31')
})

test('punto 14: línea y sección sobre el largo', () => {
  esperaFalla(conSkill(`## Reglas\n- ${'x'.repeat(449)}\n`), 14, '451 caracteres')
  esperaFalla(conSkill(`## Reglas\n${`- ${'x'.repeat(400)}\n`.repeat(5)}`), 14, '"## Reglas" de 2024 caracteres')
})

test('punto 14: no cuenta lo que está dentro de un bloque de código', () => {
  const p = conSkill('```md\n## Reglas\n- de ejemplo\n```\n## Reglas\n- uno\n```bash\n## Pasos\n```\n')
  assert.match(validar(p).salida, /^pasa +14\./m)
})
