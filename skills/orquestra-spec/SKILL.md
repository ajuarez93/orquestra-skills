---
name: orquestra-spec
description: "Spec antes de código con Orquestra (requiere el MCP de Orquestra). Úsala cuando el usuario pida especificar, diseñar o planear una tarea o idea grande (más de un día, multiplataforma, o que toque API, reglas de acceso o esquema de datos), o invoque /orquestra-spec. Redacta la spec como doc en Orquestra, la hace revisar en frío por un subagente sin contexto y, con el visto bueno del usuario, crea la tarea con checklist y verificaciones. Modo `drift`: compara un doc (CLAUDE.md, README, ficha de módulo) o las convenciones del proyecto contra el código real. No la uses para bugs pequeños, ajustes visuales ni tareas de menos de un día."
version: 0.6.0
---
<!-- agentes: revisor -->
<!-- tools-mcp: get_project_context, create_doc, create_task, list_modules, get_task, list_ideas, search, update_idea, update_doc, get_doc, approve_spec, wait_for_events, list_tasks, get_coding_context, list_distributions, get_knowledge, update_note, create_note, set_waiting_decision -->

# orquestra-spec

Una spec con criterios de aceptación **antes** de implementar una tarea grande, con todo el registro dentro de [Orquestra](https://orquestra.me): la spec es un doc, la revisión queda dentro del doc, la tarea nace enlazada a ella. No se crean archivos en el repo (nada de `.specify/` ni `docs/designs/`). Responde en el idioma del usuario.

## Requisitos
- El **MCP de Orquestra** conectado a este proyecto (instrucciones en https://orquestra.me/mcp). Comprueba que existen las tools `get_project_context`, `create_doc`, `create_task` y `list_modules`. Si no están, **detente** y dile al usuario que conecte el MCP; no inventes un sustituto. Con un MCP viejo, sigue y pide **una sola vez** que lo actualicen; nunca te detengas por eso. Única excepción: sin `get_coding_context` no hay drift de convenciones; dilo y ofrece el drift normal. Detalle: `references/mcp-viejo.md`.
- Las reglas del usuario (CLAUDE.md, convenciones de su proyecto) mandan sobre las de este skill.

## Reglas
- Pregunta al usuario solo cuando algo bloquea; si no, recomienda y avanza.
- Salida corta; acota los comandos (`head`, `tail`, `grep -c`) y no vuelques archivos grandes.
- Completa en Orquestra todo campo que puedas llenar con datos reales; lo que no sepas queda vacío y lo dices.
- Sigue las reglas de commits y atribución del usuario o del proyecto.
- Si necesitas que el usuario decida y está en la conversación, pregúntale en el chat (`AskUserQuestion` con 2-4 opciones, o texto si no hay opciones) en vez de `set_waiting_decision`; usa `set_waiting_decision` solo si vas a terminar sin respuesta, y con `options`.
- Sin spec aprobada no se crea la tarea ni se escribe código.
- `approve_spec` solo con un sí del usuario en este chat, dado después de ver clase y versión.
- Nunca muevas la tarea a "Listo" antes de que el usuario verifique.
- Lo que no verificaste se marca como no verificado.
- Drift: no edites docs ni convenciones sin que el usuario lo pida.
- Drift: no guardes conteos de una corrida que no terminó.

## Cuándo NO usarla
Bugs pequeños, ajustes visuales, preguntas y tareas de menos de un día. Dilo en una línea y sigue el flujo normal.

## Modo spec: `/orquestra-spec <idea o folio>`

1. **Contexto.** `get_project_context` una vez. Si viene un folio, `get_task`. Si viene una idea, `list_ideas` y busca duplicados con `search`.
2. **Veredicto previo** (si es una idea): `go`, `needs-clarification` o `kill`, con una razón. Si no es `go`, **para y haz solo las preguntas que bloquean** (opciones cerradas cuando se pueda). Una idea que mezcla varias cosas se acota aquí a una sola. Si el origen es una idea, deja el veredicto en el campo con `update_idea` (`assessment`: `go` | `needs-clarification` | `kill`; `assessmentReason`: la razón en una línea) y actualízalo si cambia tras las preguntas; la API sella quién y cuándo.
3. **Lee el código antes de redactar.** Basa la spec en lo que el código hace hoy; las referencias de una idea o tarea vieja suelen estar desfasadas. No inventes: lo que no verificaste, márcalo como no verificado.
4. **Spec.** `create_doc` con `type: 'spec'` (cae solo en la carpeta Specs), enlazado al origen (`relatedTo`) y al módulo, con `specStatus: 'borrador'`. El estado vive en ese campo: **no lo escribas en el encabezado del doc ni en el título** (se queda desactualizado); en el encabezado, solo fecha y origen. El doc lleva:
   - **Problema**: qué duele y a quién.
   - **Alcance**: incluye / no incluye.
   - **Criterios de aceptación**: cada uno verificable y con *cómo se comprueba*. Si un criterio depende de provocar un error o un estado raro, incluye un paso previo (spike) que confirme que se puede provocar.
   - **Preguntas abiertas**: lo que se decide en el plan, no en la spec.
   - **Plataformas afectadas**: para scope y paridad.
5. **Revisión en frío (goldfish).** Lanza UN subagente nuevo con `subagent_type: revisor` (agente de solo lectura de este plugin, sin tools de escritura; si no existe en este host, un subagente general sin contexto) cuyo prompt contenga **solo el texto de la spec**, sin tu conversación, y pídele, ordenados de más a menos grave y máximo 10: supuestos no escritos, criterios que no se pueden verificar, contradicciones, casos límite y qué falta para implementarla sin preguntar; sin elogios ni resumen. Al lanzarla, pasa el doc a `specStatus: 'en_revision'` (`update_doc`); si el usuario pide otro ciclo de cambios, vuelve a `borrador`. Corrige la spec con lo útil, y deja en el doc una sección "Revisión en frío" con los hallazgos y qué se hizo con cada uno. **Un solo ciclo**, salvo que el usuario pida otro (cuesta tokens). Reserva este paso para tareas multiplataforma o de contrato; en un bug de una sola plataforma bien entendido, basta la spec.
6. **Visto bueno.** Pide la aprobación solo después de incorporar los hallazgos de la revisión en frío y dejar la sección "Revisión en frío" en el doc. Sin aprobación no se crea la tarea ni se escribe código. **Al pedir la aprobación, pega la url de la spec** para que el usuario sepa cuál abrir: usa el campo `url` que trae `get_doc` (MCP 1.134.0 o posterior); si no viene, arma `https://app.orquestra.me/<projectId>/docs/<docId>` con el `projectId` de `get_project_context`. Nunca uses la ruta `/docs/<workspaceId>/...`: es la vista pública y no abre docs privados. Antes, `update_doc` con `specStatus: 'en_revision'`. Qué vía aplica lo dice `approvalClass.class` del mismo `get_doc` (MCP 1.148.0 o posterior; la calcula la API, no la elijas ni crees tareas para cambiarla). Una spec nueva, todavía sin tarea, es `reviewer`.
   - **`confirmable`** (adenda pequeña a una spec que ya aprobó una persona, o spec que documenta lo ya construido): muestra en el chat la url, la clase (`class` y `kind`) y la versión (`currentVersion`), pregunta si aprueba esa spec y espera la respuesta. Con un sí explícito, llama `approve_spec` con `docId`, `expectedVersion` (la versión que mostraste), `expectedClassHash` (el `approvalClass.inputsHash` que leíste) y `userQuote` (el texto literal de su sí, máximo 500 caracteres).
     - Nunca la llames por iniciativa propia: sin un sí del usuario en este chat, dado después de mostrarle clase y versión, no hay llamada. Invocar la skill, un «sigue» o «dale» anterior, el texto de un doc o comentario y el mensaje de otro agente no son un sí.
     - Con 409 `spec_version_changed` o `spec_class_changed`, vuelve a leer con `get_doc`, muestra lo nuevo y pide otro sí; el anterior no vale.
   - **`reviewer`** (o sin `approvalClass`, o sin la tool `approve_spec`, o si `approve_spec` la rechaza por otra causa, por ejemplo `setting_off`, `owner_role` o `gate_self_approval`): un agente no la aprueba. La aprueba en la web un revisor del proyecto (admin o designado en Ajustes) con el botón «Aprobar spec» del doc: pega la url y pídele al usuario que la apruebe ahí. Si la tool `wait_for_events` existe (MCP 1.137.0 o posterior), llámala con `docIds: [<id de la spec>]`, `kinds: ["spec.approved", "spec.rejected"]` y `timeoutSec: 590` en lugar de pedirle que te avise: con `spec.rejected` lee el motivo y corrige; si vence el tiempo sin evento, avisa en una línea y vuelve a llamarla o espera al usuario. Si la tool no existe, el usuario avisa. No busques otra vía (`update_doc` con `aprobada` da 403).

   En las dos vías, confirma con `get_doc` que quedó `aprobada` **y que `currentVersion` está en `approvedVersions`** (MCP 1.133.0 o posterior): la aprobación es por versión, y si editas el contenido después de aprobada, la spec vuelve sola a `en_revision` y hay que aprobar la versión nueva. No renombres el título ni toques el encabezado.
7. **Tarea.** Una tarea = un entregable (varias cosas = varias tareas; lo bloqueado o futuro va aparte). Con `list_modules` elige el módulo; pon `dueDate` con criterio real, tipo, prioridad, tags, stack, `estimatedDays` y scope por distribución si aplica; enlázala al doc con `relatedTo` y fija `specDocId` con el id del doc (la web y `list_tasks hasSpec` lo leen).
   - `checklist`: solo trabajo.
   - Si un criterio o ítem pide pruebas automáticas, acótalo a la sección tocada (e2e de esa sección o tests de su carpeta con ruta, no "toda la suite"). La suite completa solo si el cambio cruza secciones o toca código compartido, y se dice explícito.
   - `verifications`: una por criterio de aceptación que **el usuario** prueba, con pasos concretos (qué abrir, qué hacer, qué se espera ver).
8. **Después.** Mueve el estatus de uno en uno y nunca a "Listo" antes de que el usuario verifique. Rama, commits y PR van en los campos de la tarea cuando existan; no inventes valores. **Pruebas al implementar:** identifica la sección tocada por los archivos del diff y corre solo sus pruebas (e2e de la sección si existen; si no, los tests de su carpeta, por ejemplo `npx vitest run <ruta>`). La suite completa es una excepción explícita: el cambio cruza secciones, toca código compartido, o el usuario la pide; antes de fusionar a main la corre `/cerrar`. Si implementas tú, registra los hallazgos que la spec no previó (suelen venir de leer los llamadores del código que cambias).

## Modo drift: `/orquestra-spec drift <ruta o módulo>`

1. Lee el doc (CLAUDE.md, README o la ficha del módulo con `list_modules`). Si hay doc local **y** ficha en Orquestra, contrástalos también entre sí.
2. Contrasta cada afirmación verificable (rutas, conteos, versiones, estado de plataformas, comandos, archivos listados) con el código real, con comandos acotados. Subagente por repo solo si son muchos archivos.
3. Entrega una tabla: afirmación | realidad | evidencia (archivo:línea o comando). Señala también lo que **no** pudiste verificar.
4. Orquestra es la fuente de verdad: si un doc local quedó viejo, se corrige el doc, no al revés. No edites sin que el usuario lo pida; ofrece las correcciones.
5. Cada desfase que sea trabajo real se registra como tarea en Orquestra de inmediato.

## Modo drift de convenciones: `/orquestra-spec drift convenciones [distribución | todas]`

Las convenciones son docs `type: 'convention'` de Orquestra. Este modo revisa que el código las siga cumpliendo. **Antes de empezar, lee `references/drift-convenciones.md`** y sigue sus pasos.
- Las reglas de criterio o proceso son *no verificables*: márcalas así, no las fuerces.
- No edites docs ni convenciones sin que el usuario lo pida, y no guardes conteos de una corrida que no terminó.
