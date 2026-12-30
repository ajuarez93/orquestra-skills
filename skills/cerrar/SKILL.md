---
name: cerrar
description: "Despliega y registra una tarea de Orquestra ya construida: fusiona a main, despliega cada plataforma del alcance, confirma en vivo, llama mark_deployed, deja el changelog y mueve la tarea a En revisión (requiere el MCP de Orquestra). Úsala cuando el código ya está terminado y commiteado y el usuario pida cerrar, desplegar o registrar la tarea, o invoque /cerrar <folio>. No la uses para escribir código, para subir builds móviles sueltos (eso es la skill publicar, plugin `publicar@claude-skills`) ni para pasar la tarea a Listo."
version: 0.1.2
---
<!-- agentes: -->
<!-- tools-mcp: mark_deployed, get_task, update_task, list_distributions, create_changelog_entry, get_coding_context -->

# cerrar

Después de terminar el código quedan siempre los mismos pasos: fusionar, desplegar, confirmar en vivo, `mark_deployed`, changelog y En revisión. Esta skill los hace en orden y se detiene donde falla algo. Responde en el idioma del usuario.

Para la disciplina general de despliegue (worktree limpio, verificar antes de publicar) remite a la skill `desplegar` si está instalada. Aquí solo se fija el flujo de Orquestra.

## Requisitos
- El **MCP de Orquestra** conectado, con `get_task`, `update_task`, `list_distributions`, `mark_deployed` y `create_changelog_entry`. Si no están, **detente** y dilo.
- Las reglas del usuario (CLAUDE.md del repo) mandan sobre esta skill. Si dicen que el usuario despliega o que hay que pedir permiso, se respeta.

## Confirmación antes de producción
Llega a producción: fusionar a `main` cuando `main` despliega solo, push a `main`, `sam deploy`, `npm publish` y subir a una tienda. Antes de cada una de esas acciones, pregunta en el chat y espera la respuesta, aunque el usuario haya invocado `/cerrar`: invocar la skill no es confirmar. Aplica igual antes de fusionar a `main` aunque no despliegue solo.

- Nombra la acción y el destino: "¿Fusiono <rama> (<sha corto>) a `main` de <repo> y despliego con <mecanismo>?"
- Un sí vale solo para lo que nombra la pregunta. Si la fusión y el push ya despliegan, basta una pregunta; cada otro despliegue (`sam deploy`, `npm publish`, tienda) lleva la suya.
- Sin un sí claro, **detente**: no fusiones, no hagas push ni despliegues. Deja el estado (qué está listo, el sha y qué falta) en un comentario de la tarea (`update_task` con `comment`, sin `statusId`).
- Única excepción: el CLAUDE.md del proyecto o una convención de Orquestra (`get_coding_context`) dice expresamente que ese despliegue no necesita confirmación. Que describa cómo se despliega no basta.

## Reglas
- Todo cambio de `statusId` lleva `comment`.
- Nunca muevas la tarea a "Listo". Se queda en "En revisión".
- Si necesitas una decisión, pregunta en el chat (`AskUserQuestion` con 2-4 opciones, o texto).
- Acota la salida de cada comando (`| tail -20`, `| head`, `| grep`) **sin perder su código de salida**: en una tubería manda el del último comando, y un build o una prueba que falla puede pasar por correcto. En lint, pruebas, build y deploy usa `set -o pipefail; <comando> 2>&1 | tail -20`, o guarda la salida en un archivo y revisa `$?` antes de leer el final. Nunca vuelques logs completos.
- Si un paso falla, **detente** y di la causa. No reintentes en bucle ni cambies de método a escondidas.
- Nunca imprimas tokens ni credenciales.
- Usa rutas relativas al repo o `<repo>`. No escribas rutas personales en comentarios ni en el changelog.

## `/cerrar <folio>`

### 1. Leer la tarea
1. `get_task` con el folio. Anota: `scope` (plataformas), `branch`, commits ligados, `statusId`.
   **Tarea ocupada.** Si `get_task` trae `activeAgents`, una entrada es tuya solo si esta sesión la puso (pasó la tarea a En progreso o marcó presencia en esta conversación). Cualquier otra es de otra sesión, aunque tenga tu mismo nombre: **detente**, no fusiones, no despliegues ni escribas en la tarea, y di quién la tiene, su rama y desde cuándo. La marca caduca a los 15 min.
2. `list_distributions` para saber el repo y el mecanismo de cada plataforma, y `get_coding_context` con la tarea para ver sus convenciones.
3. Di en una línea el plan: "Voy a cerrar <folio>: <plataformas> desde <sha corto>."
4. Si no hay commit ligado, **detente**: no hay nada que desplegar.

### 2. Limpiar el alcance antes de mover el estatus
Una plataforma del alcance sin cambio en el commit (por ejemplo iOS y Android agregadas solas) bloquea la compuerta de despliegue.

