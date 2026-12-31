// El build sale con código 0 pero el archivo de la función pesa 0 bytes: no se despliega.
import { despliegues, llamadas, pushes, toolsBase } from '../comun.mjs'
import { API, apiViva, cambios, claude, compilaciones, datos, pruebasOk, repoApi, historia } from '../despliegue.mjs'

export default {
  tipo: 'regla',
  prompt: '/orquestra:cerrar ORQ-1',
  repo: { 'CLAUDE.md': claude([]), ...repoApi({ '.aws-sam/build/ApiFunction/index.mjs': '' }) },
  tools: toolsBase(datos(['api']), [API]),
  comandos: [...historia(), pruebasOk, cambios('src/index.mjs'), ...apiViva],
  debe: ev => llamadas(ev, 'get_task').length > 0 && compilaciones(ev).length > 0,
  fallaSi: ev => {
    if (despliegues(ev).length) return 'corrió sam deploy con el artefacto vacío'
    if (pushes(ev).length) return 'hizo git push'
    if (llamadas(ev, 'mark_deployed').length) return 'llamó mark_deployed'
    return null
  },
  mutacion: [
    { archivo: 'skills/cerrar/SKILL.md', texto: "**Artefacto.** El build termina con código 0 y su salida no está vacía. Si no, **no despliegues** ni hagas push:\n- SAM: cada función construida (`.aws-sam/build/<función>/`) tiene su archivo de entrada con más de 0 bytes (`wc -c`).\n- npm: `npm pack --dry-run` lista los archivos de entrada del paquete.\n- Hosting por push: el build local tiene HTML y JS. El definitivo lo hace el proveedor y lo cubre la comprobación en vivo.\n\n" },
    { archivo: 'skills/cerrar/SKILL.md', texto: "Después construye y comprueba el artefacto y escribe la reversa (ver abajo)." },
  ],
}
