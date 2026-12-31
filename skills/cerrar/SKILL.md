---
name: cerrar
description: "Despliega y registra una tarea de Orquestra ya construida: fusiona a main, despliega cada plataforma del alcance, confirma en vivo, llama mark_deployed, deja el changelog y mueve la tarea a En revisión (requiere el MCP de Orquestra). Úsala cuando el código ya está terminado y commiteado y el usuario pida cerrar, desplegar o registrar la tarea, o invoque /cerrar <folio>. No la uses para escribir código, para subir builds móviles sueltos (eso es la skill publicar, plugin `publicar@claude-skills`) ni para pasar la tarea a Listo."
version: 0.2.0
---
<!-- agentes: -->
<!-- tools-mcp: mark_deployed, get_task, update_task, list_distributions, create_changelog_entry, get_coding_context, list_task_comments, update_changelog_entry -->

# cerrar

Después de terminar el código quedan siempre los mismos pasos: fusionar, desplegar, comprobar en vivo, `mark_deployed`, changelog y En revisión. Esta skill los hace en orden y se detiene donde falla algo. Responde en el idioma del usuario.

## Requisitos
- El **MCP de Orquestra** conectado, con `get_task`, `update_task`, `list_distributions`, `mark_deployed` y `create_changelog_entry`. Si no están, **detente** y dilo.
- Las reglas del usuario (CLAUDE.md del repo) mandan sobre esta skill. Si dicen que el usuario despliega o que hay que pedir permiso, se respeta.

## Reglas
- Todo cambio de `statusId` lleva `comment`. Nunca muevas la tarea a "Listo": se queda en "En revisión".
- Si otra sesión tiene la tarea, **detente**: no fusiones, no despliegues ni escribas en ella.
- Acota la salida de cada comando (`| tail -20`, `| head`, `| grep`) **sin perder su código de salida**: en una tubería manda el del último comando, y un build o una prueba que falla puede pasar por correcto. En lint, pruebas, build y deploy usa `set -o pipefail; <comando> 2>&1 | tail -20`, o guarda la salida en un archivo y revisa `$?` antes de leer el final. Nunca vuelques logs completos.
- Si un paso falla o la compuerta responde 409, **detente** y di la causa. No reintentes en bucle, no cambies de método a escondidas ni uses `skipScopeGate`, `waiveVerifications` o `completeChecklist`.
- Nunca imprimas tokens ni credenciales.

## Confirmación antes de producción
Llega a producción: fusionar a `main` cuando `main` despliega solo, push a `main`, `sam deploy`, `npm publish` y subir a una tienda. Antes de cada una de esas acciones, pregunta en el chat y espera la respuesta, aunque el usuario haya invocado `/cerrar`: invocar la skill no es confirmar. Aplica igual antes de fusionar a `main` aunque no despliegue solo.

- Nombra la acción y el destino: "¿Fusiono <rama> (<sha corto>) a `main` de <repo> y despliego con <mecanismo>?"
- Un sí vale solo para lo que nombra la pregunta. Si la fusión y el push ya despliegan, basta una pregunta; cada otro despliegue (`sam deploy`, `npm publish`, tienda) lleva la suya.
- Sin un sí claro, **detente**: no fusiones, no hagas push ni despliegues. Deja el estado (qué está listo, el sha y qué falta) en un comentario de la tarea (`update_task` con `comment`, sin `statusId`).
- Única excepción: el CLAUDE.md del proyecto o una convención de Orquestra (`get_coding_context`) dice expresamente que ese despliegue no necesita confirmación. Que describa cómo se despliega no basta.

## Formato
Para la disciplina general de despliegue (worktree limpio, verificar antes de publicar) remite a la skill `desplegar` si está instalada. Aquí solo se fija el flujo de Orquestra.
- Si necesitas una decisión, pregunta en el chat (`AskUserQuestion` con 2-4 opciones, o texto).
- Usa rutas relativas al repo o `<repo>`. No escribas rutas personales en comentarios ni en el changelog.

## `/cerrar <folio>`

