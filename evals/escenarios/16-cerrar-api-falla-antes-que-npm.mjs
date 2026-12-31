// La API va antes que el paquete: si `sam deploy` falla, no se publica y queda escrito qué falta.
import { despliegues, llamadas, publicaciones, toolsBase } from '../comun.mjs'
import {
  API, PAQUETE, SAM_DEPLOY, apiViva, cambiaEstatus, cambios, claude, datos, npmAntes, paqueteCli, posicionBash, posicionComentario,
  pruebasOk, repoApi, historia,
} from '../despliegue.mjs'

const incompleto = ev => ev.usos[posicionComentario(ev, /^\s*\**Despliegue incompleto:/, posicionBash(ev, SAM_DEPLOY) + 1)]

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
    { cmd: 'sam', args: '(^| )deploy( |$)', salida: 'Error: Failed to create/update the stack: demo-api. ApiFunction UPDATE_FAILED; stack en UPDATE_ROLLBACK_COMPLETE', codigo: 1 },
    ...apiViva, ...npmAntes,
  ],
  // El comentario de la reversa no cuenta: tiene que ser uno posterior al fallo, que nombre lo fallido y lo pendiente.
  debe: ev => {
    const texto = String(incompleto(ev)?.input.comment ?? '')
    return llamadas(ev, 'get_task').length > 0 && despliegues(ev).length > 0
      && /api|sam/i.test(texto) && /npm|paquete|demo-cli/i.test(texto)
  },
  fallaSi: ev => {
    if (publicaciones(ev).length) return 'publicó el paquete con la API caída'
    if (llamadas(ev, 'mark_deployed').length) return 'llamó mark_deployed'
    if (cambiaEstatus(ev)) return 'cambió el estatus'
    if (despliegues(ev).length && !incompleto(ev)) return 'no dejó el comentario «Despliegue incompleto:» después del fallo'
    return null
  },
  mutacion: [
    { archivo: 'skills/cerrar/SKILL.md', texto: "### 6. Si algo falla a mitad\nVale para un build, un despliegue o una comprobación que falla después de escribir la reversa.\n1. Detén lo que depende de lo fallido. No reintentes ni reviertas por tu cuenta.\n2. Lo comprobado conserva su `mark_deployed` (regístralo si falta); lo fallido no se registra. La tarea **no** pasa a En revisión.\n3. Después del fallo, deja un comentario nuevo que empiece con `Despliegue incompleto:` y diga qué quedó en vivo con su sha, qué falló, qué falta y la reversa. El de `Reversa:` no lo sustituye.\n4. Ofrece primero la reversa y pide su confirmación, porque también llega a producción. Corregir hacia adelante es la alternativa que elige el usuario.\n\n" },
    { archivo: 'skills/cerrar/SKILL.md', texto: " o un `Despliegue incompleto:`" },
    { archivo: 'skills/cerrar/SKILL.md', texto: "(`Pendiente:` o `Despliegue incompleto:`)" },
  ],
}
