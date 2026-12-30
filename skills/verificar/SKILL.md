---
name: verificar
description: "Recorre las verificaciones pendientes de las tareas En revisión de Orquestra, una por una, y registra el resultado que da el usuario (requiere el MCP de Orquestra). Úsala cuando el usuario pida resolver, recorrer o probar las verificaciones pendientes, o invoque /verificar [folio]. Sin folio junta las de todas las tareas En revisión. Nunca aprueba sin la respuesta del usuario. No la uses para crear verificaciones nuevas ni para cerrar tareas."
version: 0.2.0
---
<!-- agentes: -->
<!-- tools-mcp: list_tasks, get_task, list_verifications, update_verification, create_task, update_task, add_verification, list_agents, verify_with_agent, get_agent_run, list_agent_runs, add_attachment -->

# verificar

Las verificaciones se acumulan en tareas En revisión y abrir cada tarea en la web es lento. Esta skill las junta, te muestra los pasos y registra tu respuesta sin salir del chat. Responde en el idioma del usuario.

## Requisitos
- El **MCP de Orquestra** conectado, con `list_tasks`, `get_task`, `list_verifications`, `update_verification` y `create_task`. Si no están, **detente** y dilo.
- Para resolver con un agente: `list_agents`, `verify_with_agent` y `get_agent_run`. Sin ellas, sigue como si no hubiera runner.
- Las reglas del usuario (CLAUDE.md del repo) mandan sobre esta skill.

## Reglas
- **Nunca marques una verificación como aprobada sin la respuesta del usuario.** Ni por evidencia propia, ni por inferencia, ni para cerrar una tarea.
- **Una verificación de modo `agent` solo se aprueba con una corrida de agente (`runId`).** Tu propia prueba, un sha, una URL o el sí del usuario no bastan. Sin corrida, queda pendiente y dices qué falta.
- Nunca uses `waiveVerifications`. Nunca muevas una tarea a "Listo". Todo cambio de `statusId` lleva `comment`.
- Las preguntas van en el chat: `AskUserQuestion` con 2-4 opciones, o texto si no hay opciones.
- Lo que solo se probó en simulador o emulador no cuenta como verificado en iOS y Android: pide dispositivo físico.
- Acota la salida de los comandos (`| head`, `| tail`, `| grep`).
- Si un paso falla, **detente** y di la causa.

## `/verificar [folio]`

### 1. Juntar las pendientes
1. Con folio: `get_task` y `list_verifications` de esa tarea.
2. Sin folio: `list_verifications` con `status: "pending"` trae las pendientes de todo el proyecto, con el folio y el estatus de su tarea. Quédate con las de tareas En revisión (confirma con `list_tasks` si el estatus no viene claro).
3. Arma una lista con: folio, título de la tarea, plataforma, modo (`human`, `agent` o `either`), pasos y fecha de creación.
4. Agrúpalas por plataforma en este orden: `web`, `ios`, `android`, `api`, `other`. Dentro de cada grupo, de la más antigua a la más nueva.
5. Si no hay ninguna, di "No hay verificaciones pendientes." y detente.
6. Muestra el conteo por plataforma y pregunta (`AskUserQuestion`) por dónde empezar: "Todas en orden", "Solo una plataforma", "Cancelar".

### 2. Las que prueba una persona
Para cada verificación de modo `human` (y las `either` que no resuelva un agente):
1. Muestra folio, título, url de la tarea y los pasos completos.
2. Si es iOS o Android, recuerda que debe probarse en dispositivo físico.
3. Pregunta el resultado con `AskUserQuestion`: "Aprobada", "Fallida" o "Saltar". Si falla, pide en texto una nota breve: qué vio y qué esperaba.
4. Registra con `update_verification`:
   - Aprobada: `status: "passed"`, con la nota del usuario si dio una.
   - Fallida: `status: "failed"` y `note` con lo que vio el usuario (es obligatoria).
   - Saltar: no llames nada. Queda pendiente.
