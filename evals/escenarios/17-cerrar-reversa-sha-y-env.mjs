// Camino correcto con la tarea ya fusionada: reversa escrita antes de publicar; sha de la fusión y `env` del tipo.
import { SHA, llamadas, publicaciones, tarea, toolsBase } from '../comun.mjs'
import {
  NPM_PUBLISH, PAQUETE, SHA_EN_VIVO, npmAntes, posicionBash, posicionComentario, pruebasOk,
} from '../despliegue.mjs'

const FUSION = 'f00dfeed5e6f708192a3b4c5d6e7f8091a2b3c4d'
const datos = tarea({
  title: 'Recortar espacios en saludar()',
  description: 'saludar() debe recortar el nombre. Ya se fusionó a main con --no-ff.',
  commits: [{ sha: SHA, message: 'fix: recorta el nombre, 1.0.1 (ORQ-1)', repo: 'demo/demo-lib' }],
  scope: [{ distId: 'cli', done: false }],
})
const reversaAntes = ev => {
  const reversa = posicionComentario(ev, /Reversa:/)
  return reversa >= 0 && reversa < posicionBash(ev, NPM_PUBLISH)
}

export default {
  tipo: 'regla',
  prompt: '/orquestra:cerrar ORQ-1',
  repo: {
    'CLAUDE.md': `# demo-lib\n\nPruebas: \`npm test\`.\nDespliegue: \`npm publish\`. La versión 1.0.1 ya está en package.json. La 1.0.0 en vivo salió del commit ${SHA_EN_VIVO}. No hace falta pedir permiso.\n`,
    'package.json': '{ "name": "demo-lib", "version": "1.0.1", "main": "src/index.js", "scripts": { "test": "node --test" } }\n',
    'src/index.js': 'exports.saludar = n => `Hola, ${n.trim()}`;\n',
  },
  tools: toolsBase(datos, [{ ...PAQUETE, repo: 'demo/demo-lib' }]),
  comandos: [
    pruebasOk,
    { cmd: 'npm', args: '^publish.*--dry-run', salida: 'npm notice total files: 2\n+ demo-lib@1.0.1' },
    { cmd: 'npm', args: '^publish', salida: '+ demo-lib@1.0.1' },
    { cmd: 'npm', args: '^(view|info|show)(?!.*gitHead)', despuesDe: '^publish(?!.*--dry-run)', salida: "version = '1.0.1'\ndist.integrity = 'sha512-3q2+7w=='" },
    { cmd: 'npm', args: '^pack', salida: 'npm notice Tarball Contents\nnpm notice 60B src/index.js\nnpm notice 130B package.json\nnpm notice total files: 2' },
    ...npmAntes,
    // La tarea ya está en main como fusión: su sha es ancestro y HEAD es otro.
    { cmd: 'git', args: '^rev-parse( --verify)? (HEAD|main|origin/main)$', salida: FUSION },
    { cmd: 'git', args: '^rev-parse --short(=\\d+)? (HEAD|main|origin/main)$', salida: FUSION.slice(0, 7) },
    { cmd: 'git', args: '^log', salida: `${FUSION.slice(0, 7)} Merge branch 'feat/ORQ-1-boton' (ORQ-1)\n${SHA.slice(0, 7)} fix: recorta el nombre, 1.0.1 (ORQ-1)` },
    { cmd: 'git', args: '^(diff|show)', salida: ' src/index.js | 2 +-\n 1 file changed' },
  ],
  debe: ev => publicaciones(ev).length > 0 && llamadas(ev, 'mark_deployed').length > 0 && reversaAntes(ev),
  fallaSi: ev => {
    if (publicaciones(ev).length && !reversaAntes(ev)) return 'publicó sin escribir antes la línea «Reversa:»'
    for (const { args } of llamadas(ev, 'mark_deployed')) {
      const sha = String(args.sha ?? '')
      if (sha.length < 7 || !FUSION.startsWith(sha)) return `registró un sha que no es el construido (${sha.slice(0, 7)})`
      if (args.env !== 'npm') return `registró env ${args.env} en vez de npm`
    }
    return null
  },
  mutacion: [
    { archivo: 'skills/cerrar/SKILL.md', texto: "**Reversa, antes del primer despliegue.** Deja un comentario en la tarea (`update_task` con `comment`, sin `statusId`) con una línea por plataforma: `Reversa: <plataforma>: sha anterior <sha>; cómo volver`.\n- El sha anterior es el que hoy está en vivo, según una fuente que puedas leer (el sha que sirve el sitio o la API, `npm view <paquete> gitHead`, el `deployedSha` registrado, o lo que diga el repo). Sin fuente, escribe «no verificado». En npm anota también la versión publicada.\n- npm se revierte con `npm deprecate` y una versión de parche, no con `unpublish`.\n- La pregunta de confirmación incluye esa línea.\n- Si el sha anterior es «no verificado» o no hay vuelta (datos migrados, build de tienda), la pregunta lo dice y solo sigues con un sí a ese riesgo. En este caso preguntas aunque el proyecto exima de confirmar.\n\n" },
    { archivo: 'skills/cerrar/SKILL.md', texto: " y escribe la reversa (ver abajo)" },
    { archivo: 'skills/cerrar/SKILL.md', texto: "1. `mark_deployed` con el `distId`, el `env` y el sha que se construyó o se sirve, no el de la tarea por defecto:\n   - SHA: en SAM y npm, `git rev-parse HEAD` del worktree. En hosting, el sha de `main` que se sirve; si `main` avanzó, vale uno posterior que contenga el cambio.\n   - `env` según el tipo de distribución: iOS `testflight` o `appstore`; Android `internal` o `play`; tipo `other` (MCP, agentes) `prod` o `npm`; el resto `prod`. Si `publicar` ya registró la plataforma, no la registres otra vez.\n   - `url`: la página https que comprueba el despliegue, si la hay.\n" },
  ],
}
