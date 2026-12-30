---
name: orquestra-roster
description: "Muestra el roster de agentes por rol y modelo de Orquestra con su cadena de relevo y qué agente o skill usar en cada paso del trabajo (requiere el MCP de Orquestra). Úsala cuando el usuario pregunte qué modelo usar para orquestar, planear, revisar o construir, pregunte qué agente o skill toca en un paso, o invoque /orquestra-roster. Detecta el modelo actual y avisa si no es el recomendado para orquestar."
version: 0.2.2
---
<!-- agentes: planeador, revisor, constructor, investigador-ux, disenador-ux, revisor-ux, ayudante, vigia -->
<!-- tools-mcp: get_tool_guide, get_project_context, create_task, mark_deployed, set_task_presence -->

# orquestra-roster

Dice qué agente y qué modelo conviene para cada rol (orquestador, planeador, revisor, constructor, ayudante, vigía), cuál es el relevo si el modelo no está disponible y cómo cambiar de modelo en este host. También dice qué agente o skill usar en cada paso del trabajo. Responde en el idioma del usuario.

## Requisitos
- El **MCP de Orquestra** conectado (instrucciones en https://orquestra.me/mcp), con la tool `get_tool_guide`. Si no está, **detente** y dilo; no inventes un roster.

## Qué no hace el orquestador
- No escribe código de tarea: lo hace el constructor.
- No fusiona ni despliega a mano si `/cerrar` cubre el caso.
- No usa un agente genérico donde hay un rol.
- No deja que quien diseñó o construyó una pantalla la revise: eso va con el revisor de UX.
- No marca verificaciones por su cuenta ni pasa tareas a «Listo».
- No usa `waiveVerifications`, `skipScopeGate`, `completeChecklist` ni `notApplicable` sin el sí de la persona.

**Excepción:** un incidente en producción se arregla primero y se registra después, con prueba de regresión.

## Reglas
- Cualquier rol que tome una tarea registra su sesión: al tomar una tarea, registra tu sesión (ver /relevo, "Registrar la sesión").
- Salida corta: tabla de roles, señales, tabla de pasos, lo que no hace el orquestador y la advertencia si aplica; sin explicaciones extra.
- No cambies de modelo ni lances relevos por tu cuenta; solo indica qué hacer.
- Un rechazo por seguridad no es motivo para cambiar de modelo.

## Pasos

1. **Modelo actual.** Tómalo de la línea "You are powered by the model named …" del contexto (en Claude Code). Usa el id exacto que trae (por ejemplo `claude-sonnet-5-6`). Si no la encuentras, pregunta al usuario qué modelo usa; no lo adivines.
2. **Guía.** Llama `get_tool_guide` con `topic: 'orquestacion'` y, si conoces el modelo, `model: '<id>'` (y `host: 'claude-code'` si el MCP no lo infiere). Si el MCP responde que el tema no existe, usa el roster de abajo y avisa una sola vez, en una línea, que hay que actualizar el MCP (instrucciones en https://orquestra.me/mcp).
3. **Muestra** la tabla del roster, las señales de relevo y cómo cambiar de modelo, tal como las devuelve la guía (o el roster de abajo). Si la guía nombra modelos de una generación anterior a los de la tabla de abajo (MCP sin actualizar), usa la tabla y la advertencia de esta skill y dilo en una línea. Debajo, muestra siempre «Qué usar en cada paso» y «Qué no hace el orquestador». Añade una línea con el modelo actual detectado.
4. **Advertencia.** Si el modelo actual no es `claude-fable-5-2` (el recomendado para orquestar), agrega al final, con el id actual y literal:

   > Estás orquestando con <modelo actual>; el recomendado es claude-fable-5-2 (relevo: claude-opus-5-6). Para cambiar: /relevo y luego /model

   Con `claude-fable-5-2` no muestres advertencia. Si el modelo actual es de otra familia o host, muestra el mismo texto y no cambies nada por tu cuenta.

## Roster embebido (Claude Code)

| Rol | Modelo | Esfuerzo | Relevo 1 | Relevo 2 |
|---|---|---|---|---|
| Orquestador (sesión principal) | claude-fable-5-2 | medio | claude-opus-5-6 | claude-sonnet-5-6, esfuerzo alto |
| Planeador (specs, diseño de contrato) | claude-opus-5-6 | alto | claude-fable-5-2 | claude-sonnet-5-6, esfuerzo xhigh |
| Revisor (revisión en frío de spec y código) | claude-opus-5-6 | alto | claude-fable-5-2 | claude-sonnet-5-6, esfuerzo alto |
| Constructor (implementa tareas acotadas) | claude-sonnet-5-6 | medio | claude-opus-5-6, esfuerzo medio | ninguno |
| Investigador de UX (perfil de UX, hipótesis contra entrevistas) | claude-opus-5-6 | alto | claude-fable-5-2 | claude-sonnet-5-6, esfuerzo alto |
| Diseñador de UX (propuesta de pantalla antes de construir) | claude-opus-5-6 | alto | claude-fable-5-2 | claude-sonnet-5-6, esfuerzo alto |
| Revisor de UX (usa la app sin contexto; usabilidad y accesibilidad) | claude-sonnet-5-6 | medio | claude-opus-5-6, esfuerzo medio | ninguno |
| Ayudante (búsquedas, resúmenes, checklist) | claude-haiku-5-5 | bajo | claude-sonnet-5-6, esfuerzo bajo | ninguno |
| Vigía (solo lectura: estancadas, decisiones pendientes, recuento de hallazgos) | claude-haiku-5-5 | bajo | claude-sonnet-5-6, esfuerzo bajo | ninguno |

Los subagentes `planeador`, `revisor`, `constructor`, `investigador-ux`, `disenador-ux`, `revisor-ux`, `ayudante` y `vigia` vienen en este plugin (`agents/`) y fijan su modelo en el frontmatter con un alias (`opus`, `sonnet`, `haiku`). El orquestador es la sesión principal, no un subagente.

**Por qué estos modelos**
- Planeador y revisor usan el modelo alto: una spec mala cuesta más que los tokens que ahorra, y son pocas llamadas.
- El constructor usa el modelo medio: es el grueso del gasto.
- Para gastar menos, baja planeador y revisor al modelo medio con esfuerzo alto. A cambio habrá más hallazgos tardíos.

**Señales para pasar al relevo** (las observa el orquestador o la persona): el modelo no aparece en `/model` o el host dice que no está disponible; error de límite de uso o sobrecarga dos veces seguidas; el plan de la cuenta no incluye el modelo. Un rechazo por seguridad **no** es señal de relevo: no cambies de modelo para pasarlo. Detente, di al usuario qué se rechazó y reformula la petición o espera su decisión. Antes de cambiar el orquestador, corre `/relevo` para dejar el estado en la tarea.

**Cambiar de modelo:** `/model` en la sesión; o `claude --model <id>` al abrirla.

**Otros hosts o host desconocido:** mismos roles y niveles (frontera, alto, medio, económico), sin nombres de modelo; el orquestador abre una sesión por rol y pega el brief. Confirma los nombres de modelo del host con su fuente oficial.

## Qué usar en cada paso

| Paso | Quién lo hace | Cómo se invoca | Qué entrega |
|---|---|---|---|
| 1. Empezar sesión | Orquestador | `get_project_context` (una vez) | Contexto del proyecto: lo pendiente, lo estancado y lo que espera aprobación |
| 2. Idea o tarea grande (más de un día, multiplataforma, o que toca API, reglas de acceso o esquema) | Planeador y revisor | `/orquestra-spec <idea o folio>` | Spec como doc, revisión en frío y, con tu visto bueno, la tarea con checklist y verificaciones |
| 3. Tarea chica o bug | Orquestador | `create_task` con «Problema» y «Criterios», o «Cómo se reproduce» y «Causa» | Tarea lista para construir, con un solo entregable |
| Pantalla nueva o cambio de estructura (antes de construir) | Diseñador de UX | `/orquestra-ux disenar <folio>`; sin perfil de UX, primero `/orquestra-ux perfil` (investigador de UX) | Doc de diseño con estados, textos y criterios; con tu visto bueno pasa al constructor |
| 4. Construir | Constructor | Subagente `constructor`: un worktree y una rama por tarea. Si tú ya marcaste la tarea (En progreso o `set_task_presence`), pon en el brief "Presencia del orquestador: <nombre en `activeAgents`>"; sin esa línea el constructor la toma como ocupada por otro y se detiene. En paralelo, solo lo que propone `parallelizable` y con tu visto bueno | Commit ligado a la tarea, pruebas corridas, changelog y verificaciones registradas; sin push ni PR |
| Cambio de frontend construido (antes de En revisión) | Revisor de UX | `/orquestra-ux revisar <folio>` | Hallazgos de uso real y las verificaciones para la persona |
| 5. Paridad móvil (web con commit) | Orquestador; un subagente por app si construye | `/paridad <folio>`, con `--construir` para construirlas | Tareas hermanas de iOS y Android con archivos equivalentes, checklist y verificación en dispositivo físico |
| 6. Desplegar y registrar | Orquestador | `/cerrar <folio>`; builds de tienda con `/publicar` (plugin aparte `publicar@claude-skills`) | Fusión a main, despliegue confirmado en vivo, `mark_deployed`, changelog y tarea En revisión |
| 7. Probar | La persona, guiada por el orquestador | `/verificar [folio]` | Resultado de cada verificación y un bug por cada fallida. Nunca aprueba sin tu respuesta |
| 8. Pausar o cambiar de modelo | Orquestador | `/relevo <folio>`; para seguir, `/relevo retomar <folio>` | Comentario corto en la tarea con estado y siguiente paso |
| Ver qué está estancado (en cualquier momento) | Vigía | Subagente `vigia` | Una línea por tarea estancada o en espera de decisión; solo lee |

`/vigia` es otra cosa: instala en la Mac el proceso que despierta a la sesión cuando llega un evento de la web (`instalar`, `estado`, `quitar`).

Las búsquedas, resúmenes y marcas de checklist van con el subagente `ayudante`.
