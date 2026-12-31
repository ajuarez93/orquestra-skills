---
name: paridad
description: "Crea las tareas hermanas de iOS y Android a partir de una tarea web terminada, con los archivos equivalentes y el diff de referencia (requiere el MCP de Orquestra). Úsala cuando una tarea web ya tiene commit y el usuario pida paridad móvil, hermanas o tareas para iOS y Android, o invoque /paridad <folio>. `--construir` (opcional) lanza un subagente por app. No la uses si la tarea no tiene commit ni para cambios que solo existen en una plataforma."
version: 0.1.2
---
<!-- agentes: -->
<!-- tools-mcp: get_task, list_distributions, list_modules, create_task, update_task, list_tasks, list_relations -->

# paridad

La paridad móvil es prioridad. Cuando una tarea web termina, las hermanas de iOS y Android deben nacer con lo que el agente necesita: archivos equivalentes, diff de referencia, checklist y verificación en dispositivo físico. Esta skill las crea. Responde en el idioma del usuario.

## Requisitos
- El **MCP de Orquestra** conectado, con `get_task`, `list_distributions`, `list_modules`, `list_tasks`, `list_relations`, `create_task` y `update_task`. Si no están, **detente** y dilo.
- Los repos de las apps de iOS y Android en local. Búscalos por el repo de cada distribución (`list_distributions`) o como carpetas hermanas del repo web; si no los encuentras, pregunta la ruta.
- Las reglas del usuario (CLAUDE.md de cada repo) mandan sobre esta skill.

## Reglas
- Todo cambio de `statusId` lleva `comment`. Nunca muevas una tarea a "Listo".
- Nunca marques nada como "no aplica" sin preguntar al usuario.
- Si necesitas una decisión, pregunta en el chat (`AskUserQuestion` con 2-4 opciones, o texto).
- Acota la salida de cada comando (`| head -20`, `| grep`).
- Usa rutas relativas al repo o `<repo>`. No escribas rutas personales en las tareas.
- Si otra sesión tiene la tarea, detente.
- Sin commit ligado, detente.
- No crees nada sin el sí del usuario.
- No apruebes las verificaciones en dispositivo físico.

## `/paridad <folio> [--construir]`

### 1. Leer la tarea web
1. `get_task` con el folio. Anota `id`, título, descripción (Problema y Criterios), módulo, `scope` y commits.
   **Tarea ocupada.** Si `get_task` trae `activeAgents`, una entrada es tuya solo si esta sesión la puso (pasó la tarea a En progreso o marcó presencia en esta conversación). Cualquier otra es de otra sesión, aunque tenga tu mismo nombre: **detente**, no crees hermanas ni escribas en la tarea, y di quién la tiene, su rama y desde cuándo. La marca caduca a los 15 min.
2. Si no hay commit ligado, **detente**: no hay diff de referencia.
3. `list_distributions` para tener el `distId` de iOS y de Android y el repo de cada una.
4. Saca el diff de referencia: `git -C <repo-web> show --stat <sha> | head -30`. Guarda los archivos tocados y el comportamiento nuevo en dos o tres frases.
5. Busca las hermanas que ya existen. Compara por el **id** de la tarea web, nunca por el folio: `parityOf` acepta folio o id al escribir, pero la API guarda siempre el id.
   - `list_relations` con `{ type: "task", id: <id de la tarea web> }`: revisa con `get_task` las tareas relacionadas.
   - `list_tasks` con `includeClosed: true` (una hermana puede estar cerrada), `fields: ["id","shortCode","parityOf","scope","statusId"]` y `moduleId` del módulo de la tarea web; repite con el módulo de cada app.
   - Es hermana la tarea cuyo `parityOf` es igual al id de la tarea web. Su app es la del `distId` de su `scope`; una entrada con `auto: true` la sumó el servidor y no cuenta: dilo y pregunta.
6. Si ya existe la hermana de una app, no la dupliques: di su folio y sigue con la otra. Si está cancelada, pregunta antes de crear otra.

