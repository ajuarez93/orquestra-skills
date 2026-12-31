---
name: relevo
description: "Deja el estado de la sesión en la tarea de Orquestra para retomarla en una sesión nueva sin el historial (requiere el MCP de Orquestra). Úsala cuando el usuario pida pausar, cerrar o pasar la sesión, o invoque /relevo; `/relevo` sin argumentos lista los relevos pendientes; `/relevo retomar [folio]` arranca desde el último relevo. También registra la sesión por folio en ~/.orquestra/sessions.json para que el vigía pueda despertarla."
version: 0.4.0
---
<!-- agentes: -->
<!-- tools-mcp: get_task, update_task, list_task_comments, update_checklist_item, set_task_presence, list_tasks, get_project_context, resolve_waiting_decision, set_waiting_decision -->

# relevo

Cada turno reenvía la conversación completa, así que una sesión larga cuesta más con cada mensaje. El relevo deja en la tarea de [Orquestra](https://orquestra.me) un comentario corto con lo necesario para seguir, y la sesión siguiente arranca con `get_task` en lugar de arrastrar el historial. No crea archivos en el repo. Responde en el idioma del usuario.

## Requisitos
- El **MCP de Orquestra** conectado (instrucciones en https://orquestra.me/mcp), con las tools `get_task`, `update_task`, `list_task_comments` y `update_checklist_item`. Si no están, **detente** y dilo; no dejes el relevo en un archivo como sustituto.
- Las reglas del usuario (CLAUDE.md, convenciones del proyecto) mandan sobre las de esta skill.

## Reglas
- Si necesitas que el usuario decida y está en la conversación, pregúntale en el chat (`AskUserQuestion` con 2-4 opciones, o texto si no hay opciones) en vez de `set_waiting_decision`; usa `set_waiting_decision` solo si vas a terminar sin respuesta, y con `options`.
- No crees una tarea solo para el relevo.
- El relevo no cambia el estatus de la tarea.
- Si hay otro agente activo, avisa y no sigas en paralelo.
- Si falla el registro de la sesión, dilo y sigue; no bloquees la tarea.
- No borres la entrada del mapa al soltar la tarea.
- Si no sabes si hubo commits después del relevo, dilo; no lo supongas.

## Modo dejar: `/relevo <folio>`

1. **Tarea.** Usa el folio que te den o la tarea en la que trabaja la sesión. Si hay varias, un relevo por tarea. Si no hay ninguna, pregunta cuál; no crees una solo para el relevo.
2. **Pon al día la tarea antes de escribir.** Marca con `update_checklist_item` los ítems que ya terminaste (o `skipped: true` + `skipReason` si ya no aplican), y liga con `update_task` (`commit`, `branch`) lo que exista de verdad. Lo que ya vive en esos campos no se repite en el comentario.
3. **Comentario.** `update_task` con `comment`, `commentKind: "handoff"` y `compact: true`, sin `statusId` (la tarea se queda en su estatus). Agrega `handoffNext` con el texto de la línea "Siguiente paso" (sin el prefijo, una sola línea, máximo 200 caracteres): la tarea guarda así el siguiente paso para listarlo. `handoffNext` solo se acepta junto con `commentKind: "handoff"`. Si el MCP no acepta `commentKind` (versión anterior a 1.126.0), mándalo sin él: el prefijo "Relevo" sigue sirviendo. Si no acepta `handoffNext` (anterior a la versión del MCP que lo agrega, ORQ-973), mándalo sin él: la API toma el siguiente paso de la línea "Siguiente paso" del comentario. Formato, en máximo ~15 líneas:

   ```
   Relevo <fecha> · <rama> · <sha> · <worktree o carpeta>
   Estado: qué está hecho y qué quedó a medias (archivo y punto exacto).
   Decisiones: lo que se decidió y por qué, en una línea cada una (incluye lo descartado).
   Siguiente paso: la acción concreta con la que arranca la próxima sesión.
   Pendiente del usuario: lo que espera decisión, prueba o acceso suyo.
   Cuidado: lo no obvio que costaría redescubrir (comando que falla, archivo engañoso). Omite la línea si no hay.
   ```

   `<sha>` es la salida de `git rev-parse --short HEAD` en esa rama o worktree. Sin repo git, omítelo.

   Sin historial de la conversación, sin código pegado (cita `archivo:línea`) y sin repetir checklist, verificaciones o commits (el sha de la primera línea es la única excepción).
4. **Registra la sesión** (sección "Registrar la sesión") y luego **suelta la tarea:** `set_task_presence` con `active: false` para que otro agente no la vea ocupada.
5. **Cierra en el chat con una línea:** "Relevo listo en <folio>. Para seguir: `/clear` y luego `/relevo retomar <folio>`."

## Registrar la sesión (mapa local para el vigía)

El vigía del agente de QA despierta una sesión con `claude -p --resume <sessionId>` desde su `cwd`. Para eso lee `~/.orquestra/sessions.json`. Este paso escribe ahí la entrada del folio. El mapa es **local y opcional**: nada en Orquestra depende de él, y sin entrada el vigía solo deja un aviso. Si el comando falla, dilo en una línea y sigue; no bloquees la tarea.

**Cuándo:** (a) al tomar una tarea (el momento en que pasas la tarea a En progreso o llamas `set_task_presence` con `active: true`); (b) en `/relevo <folio>`, antes de soltar la tarea; (c) en `/relevo retomar <folio>`, con la sesión nueva (paso 3).

**Contrato** (el del README del vigía): `{ "<folio>": [ { sessionId, cwd, label, pid, updatedAt } ] }`. El campo `label` es el nombre de tu presencia en la tarea: el del agente conectado, tal como sale en `activeAgents`. Ese nombre va en `set_task_presence` como `agentLabel`; no lo mandes (la API usa el del agente, y con otro nombre la presencia no se renueva sola). `updatedAt` en milisegundos.

`cwd` es la carpeta donde **empezó la sesión**, no la del worktree: `--resume` busca el transcript por esa carpeta. No la sustituyas por `pwd` del worktree.

**Comando:**

```bash
node "${CLAUDE_SKILL_DIR}/scripts/registrar-sesion.mjs" "<folio>" "<label de la presencia>" "$HOME/.orquestra/sessions.json"
```

Si esa ruta no existe, usa la ruta absoluta de `scripts/registrar-sesion.mjs` en la carpeta de este `SKILL.md`. Si tampoco la conoces, dilo y sigue sin registrar.

Si el archivo existe pero no se puede leer como JSON, el comando se detiene sin sobrescribirlo. Si otro proceso tiene el bloqueo, espera hasta 10 segundos; un bloqueo de más de 10 segundos se toma como abandonado. Si responde «mapa ocupado», repite el comando una vez. Al soltar la tarea con `/relevo <folio>` no borres la entrada: el vigía puede necesitarla hasta que otra sesión retome. Si responde «sin sesion», no registres nada y avisa. Si responde «faltan argumentos», revisa el folio y el `label` y repite.

## Modo listar: `/relevo` sin argumentos

Lista los relevos pendientes del proyecto configurado en el MCP (uno solo; varios proyectos quedan fuera).

1. `list_tasks` con `hasHandoff: true`, `limit: 20` en el proyecto configurado. Ordena por `lastHandoff.at` descendente (el más reciente primero).
2. Imprime una línea por tarea: folio, título, url de la tarea, antigüedad de `lastHandoff.at`, rama (`lastHandoff.branch`, o "sin rama") y siguiente paso (`lastHandoff.next`). Antigüedad: menos de 1 h "hace minutos"; menos de 24 h "hace N h"; menos de 7 días "hace N d"; después "hace N sem".
3. Termina con: "`/relevo retomar <folio>` para seguir".
   La url es la `url` que traiga `get_task` o, si no viene, `https://app.orquestra.me/<projectId>/tasks/<taskId>` (`projectId` de `get_project_context`; el `taskId` es el id de la tarea, no el folio). Nunca armes la ruta pública `/docs/...`.
4. Con cero tareas, di "No hay relevos pendientes." y nada más.
5. Si el MCP es anterior a la versión que agrega `hasHandoff` (ORQ-973) y `list_tasks` lo rechaza o no devuelve `lastHandoff`, dilo en una línea y pide el folio (`/relevo retomar <folio>`); no busques relevos a ciegas en todas las tareas.

## Modo retomar: `/relevo retomar [folio]`

0. **Sin folio.** Haz el paso 1 del modo listar. Con una sola tarea, retómala. Con varias, muestra la lista y pregunta cuál retomar. Con cero, di "No hay relevos pendientes." y detente.

0b. **Decisiones pendientes.** Si `get_project_context` trae `pendingDecisions`, pregunta cada una en el chat y regístrala con `resolve_waiting_decision`. Si responde 409 `no_waiting_decision`, otra sesión ya la resolvió: dilo y sigue.

1. `get_task` del folio (muestra su url al usuario, con el mismo origen que en el modo listar) y `list_task_comments` con `kind: "handoff", limit: 1, order: "desc"`: es el último relevo. Luego `list_task_comments` con `limit: 10, order: "desc"` para ver lo que se comentó después de él. Si no hay ningún relevo marcado, o el MCP no acepta esos parámetros, usa el último comentario que empiece con "Relevo" (pide más con un `limit` mayor si no aparece). No releas el historial ni archivos que el relevo no mencione.
2. Comprueba que la rama y el worktree del relevo existen y que no hay otro agente activo (`activeAgents` de `get_task`). Aún no has marcado presencia: toda entrada es de otra sesión, aunque tenga tu mismo nombre. Si hay, avisa y no sigas en paralelo.
2b. **Antigüedad y commits.** Toma la fecha del comentario de relevo y el sha de su primera línea, y corre en el worktree `git log --oneline <sha>..HEAD | head -15`. Di en una línea cuántos días tiene el relevo ("de hoy" si es menos de 1) y qué commits hay después, o que no hay ninguno. Si el relevo no trae sha o `git` no lo encuentra (rebase u otro clon), di que no puedes saber si hubo commits; no lo supongas. Con commits posteriores, revísalos antes de seguir el "Siguiente paso": puede estar ya hecho.
3. Marca presencia (`set_task_presence` con la rama y `resumeHandoff: true`, que marca el relevo como retomado y lo saca de `hasHandoff`; si el MCP es anterior y no acepta `resumeHandoff`, mándala sin él) y di en dos líneas dónde quedó y cuál es el siguiente paso; sigue desde ahí. Si el relevo deja algo para el usuario, pregúntalo antes de avanzar en esa parte.
4. **Registra la sesión nueva.** Lee `~/.orquestra/sessions.json`, confirma al usuario en una línea la carpeta (`cwd`) y la sesión anterior si había entrada del folio, y corre el comando de "Registrar la sesión": reemplaza la entrada de esa máquina con la sesión actual.

## Cuándo NO usarla
Preguntas sueltas o sesiones de un solo paso: no hay estado que dejar.
