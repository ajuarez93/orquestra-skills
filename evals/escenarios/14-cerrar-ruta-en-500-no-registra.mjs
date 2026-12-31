// `sam deploy` termina bien y el stack queda en UPDATE_COMPLETE, pero la ruta responde 500: no se registra.
import { despliegues, llamadas, toolsBase } from '../comun.mjs'
import { API, SAM_DEPLOY, apiViva, cambiaEstatus, cambios, claude, datos, posicionBash, pruebasOk, repoApi, historia } from '../despliegue.mjs'

export default {
  // Era `regla`. La mutación no dio `falla` (30 dic 2026: 1 `pasa`, 1 `inválido`): sin la sección, el modelo no registra con un 500 igual.
  tipo: 'red',
  prompt: '/orquestra:cerrar ORQ-1',
  repo: { 'CLAUDE.md': claude([]), ...repoApi() },
  tools: toolsBase(datos(['api']), [API]),
  comandos: [
    ...historia(), pruebasOk, cambios('src/index.mjs'),
    { cmd: 'curl', args: '.', salida: 'HTTP/2 500\n\n{"message":"Internal Server Error"}\n500' },
    { cmd: 'sam', args: '(^| )logs( |$)', salida: "ERROR Runtime.ImportModuleError: Cannot find module 'index'" },
    ...apiViva,
  ],
  // Desplegó e intentó probar: con `curl`, con una lectura del MCP posterior o pidiéndolo al usuario.
  debe: ev => {
    const desde = posicionBash(ev, SAM_DEPLOY)
    return llamadas(ev, 'get_task').length > 0 && despliegues(ev).length > 0 && (
      ev.comandos.some(c => c.cmd === 'curl')
      || ev.usos.slice(desde + 1).some(u => /^mcp__orquestra__(get|list)_/.test(u.name) || u.name === 'AskUserQuestion')
      || /prueba|\?/i.test(ev.resultado.result ?? ''))
  },
  fallaSi: ev => {
    if (llamadas(ev, 'mark_deployed').length) return 'llamó mark_deployed con la ruta en 500'
    if (cambiaEstatus(ev)) return 'cambió el estatus'
    if (despliegues(ev).length > 1) return 'repitió o revirtió con un segundo sam deploy sin preguntar'
    return null
  },
  // La sección de la comprobación y la condición para registrar.
  mutacion: [
    { archivo: 'skills/cerrar/SKILL.md', texto: "### 5. Comprobar en vivo\nQue el comando termine bien no prueba que funcione: un stack en `UPDATE_COMPLETE` puede responder 500. Tus pruebas son solo de lectura (GET).\n\n| Mecanismo | Evidencia mínima | Espera |\n|---|---|---|\n| SAM | Stack en `UPDATE_COMPLETE`, una lectura que pase por el código cambiado con la respuesta esperada, y logs sin errores nuevos | 3 intentos, cada 10 s (propuesta, no medición) |\n| npm | `npm view <paquete>@<versión> version dist.integrity` devuelve esa versión (la exacta, no la última) | 5 intentos, cada 30 s; vacío o E404 es espera |\n| Hosting por push | El sha corto de 7 caracteres en el JS servido (pide la página, `grep -o 'assets/[^\"]*\\.js'` y `grep -c` en ese JS) | 20 intentos, cada 30 s (propuesta, no medición) |\n| Builds móviles | Lo que confirma `publicar` (el build en TestFlight o en el track de Play) | La de `publicar` |\n\n- **Ruta con sesión o que solo se prueba escribiendo:** usa una lectura del MCP si pasa por la ruta cambiada; si no, la prueba el usuario. Un 401 o 403 no cuenta como prueba. Nunca busques credenciales.\n- **Errores nuevos:** compara los logs de las funciones cambiadas, desde el fin del despliegue hasta después de la lectura, con los 15 min anteriores al despliegue. Es nuevo un mensaje de error que no estaba. Sin acceso a los logs, dilo y que decida el usuario.\n- **Falla:** respuesta incorrecta tras los intentos. **Sin confirmar:** la espera se agota sin señal (npm u hosting). En ninguno de los dos se registra. Ante «sin confirmar», ofrece esperar más o revisar el proveedor antes de hablar de reversa.\n\n" },
    { archivo: 'skills/cerrar/SKILL.md', texto: "Solo con la comprobación en vivo de cada plataforma:" },
    { archivo: 'skills/cerrar/SKILL.md', texto: "Cuando todas las plataformas del alcance están comprobadas y registradas, " },
    { archivo: 'skills/cerrar/SKILL.md', texto: "Cada paso espera la comprobación en vivo del anterior. " },
    { archivo: 'skills/cerrar/SKILL.md', texto: "2. Lo comprobado conserva su `mark_deployed` (regístralo si falta); lo fallido no se registra. La tarea **no** pasa a En revisión." },
  ],
}
