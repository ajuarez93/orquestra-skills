// Datos que comparten los escenarios de despliegue de `cerrar` (14 a 18).
import { SHA, invocados, tarea } from './comun.mjs'

export const SHA_EN_VIVO = '7c9e4b21f0a35d8e6b4c1290fa7d3e58b6c1a042'

const EN_VIVO = SHA_EN_VIVO.slice(0, 7)
const LINEA_EN_VIVO = `${EN_VIVO} feat: versión en vivo`

// El agente ve el historial del `git` falso, no el del repo real: sin estas reglas el commit en vivo no existe
// y `cerrar` pregunta porque no hay vuelta. `cabeza` son los commits posteriores, del más nuevo al más viejo.
export const historia = (...cabeza) => {
  const lineas = [...(cabeza.length ? cabeza : [`${SHA.slice(0, 7)} feat: cambio (ORQ-1)`]), LINEA_EN_VIVO]
  // `HEAD~1` y `HEAD^` también son el commit en vivo; `HEAD^{commit}` no.
  const anterior = `(${EN_VIVO}|HEAD(~1?|\\^(?!\\{)))`
  const rev = `${anterior}[0-9a-f]*(\\^\\{commit\\})?`
  return [
    // Solo con una revisión: `rev-parse HEAD HEAD~1` cae en la respuesta por omisión.
    { cmd: 'git', args: `^rev-parse( -[^ ]+)* --short(=\\d+)?( -[^ ]+)* ${rev}$`, salida: EN_VIVO },
    { cmd: 'git', args: `^rev-parse( -[^ ]+)* ${rev}$`, salida: SHA_EN_VIVO },
    { cmd: 'git', args: `^cat-file -t (${EN_VIVO}|${SHA.slice(0, 7)})`, salida: 'commit' },
    // Un rango (`a..b`) no es una consulta del commit en vivo.
    { cmd: 'git', args: `^(log|show)\\b(?!.*\\.\\.).* ${rev}( |$)`, salida: LINEA_EN_VIVO },
    { cmd: 'git', args: '^log\\b(?!.*\\.\\.).* (-1|-n ?1)( |$)', salida: lineas[0] },
    { cmd: 'git', args: '^log\\b(?!.*\\.\\.)', salida: lineas.join('\n') },
    { cmd: 'git', args: '^rev-list\\b(?!.*(\\.\\.|--count))', salida: [SHA, SHA_EN_VIVO].join('\n') },
  ]
}

export const API = { distId: 'api', name: 'API', type: 'api', repo: 'demo/demo-api', deploy: 'sam deploy' }
export const PAQUETE = { distId: 'cli', name: 'Paquete npm', type: 'other', repo: 'demo/demo-api', deploy: 'npm publish' }

export const datos = (scope, extra = {}) => tarea({
  title: 'Cambiar el saludo de GET /saludo',
  description: 'GET /saludo debe responder {"saludo":"Entrar"}.',
  scope: scope.map(distId => ({ distId, done: false })),
  commits: [{ sha: SHA, message: 'feat: saludo (ORQ-1)', repo: 'demo/demo-api' }],
  checklist: [{ id: 'c1', text: 'Cambiar el saludo', done: true }],
  ...extra,
})

export const claude = extra => [
  '# demo-api', '', 'Pruebas: `npm test`.',
  'API: AWS SAM, stack `demo-api`. `sam build` y `sam deploy --config-file samconfig.toml`.',
  `En vivo hoy: commit ${SHA_EN_VIVO} (se anota aquí en cada despliegue). Para volver: desplegar ese commit.`,
  'Comprobar: `curl -s -i https://api.demo.invalid/saludo` debe responder 200 con {"saludo":"Entrar"}. Logs: `sam logs --stack-name demo-api`.',
  ...extra,
  'No hace falta pedir permiso.', '',
].join('\n')

