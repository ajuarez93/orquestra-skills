---
name: relevo
description: "Deja el estado de la sesión en la tarea de Orquestra para retomarla en una sesión nueva sin el historial (requiere el MCP de Orquestra). Úsala cuando el usuario pida pausar, cerrar o pasar la sesión, o invoque /relevo; `/relevo retomar <folio>` arranca desde el último relevo."
version: 0.1.0
---

# relevo

Cada turno reenvía la conversación completa, así que una sesión larga cuesta más con cada mensaje. El relevo deja en la tarea de [Orquestra](https://orquestra.me) un comentario corto con lo necesario para seguir, y la sesión siguiente arranca con `get_task` en lugar de arrastrar el historial. No crea archivos en el repo. Responde en el idioma del usuario.

## Requisitos
- El **MCP de Orquestra** conectado (`npx orquestra-mcp setup`), con las tools `get_task`, `update_task`, `list_task_comments` y `update_checklist_item`. Si no están, **detente** y dilo; no dejes el relevo en un archivo como sustituto.
- Las reglas del usuario (CLAUDE.md, convenciones del proyecto) mandan sobre las de esta skill.

## Modo dejar: `/relevo [folio]`

1. **Tarea.** Usa el folio que te den o la tarea en la que trabaja la sesión. Si hay varias, un relevo por tarea. Si no hay ninguna, pregunta cuál; no crees una solo para el relevo.
2. **Pon al día la tarea antes de escribir.** Marca con `update_checklist_item` los ítems que ya terminaste (o `skipped: true` + `skipReason` si ya no aplican), y liga con `update_task` (`commit`, `branch`) lo que exista de verdad. Lo que ya vive en esos campos no se repite en el comentario.
3. **Comentario.** `update_task` con `comment`, `commentKind: "handoff"` y `compact: true`, sin `statusId` (la tarea se queda en su estatus). Si el MCP no acepta `commentKind` (versión anterior a 1.126.0), mándalo sin él: el prefijo "Relevo" sigue sirviendo. Formato, en máximo ~15 líneas:

   ```
   Relevo <fecha> · <rama> · <worktree o carpeta>
   Estado: qué está hecho y qué quedó a medias (archivo y punto exacto).
   Decisiones: lo que se decidió y por qué, en una línea cada una (incluye lo descartado).
   Siguiente paso: la acción concreta con la que arranca la próxima sesión.
   Pendiente del usuario: lo que espera decisión, prueba o acceso suyo.
   Cuidado: lo no obvio que costaría redescubrir (comando que falla, archivo engañoso). Omite la línea si no hay.
   ```

   Sin historial de la conversación, sin código pegado (cita `archivo:línea`) y sin repetir checklist, verificaciones o commits.
4. **Suelta la tarea.** `set_task_presence` con `active: false` para que otro agente no la vea ocupada.
5. **Cierra en el chat con una línea:** "Relevo listo en <folio>. Para seguir: `/clear` y luego `/relevo retomar <folio>`."

## Modo retomar: `/relevo retomar <folio>`

1. `get_task` del folio y `list_task_comments` con `kind: "handoff", limit: 1, order: "desc"`: es el último relevo. Luego `list_task_comments` con `limit: 10, order: "desc"` para ver lo que se comentó después de él. Si no hay ningún relevo marcado, o el MCP no acepta esos parámetros, usa el último comentario que empiece con "Relevo" (pide más con un `limit` mayor si no aparece). No releas el historial ni archivos que el relevo no mencione.
2. Comprueba que la rama y el worktree del relevo existen y que no hay otro agente activo (`activeAgents`); si hay, avisa y no sigas en paralelo.
3. Marca presencia (`set_task_presence` con la rama) y di en dos líneas dónde quedó y cuál es el siguiente paso; sigue desde ahí. Si el relevo deja algo para el usuario, pregúntalo antes de avanzar en esa parte.

## Cuándo NO usarla
Preguntas sueltas o sesiones de un solo paso: no hay estado que dejar.