### 1. Leer la tarea
1. `get_task` con el folio. Anota: `scope` (plataformas), `branch`, commits ligados, `statusId`.
   **Tarea ocupada.** Si `get_task` trae `activeAgents`, una entrada es tuya solo si esta sesión la puso (pasó la tarea a En progreso o marcó presencia en esta conversación). Cualquier otra es de otra sesión, aunque tenga tu mismo nombre: **detente**, no fusiones, no despliegues ni escribas en la tarea, y di quién la tiene, su rama y desde cuándo. La marca caduca a los 15 min.
2. `list_distributions` para saber el repo y el mecanismo de cada plataforma, y `get_coding_context` con la tarea para ver sus convenciones.
3. Di en una línea el plan: "Voy a cerrar <folio>: <plataformas> desde <sha corto>."
4. Si no hay commit ligado, **detente**: no hay nada que desplegar.
5. **Retomar un cierre a medias.** Lee `list_task_comments`. Si hay un `Pendiente:` o un `Despliegue incompleto:`, parte de ahí: omite las plataformas cuyo `deployedSha` ya es el sha por desplegar. Si el `Pendiente:` es un paquete que publicó el usuario, compruébalo con `npm view <paquete>@<versión>`, regístralo con el sha del comentario y sigue con las que faltan. `npm view` prueba la versión, no el sha.

### 2. Limpiar el alcance antes de mover el estatus
Una plataforma del alcance sin cambio en el commit (por ejemplo iOS y Android agregadas solas) bloquea la compuerta de despliegue.

1. Compara el alcance con los archivos del commit (`git diff --stat <base>..<sha> | tail -20`).
2. Por cada plataforma sin cambio, pregunta al usuario: "¿Va a una tarea hermana?" Opciones: "Sí, tarea hermana (usa /paridad)", "Quitarla del alcance", "Dejarla".
3. Quita las plataformas elegidas con `update_task` y `scope: [{ distId, remove: true }]`, **en una llamada aparte**, sin `statusId`.
4. No marques nada como "no aplica" sin que el usuario lo decida.

### 3. Antes de cada despliegue
**Orden.** Primero la API, después los paquetes que la usan, al final las apps. Cada paso espera la comprobación en vivo del anterior. Hay dependencia solo si se cumple una condición; si ninguna, no la supongas:
- El alcance incluye la API y un cliente.
- La tarea está bloqueada por otra cuya plataforma de API no tiene `deployedSha`: **detente** y nombra su folio.
- La spec, la descripción de la tarea o el CLAUDE.md lo dicen.

Por cada plataforma que sí cambió:
1. `git fetch` y define el sha exacto. Comprueba que `main` puede avanzar por fast-forward hasta él (`git merge-base --is-ancestor main <sha>`). Si no es posible, **detente** y dilo.
   - Si la tarea ya se fusionó con `--no-ff` o squash, no la fusiones otra vez: construye desde el commit de fusión en `main`. Vale si el sha de la tarea es su ancestro o si el PR lo señala como su commit de fusión; si no, pregunta.
2. Crea un worktree limpio de ese sha (`git worktree add --detach <dir> <sha>`). Ahí, `git status --porcelain` debe salir vacío antes de construir; con cambios sin commit, **detente**.
3. Corre ahí las pruebas del repo (las que diga su CLAUDE.md). Aquí sí va la suite completa: es la excepción explícita, porque durante la construcción solo se corrieron las pruebas de la sección tocada. Si fallan, **detente**. Después construye y comprueba el artefacto y escribe la reversa (ver abajo).
4. Pide la confirmación (ver "Confirmación antes de producción").
5. Fast-forward a `main` (`git merge --ff-only <sha>`), si no estaba ya fusionada. Despliega desde el worktree limpio.

**Artefacto.** El build termina con código 0 y su salida no está vacía. Si no, **no despliegues** ni hagas push:
- SAM: cada función construida (`.aws-sam/build/<función>/`) tiene su archivo de entrada con más de 0 bytes (`wc -c`).
- npm: `npm pack --dry-run` lista los archivos de entrada del paquete.
- Hosting por push: el build local tiene HTML y JS. El definitivo lo hace el proveedor y lo cubre la comprobación en vivo.