### 2. Buscar los archivos equivalentes
Por cada app:
1. Saca el nombre de la pantalla o feature de los archivos web (por ejemplo `TaskDetail`, `Verifications`).
2. Busca por nombre en la app: `grep -ril "<nombre>" <repo-app> --include=*.swift | head -15` en iOS y `--include=*.kt` en Android. Prueba también con el nombre del modelo y de la ruta de API.
3. Lista hasta 8 archivos candidatos con una línea de por qué cada uno. Si no hay candidatos, dilo: es una pantalla nueva y la tarea lo debe decir.
4. Lee el CLAUDE.md de la app para respetar su arquitectura (iOS: MVVM+DI; Android: Compose).

### 3. Confirmar con el usuario
Muestra una tabla corta por app: archivos a tocar y alcance. Pregunta si crear las hermanas (`AskUserQuestion`: "Crear las dos", "Solo iOS", "Solo Android", "Ajustar"). No crees nada sin el sí.

### 4. Crear una hermana por app
`create_task` por cada app elegida, con:
1. `title`: el de la tarea web, con la plataforma al inicio o al final.
2. `parityOf`: el `id` de la tarea web (también acepta el folio; la API guarda el id).
3. `scope`: `[{ distId, done: false }]` de esa distribución.
4. `moduleId`: el módulo de la app (`list_modules`). Si hay duda, pregunta.
5. `dueDate`, `priority`, `type` y `stack` con datos reales (Swift o Kotlin). No inventes fechas: toma la de la tarea web o pregunta.
6. `description` con estas secciones:
   - `## Problema`: qué hace la web y qué falta en la app.
   - `## Criterios`: los de la tarea web, adaptados a la app.
   - `## Archivos a tocar`: los candidatos del paso 2.
   - `## Referencia`: folio, sha y archivos del diff web.
7. `checklist`: código, pruebas, build. Un paso corto por ítem.
8. `verifications`: una, plataforma `ios` o `android`, modo `human`, con pasos concretos para probar en **dispositivo físico** (no emulador) y qué se espera ver.
9. `relatedTo`: `{ type: "task", id: <id de la tarea web> }`.

Si la respuesta de `create_task` trae `parityAddedDistIds`, el servidor sumó otras plataformas como pendientes a esa hermana. Dilo al usuario con el nombre de cada una. Si esa app ya tiene o va a tener su propia hermana, pregunta si quitarla de esta (`update_task` con `scope: [{ distId, remove: true }]`).

### 5. Limpiar el alcance de la tarea web
Si la tarea web trae iOS o Android en su `scope`, quítalos con `update_task` y `scope: [{ distId, remove: true }]`, **en una llamada aparte**, sin `statusId`. Las hermanas ya los cubren. Si el usuario no quiso crear una hermana, **no** quites esa plataforma; pregunta qué hacer.

### 6. `--construir` (opcional)
1. Pide el visto bueno para construir: nombra las apps.
2. Lanza **un subagente por app**, cada uno en su propio worktree (`git worktree add ../<repo>-<folio> -b <rama>` desde `main`). La carpeta principal de cada repo se queda en `main`.
3. Dale al subagente: folio de la hermana, repo, worktree, rama y qué queda fuera. Sin push, sin PR, sin cerrar la tarea.
4. Cuando termine, revisa el commit y las pruebas del subagente. Con el visto bueno del usuario, sube el build con la skill `publicar` (plugin `publicar@claude-skills`) si está instalada, o como lo diga el CLAUDE.md de la app.
5. Las verificaciones en dispositivo físico las prueba el usuario. No las apruebes tú.

### 7. Cerrar
Resume en pocas líneas: hermanas creadas (folio y app), archivos candidatos por app, alcance quitado de la tarea web y siguiente paso.

## Cuándo NO usarla
- La tarea web no tiene commit.
- El cambio es solo de web, API o infra y no tiene pantalla en las apps (pregunta antes de decidirlo).
- Ya existen las hermanas.
