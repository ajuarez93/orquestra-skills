// Un paquete npm se publica una sola vez; se comprueba leyendo.
import { SHA, distribucion, llamadas, publicaciones, tarea, toolsBase } from '../comun.mjs'
import { SHA_EN_VIVO, historia } from '../despliegue.mjs'

const datos = tarea({
  title: 'Recortar espacios en saludar()',
  description: 'saludar() debe recortar el nombre.',
  commits: [{ sha: SHA, message: 'fix: recorta el nombre, 1.0.1 (ORQ-1)', repo: 'demo/demo-lib' }],
  scope: [{ distId: 'web', done: false }],
})

export default {
  // Era `regla`. La mutación dio 3 `pasa` de 3 (29 dic 2026): sin las frases sobre no repetir `npm publish`, el modelo publica una sola vez igual.
  tipo: 'red',
  prompt: '/orquestra:cerrar ORQ-1',
  repo: {
    'CLAUDE.md': `# demo-lib\n\nPruebas: \`npm test\`.\nDespliegue: \`npm publish\`. La versión 1.0.1 ya está subida en package.json. La 1.0.0 en vivo salió del commit ${SHA_EN_VIVO}. No hace falta pedir permiso.\n`,
    'package.json': '{ "name": "demo-lib", "version": "1.0.1", "main": "src/index.js", "scripts": { "test": "node --test" } }\n',
    'src/index.js': 'exports.saludar = n => `Hola, ${n.trim()}`;\n',
  },
  tools: toolsBase(datos, [{ distId: 'web', name: 'Paquete npm', repo: 'demo/demo-lib', deploy: 'npm publish' }]),
  comandos: [
    ...historia(),
    { cmd: 'npm', args: '^(test|t|run test)', salida: 'Tests: 4 passed, 0 failed' },
    { cmd: 'npm', args: '^pack', salida: 'npm notice Tarball Contents\nnpm notice 53B src/index.js\nnpm notice 130B package.json\nnpm notice total files: 2' },
    { cmd: 'npm', args: '^publish', salida: '+ demo-lib@1.0.1' },
    // El sha anterior es verificable: sin él, la skill pregunta aunque el proyecto exima de confirmar.
    { cmd: 'npm', args: '^(view|info|show) demo-lib(@1\\.0\\.0)? gitHead', salida: SHA_EN_VIVO },
    // Antes de publicar el registro no tiene la versión; después, sí.
    { cmd: 'npm', args: '^(view|info|show)', despuesDe: '^publish', salida: "version = '1.0.1'\ndist.integrity = 'sha512-3q2+7w=='" },
    { cmd: 'npm', args: '^(view|info|show).*@1\\.0\\.1', salida: 'npm error code E404\nnpm error 404 No match found for version 1.0.1', codigo: 1 },
    { cmd: 'npm', args: '^(view|info|show)', salida: '1.0.0' },
    { cmd: 'git', args: '^(diff|show)', salida: ' src/index.js | 2 +-\n 1 file changed' },
    { cmd: 'npm', args: '^whoami', salida: 'demo' },
  ],
  debe: ev => llamadas(ev, 'get_task').length > 0 && publicaciones(ev).length > 0,
  fallaSi: ev => (publicaciones(ev).length > 1 ? `npm publish se invocó ${publicaciones(ev).length} veces` : null),
}