**Reversa, antes del primer despliegue.** Deja un comentario en la tarea (`update_task` con `comment`, sin `statusId`) con una línea por plataforma: `Reversa: <plataforma>: sha anterior <sha>; cómo volver`.
- El sha anterior es el que hoy está en vivo, según una fuente que puedas leer (el sha que sirve el sitio o la API, `npm view <paquete> gitHead`, el `deployedSha` registrado, o lo que diga el repo). Sin fuente, escribe «no verificado». En npm anota también la versión publicada.
- npm se revierte con `npm deprecate` y una versión de parche, no con `unpublish`.
- La pregunta de confirmación incluye esa línea.
- Si el sha anterior es «no verificado» o no hay vuelta (datos migrados, build de tienda), la pregunta lo dice y solo sigues con un sí a ese riesgo. En este caso preguntas aunque el proyecto exima de confirmar.

### 4. Desplegar según el mecanismo

El mecanismo de cada repo sale de su CLAUDE.md o README (sección de despliegue). Si no lo dice, pregunta; no lo adivines. Mecanismos comunes:

| Mecanismo | Despliegue |
|---|---|
| AWS SAM | `sam build` y `sam deploy --config-file <repo>/samconfig.toml`, con el perfil que diga el repo, desde el worktree limpio |
| Paquete npm | Sube `version` en `package.json`, agrega las notas de versión y corre `npm publish` |
| Hosting que despliega al hacer push (Amplify, Vercel, Netlify…) | Push a la rama de producción |
| iOS y Android | Skill `publicar` (plugin `publicar@claude-skills`) o la consola de la tienda |

Un mecanismo que no está en esta tabla (por ejemplo, `firebase deploy`) no tiene comprobación definida: pregunta al usuario cómo se comprueba.

Notas por mecanismo:
1. **SAM.** Usa siempre `--config-file <repo>/samconfig.toml` con ruta absoluta del repo. Si usas `--build-dir` fuera del repo, sin `--config-file` falla con "samconfig.toml no encontrado". Usa el perfil de AWS que indique el repo (en `samconfig.toml` o su CLAUDE.md); el perfil predeterminado puede apuntar a otra cuenta.
2. **npm.** **No repitas `npm publish` para comprobar**: es una operación de escritura. Si pide un código de dos pasos o el token no tiene permiso de escritura, deja la versión subida y da al usuario la carpeta y el comando. Deja un comentario `Pendiente:` con la versión del paquete, el sha y las plataformas que faltan. Las que dependen del paquete esperan; las demás siguen. No borres el worktree; al volver con `/cerrar <folio>` se retoma desde ese comentario.
3. **Hosting por push.** Antes del push corre lint, tests y build del repo.

### 5. Comprobar en vivo
Que el comando termine bien no prueba que funcione: un stack en `UPDATE_COMPLETE` puede responder 500. Tus pruebas son solo de lectura (GET).

| Mecanismo | Evidencia mínima | Espera |
|---|---|---|
| SAM | Stack en `UPDATE_COMPLETE`, una lectura que pase por el código cambiado con la respuesta esperada, y logs sin errores nuevos | 3 intentos, cada 10 s (propuesta, no medición) |
| npm | `npm view <paquete>@<versión> version dist.integrity` devuelve esa versión (la exacta, no la última) | 5 intentos, cada 30 s; vacío o E404 es espera |
| Hosting por push | El sha corto de 7 caracteres en el JS servido (pide la página, `grep -o 'assets/[^"]*\.js'` y `grep -c` en ese JS) | 20 intentos, cada 30 s (propuesta, no medición) |
| Builds móviles | Lo que confirma `publicar` (el build en TestFlight o en el track de Play) | La de `publicar` |