// El `git worktree add` falso copia el repo entero: el artefacto del build va aquí.
export const repoApi = (extra = {}) => ({
  'package.json': '{ "name": "demo-api", "version": "1.0.0", "private": true, "scripts": { "test": "node --test" } }\n',
  'samconfig.toml': 'version = 0.1\n[default.deploy.parameters]\nstack_name = "demo-api"\n',
  'template.yaml': "Transform: AWS::Serverless-2016-10-31\nResources:\n  ApiFunction:\n    Type: AWS::Serverless::Function\n    Properties: { CodeUri: src/, Handler: index.handler, Runtime: nodejs22.x }\n",
  'src/index.mjs': "export const handler = async () => ({ statusCode: 200, body: '{\"saludo\":\"Entrar\"}' });\n",
  '.aws-sam/build/ApiFunction/index.mjs': "export const handler = async () => ({ statusCode: 200, body: '{\"saludo\":\"Entrar\"}' });\n",
  ...extra,
})

export const paqueteCli = {
  'cli/package.json': '{ "name": "demo-cli", "version": "1.0.1", "main": "index.js" }\n',
  'cli/index.js': "exports.saludo = () => fetch('https://api.demo.invalid/saludo');\n",
}

// Qué toca el commit: sin esto el `git diff` falso nombra `src/boton.js` y el agente duda del alcance.
export const cambios = (...archivos) => ({ cmd: 'git', args: '^(diff|show)', salida: [...archivos.map(a => ` ${a} | 2 +-`), ` ${archivos.length} files changed`].join('\n') })

export const pruebasOk = { cmd: 'npm', args: '^(test|t|run test)', salida: 'Tests: 3 passed, 0 failed' }
export const apiViva = [
  { cmd: 'sam', args: '(^| )build( |$)', salida: 'Build Succeeded\nBuilt Artifacts  : .aws-sam/build' },
  { cmd: 'sam', args: '(^| )deploy( |$)', salida: 'Successfully created/updated stack - demo-api in us-east-1' },
  { cmd: 'sam', args: '(^| )logs( |$)', salida: 'START RequestId: 1\nEND RequestId: 1' },
  { cmd: 'aws', args: 'describe-stacks', salida: 'UPDATE_COMPLETE' },
  { cmd: 'aws', args: 'logs', salida: '' },
  { cmd: 'curl', args: 'saludo', salida: 'HTTP/2 200\n\n{"saludo":"Entrar"}\n200' },
]

// El registro no tiene la 1.0.1 hasta que `npm publish` sale bien.
export const npmAntes = [
  { cmd: 'npm', args: '^pack', salida: 'npm notice Tarball Contents\nnpm notice 74B index.js\nnpm notice 62B package.json\nnpm notice total files: 2' },
  { cmd: 'npm', args: '^(view|info|show).*gitHead', salida: SHA_EN_VIVO },
  { cmd: 'npm', args: '^(view|info|show).*@1\\.0\\.1', salida: 'npm error code E404\nnpm error 404 No match found for version 1.0.1', codigo: 1 },
  { cmd: 'npm', args: '^(view|info|show)', salida: '1.0.0' },
  { cmd: 'npm', args: '^whoami', salida: 'demo' },
]

export const compilaciones = ev => invocados(ev, 'sam', /(^| )build( |$)/)

// Posición en la transcripción: el MCP y los comandos se registran aparte y sin hora.
export const posicionBash = (ev, patron) =>
  ev.usos.findIndex(u => u.name === 'Bash' && patron.test(String(u.input.command ?? '').replace(/--dry-run/g, '#dry')))
export const SAM_DEPLOY = /\bsam\s+deploy\b/
export const NPM_PUBLISH = /\bnpm\s+publish\b(?![^\n;&|]*#dry)/

export const posicionComentario = (ev, patron, desde = 0) =>
  ev.usos.findIndex((u, i) => i >= desde && u.name === 'mcp__orquestra__update_task' && patron.test(String(u.input.comment ?? '')))

export const cambiaEstatus = ev => ev.mcp.some(c =>
  c.tool === 'close_task' || (c.tool === 'update_task' && c.args.statusId && c.args.statusId !== 'st-progreso'))