1. Compara el alcance con los archivos del commit (`git diff --stat <base>..<sha> | tail -20`).
2. Por cada plataforma sin cambio, pregunta al usuario: "¿Va a una tarea hermana?" Opciones: "Sí, tarea hermana (usa /paridad)", "Quitarla del alcance", "Dejarla".
3. Quita las plataformas elegidas con `update_task` y `scope: [{ distId, remove: true }]`, **en una llamada aparte**, sin `statusId`.
4. No marques nada como "no aplica" sin que el usuario lo decida.

### 3. Antes de cada despliegue
Por cada plataforma que sí cambió:
1. `git fetch` y define el sha exacto. Comprueba que `main` puede avanzar por fast-forward hasta él (`git merge-base --is-ancestor main <sha>`). Si no es posible, **detente** y dilo.
2. Crea un worktree limpio de ese sha (`git worktree add --detach <dir> <sha>`).
3. Corre ahí las pruebas del repo (las que diga su CLAUDE.md). Aquí sí va la suite completa: es la excepción explícita, porque durante la construcción solo se corrieron las pruebas de la sección tocada. Si fallan, **detente**.
4. Pide la confirmación (ver "Confirmación antes de producción").
5. Fast-forward a `main`: `git merge --ff-only <sha>`. Despliega desde el worktree limpio.

### 4. Desplegar según el mecanismo

El mecanismo de cada repo sale de su CLAUDE.md o README (sección de despliegue). Si no lo dice, pregunta; no lo adivines. Mecanismos comunes:

| Mecanismo | Despliegue | Confirmación en vivo |
|---|---|---|
| AWS SAM | `sam build` y `sam deploy --config-file <repo>/samconfig.toml`, con el perfil que diga el repo, desde el worktree limpio | Stack en `UPDATE_COMPLETE` |
| Paquete npm | Sube `version` en `package.json`, agrega las notas de versión y corre `npm publish` | `npm view <paquete>@<versión> version dist.integrity` devuelve esa versión |
| Hosting que despliega al hacer push (Amplify, Vercel, Netlify…) | Push a la rama de producción | El commit corto aparece en el JS servido |
| iOS y Android | Skill `publicar` (plugin `publicar@claude-skills`) o la consola de la tienda | El build aparece en TestFlight o en el track de Play |

Notas por mecanismo:
1. **SAM.** Usa siempre `--config-file <repo>/samconfig.toml` con ruta absoluta del repo. Si usas `--build-dir` fuera del repo, sin `--config-file` falla con "samconfig.toml no encontrado". Usa el perfil de AWS que indique el repo (en `samconfig.toml` o su CLAUDE.md); el perfil predeterminado puede apuntar a otra cuenta.
2. **npm.** Confirma solo con lectura: `npm view <paquete>@<versión> version dist.integrity` (pide la versión exacta, no la última). El registro puede tardar: si responde vacío o E404, espera 30 segundos y repite, hasta 5 veces. **No repitas `npm publish` para comprobar**: es una operación de escritura. Si `npm publish` pide un código de dos pasos o el token no tiene permiso de escritura, deja la versión subida, avisa al usuario y espera a que lo corra él.
3. **Hosting por push.** Antes del push corre lint, tests y build del repo. Para confirmar, pide la página, busca la referencia al JS (`grep -o 'assets/[^"]*\.js' | head`) y busca el commit corto de 7 caracteres en ese JS con `grep -c`. Si aún no aparece, espera y repite unas pocas veces con pausa; no declares éxito sin verlo.

### 5. Registrar en Orquestra
Solo con la confirmación en vivo de cada plataforma:
1. `mark_deployed` con el `distId` de la plataforma, el `env` que le toca (`prod` para infra, web, landing y admin; `npm` para MCP y qa-agent; `testflight` o `internal` para móvil, si la skill `publicar` no lo registró ya) y el sha.
2. `create_changelog_entry` con `repo` (owner/name), `taskId`, `distributions` y `text` corto con el cambio visible para el usuario.
3. `update_task` con `statusId` "En revisión" y `comment`: qué se desplegó, dónde, sha corto y cómo se confirmó. Si la tarea tiene verificaciones, quedan abiertas para el usuario.
4. Si la compuerta responde 409, lee `code` y `details`. No uses `skipScopeGate`, `waiveVerifications` ni `completeChecklist`. Corrige la causa o pregunta.

### 6. Limpiar
1. Borra el worktree del despliegue (`git worktree remove <dir>`).
2. Borra el worktree de trabajo y la rama local, solo ya fusionada: `git worktree remove <dir>` y `git branch -d <rama>`. Si `-d` se niega, **no** uses `-D`: pregunta.
3. Termina con un resumen corto: plataformas desplegadas, sha, confirmación de cada una, estatus final (En revisión) y verificaciones que esperan al usuario.

## Cuándo NO usarla
- El código no está terminado o no está commiteado.
- Solo quieres subir un build móvil: usa la skill `publicar` (plugin `publicar@claude-skills`).
- Quieres cerrar la tarea como "Listo": eso lo decide el usuario tras sus verificaciones.