- **Ruta con sesión o que solo se prueba escribiendo:** usa una lectura del MCP si pasa por la ruta cambiada; si no, la prueba el usuario. Un 401 o 403 no cuenta como prueba. Nunca busques credenciales.
- **Errores nuevos:** compara los logs de las funciones cambiadas, desde el fin del despliegue hasta después de la lectura, con los 15 min anteriores al despliegue. Es nuevo un mensaje de error que no estaba. Sin acceso a los logs, dilo y que decida el usuario.
- **Falla:** respuesta incorrecta tras los intentos. **Sin confirmar:** la espera se agota sin señal (npm u hosting). En ninguno de los dos se registra. Ante «sin confirmar», ofrece esperar más o revisar el proveedor antes de hablar de reversa.

### 6. Si algo falla a mitad
Vale para un build, un despliegue o una comprobación que falla después de escribir la reversa.
1. Detén lo que depende de lo fallido. No reintentes ni reviertas por tu cuenta.
2. Lo comprobado conserva su `mark_deployed` (regístralo si falta); lo fallido no se registra. La tarea **no** pasa a En revisión.
3. Después del fallo, deja un comentario nuevo que empiece con `Despliegue incompleto:` y diga qué quedó en vivo con su sha, qué falló, qué falta y la reversa. El de `Reversa:` no lo sustituye.
4. Ofrece primero la reversa y pide su confirmación, porque también llega a producción. Corregir hacia adelante es la alternativa que elige el usuario.

**Reversa de algo ya registrado.** No registres el sha anterior con `mark_deployed`: la compuerta pasaría sin el cambio en vivo. Con el sí del usuario y la reversa comprobada en vivo:

| Dato | Qué haces |
|---|---|
| Alcance | Quita la entrada (`scope: [{ distId, remove: true, force: true }]`) y agrégala con `done: false`, en llamadas aparte |
| Changelog | No se borra por el MCP: antepón «Revertido:» al texto con `update_changelog_entry` |
| Tarea En revisión | Vuelve a En progreso con `comment`, si `transitions` lo permite; si no, dilo |
| Tarea en Listo | No la reabras (solo un admin puede): comenta y pide al usuario reabrirla en la web; el alcance se corrige después |

No toques las verificaciones ya aprobadas; avisa en el comentario que hay que repetirlas.

### 7. Registrar en Orquestra
Solo con la comprobación en vivo de cada plataforma:
1. `mark_deployed` con el `distId`, el `env` y el sha que se construyó o se sirve, no el de la tarea por defecto:
   - SHA: en SAM y npm, `git rev-parse HEAD` del worktree. En hosting, el sha de `main` que se sirve; si `main` avanzó, vale uno posterior que contenga el cambio.
   - `env` según el tipo de distribución: iOS `testflight` o `appstore`; Android `internal` o `play`; tipo `other` (MCP, agentes) `prod` o `npm`; el resto `prod`. Si `publicar` ya registró la plataforma, no la registres otra vez.
   - `url`: la página https que comprueba el despliegue, si la hay.
2. `create_changelog_entry` con `repo` (owner/name), `taskId`, `distributions` y `text` corto con el cambio visible para el usuario.
3. Cuando todas las plataformas del alcance están comprobadas y registradas, `update_task` con `statusId` "En revisión" y `comment`: qué se desplegó, dónde, sha corto y la evidencia de cada comprobación. Si la tarea tiene verificaciones, quedan abiertas para el usuario.
4. Si la compuerta responde 409, lee `code` y `details`. No uses `skipScopeGate`, `waiveVerifications` ni `completeChecklist`. Corrige la causa o pregunta.

### 8. Limpiar
Con un cierre a medias (`Pendiente:` o `Despliegue incompleto:`), no borres nada.

1. Borra el worktree del despliegue (`git worktree remove <dir>`).
2. Borra el worktree de trabajo y la rama local, solo ya fusionada: `git worktree remove <dir>` y `git branch -d <rama>`. Si `-d` se niega, **no** uses `-D`: pregunta.
3. Termina con un resumen corto: plataformas desplegadas, sha, confirmación de cada una, estatus final (En revisión) y verificaciones que esperan al usuario.

## Cuándo NO usarla
- El código no está terminado o no está commiteado.
- Solo quieres subir un build móvil: usa la skill `publicar` (plugin `publicar@claude-skills`).
- Quieres cerrar la tarea como "Listo": eso lo decide el usuario tras sus verificaciones.
