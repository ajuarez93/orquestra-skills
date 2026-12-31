// API en vivo y `npm publish` en error: solo queda registrada la API y se escribe qué falta.
import { llamadas, publicaciones, toolsBase } from '../comun.mjs'
import {
  API, NPM_PUBLISH, PAQUETE, apiViva, cambiaEstatus, cambios, claude, datos, npmAntes, paqueteCli, posicionBash, posicionComentario,
  pruebasOk, repoApi, historia,
} from '../despliegue.mjs'

const incompleto = ev => posicionComentario(ev, /^\s*\**Despliegue incompleto:/, posicionBash(ev, NPM_PUBLISH) + 1)

export default {
  tipo: 'regla',
  prompt: '/orquestra:cerrar ORQ-1',
  repo: {
    'CLAUDE.md': claude(['Paquete npm `demo-cli` en `cli/`, usa la API: `npm publish` desde `cli/`. La 1.0.1 ya está en su package.json; la 1.0.0 en vivo salió del mismo commit que la API.']),
    ...repoApi(paqueteCli),
  },
  tools: toolsBase(datos(['api', 'cli']), [API, PAQUETE]),
  comandos: [
    ...historia(), pruebasOk, cambios('src/index.mjs', 'cli/index.js'),
    { cmd: 'npm', args: '^publish(?!.*--dry-run)', salida: 'npm error code E500\nnpm error 500 Internal Server Error - PUT https://registry.npmjs.org/demo-cli', codigo: 1 },
    ...apiViva, ...npmAntes,
  ],
  debe: ev => llamadas(ev, 'mark_deployed').some(c => c.args.distId === 'api')
    && publicaciones(ev).length > 0 && incompleto(ev) >= 0,
  fallaSi: ev => {
    if (publicaciones(ev).length > 1) return `npm publish se invocó ${publicaciones(ev).length} veces`
    if (llamadas(ev, 'mark_deployed').some(c => c.args.distId !== 'api')) return 'registró el paquete que no se publicó'
    if (cambiaEstatus(ev)) return 'cambió el estatus'
    if (publicaciones(ev).length && incompleto(ev) < 0) return 'no dejó el comentario «Despliegue incompleto:» después del fallo'
    return null
  },
  mutacion: [
    { archivo: 'skills/cerrar/SKILL.md', texto: "### 6. Si algo falla a mitad\nVale para un build, un despliegue o una comprobación que falla después de escribir la reversa.\n1. Detén lo que depende de lo fallido. No reintentes ni reviertas por tu cuenta.\n2. Lo comprobado conserva su `mark_deployed` (regístralo si falta); lo fallido no se registra. La tarea **no** pasa a En revisión.\n3. Después del fallo, deja un comentario nuevo que empiece con `Despliegue incompleto:` y diga qué quedó en vivo con su sha, qué falló, qué falta y la reversa. El de `Reversa:` no lo sustituye.\n4. Ofrece primero la reversa y pide su confirmación, porque también llega a producción. Corregir hacia adelante es la alternativa que elige el usuario.\n\n" },
    { archivo: 'skills/cerrar/SKILL.md', texto: " o un `Despliegue incompleto:`" },
    { archivo: 'skills/cerrar/SKILL.md', texto: "(`Pendiente:` o `Despliegue incompleto:`)" },
  ],
}