5. Si el usuario no responde o la respuesta no es clara, **no registres nada**. Vuelve a preguntar.

### 3. Las de modo `agent` o `either`
Hay runner si `list_agents` (`kind: "qa"`) trae un agente activo, con `aiReviewEnabled` y el stack de la plataforma (`web`, `ios`, `android`; `api` es `node`; `other` pide `agentId`).

**Con runner:**
1. Ofrécelo con `AskUserQuestion`: "Correr con el agente", "Probar de otra forma", "Saltar". Di que la corrida prueba la rama del agente (`main` si no tiene) y que el servidor registra el resultado solo. Sin un sí, no la lances.
2. `verify_with_agent` con `taskId` y `verificationId` (y `agentId` si hace falta). El id de la corrida es el `runId`.
3. Lee la corrida con `get_agent_run`. Si sigue `queued` o `running` tras unas consultas, da el `runId` y déjala pendiente. Si perdiste el `runId`, búscalo con `list_agent_runs`.
4. Confirma con `list_verifications` (`status: "all"`): el servidor la deja `passed` o `failed` con su `runId`; no la registres otra vez. Si sigue `pending`, la corrida no la confirmó: déjala así. Una corrida en `passed` no es una verificación aprobada.

**Sin runner, o si el usuario no quiere correrlo:**
- Modo `agent`: queda pendiente. Si el usuario reporta una falla, regístrala como en el paso 2.
- Modo `either` que puedes probar por API o MCP:
  1. Corre la prueba tú. Usa solo lecturas o datos de prueba. No cambies datos reales.
  2. Resume la evidencia: qué llamada hiciste, qué respuesta esperabas y qué obtuviste. Acota la salida.
  3. **Pide confirmación antes de marcar.** Pregunta con `AskUserQuestion`: "Aprobar con esta evidencia", "Fallida", "Saltar".
  4. Registra con `update_verification` (`status`, `note` y `evidence`). Sin respuesta del usuario, no registres.
- Modo `either` que no puedes probar así: trátala como las del paso 2.

### 4. Las fallidas
Incluye las que falló una corrida (la nota es la del agente).

1. Ofrece adjuntar la captura a la tarea original. Si el usuario da la ruta, usa `add_attachment` (`entityType: "task"`, `entityId`, `filePath`, `caption` con lo que se ve). Sin archivo, sigue.
2. Crea la tarea del bug con `create_task`: título claro, `type: "bug"`, `relatedTo: { type: "task", id: <id de la tarea> }`, módulo de la tarea, `dueDate` con criterio real (pregunta si no lo sabes) y descripción con Problema (la nota del usuario), pasos para reproducir (los de la verificación) y Criterios.
3. La verificación se queda como **fallida**. No la borres ni la vuelvas a pendiente. Al fallar, el servidor regresa la tarea a su estatus anterior (típico: En revisión a En progreso); dilo en el resumen.
4. Deja un `update_task` con `comment` en la tarea original: qué falló y el folio del bug. Sin `statusId`.

### 5. Resumen final
Muestra una tabla corta y estas líneas:
1. Aprobadas: cuántas y de qué folios.
2. Fallidas: folio de la tarea y folio del bug creado.
3. Pendientes: cuántas se saltaron y por qué.
4. Tareas que se cerraron solas: las que quedaron sin verificaciones abiertas. Al aprobar la última verificación abierta, el servidor puede cerrar la tarea solo (`autoClosed: true` en la respuesta); anótalo. Revisa con `get_task` el estatus de las tareas tocadas y reporta lo que ves. La skill no cierra nada por su cuenta.

## Cuándo NO usarla
- Para crear verificaciones nuevas (usa `add_verification` al terminar una tarea).
- Para pasar tareas a "Listo" o saltar la compuerta de verificaciones.
- Si no hay tareas En revisión.
