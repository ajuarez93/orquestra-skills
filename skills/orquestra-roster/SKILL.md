---
name: orquestra-roster
description: "Muestra el roster de agentes por rol y modelo de Orquestra con su cadena de relevo (requiere el MCP de Orquestra). Úsala cuando el usuario pregunte qué modelo usar para orquestar, planear, revisar o construir, o invoque /orquestra-roster. Detecta el modelo actual y avisa si no es el recomendado para orquestar."
version: 0.1.0
---

# orquestra-roster

Dice qué agente y qué modelo conviene para cada rol (orquestador, planeador, revisor, constructor, ayudante, vigía), cuál es el relevo si el modelo no está disponible y cómo cambiar de modelo en este host. Responde en el idioma del usuario.

## Requisitos
- El **MCP de Orquestra** conectado (instrucciones en https://orquestra.me/mcp), con la tool `get_tool_guide`. Si no está, **detente** y dilo; no inventes un roster.

## Pasos

1. **Modelo actual.** Tómalo de la línea "You are powered by the model named …" del contexto (en Claude Code). Usa el id exacto que trae (por ejemplo `claude-sonnet-5-5`). Si no la encuentras, pregunta al usuario qué modelo usa; no lo adivines.
2. **Guía.** Llama `get_tool_guide` con `topic: 'orquestacion'` y, si conoces el modelo, `model: '<id>'` (y `host: 'claude-code'` si el MCP no lo infiere). Si el MCP responde que el tema no existe, usa el roster de abajo y avisa una sola vez, en una línea, que hay que actualizar el MCP (instrucciones en https://orquestra.me/mcp).
3. **Muestra** la tabla del roster, las señales de relevo y cómo cambiar de modelo, tal como las devuelve la guía (o el roster de abajo). Añade una línea con el modelo actual detectado.
4. **Advertencia.** Si el modelo actual no es `claude-fable-5-1` (el recomendado para orquestar), agrega al final, con el id actual y literal:

   > Estás orquestando con <modelo actual>; el recomendado es claude-fable-5-1 (relevo: claude-opus-5-5). Para cambiar: /relevo y luego /model

   Con `claude-fable-5-1` no muestres advertencia. Si el modelo actual es de otra familia o host, muestra el mismo texto y no cambies nada por tu cuenta.

## Roster embebido (Claude Code)

| Rol | Modelo | Esfuerzo | Relevo 1 | Relevo 2 |
|---|---|---|---|---|
| Orquestador (sesión principal) | claude-fable-5-1 | medio | claude-opus-5-5 | claude-sonnet-5-5, esfuerzo alto |
| Planeador (specs, diseño de contrato) | claude-opus-5-5 | alto | claude-fable-5-1 | claude-sonnet-5-5, esfuerzo xhigh |
| Revisor (revisión en frío de spec y código) | claude-opus-5-5 | alto | claude-fable-5-1 | claude-sonnet-5-5, esfuerzo alto |
| Constructor (implementa tareas acotadas) | claude-sonnet-5-5 | medio | claude-opus-5-5, esfuerzo medio | ninguno |
| Ayudante (búsquedas, resúmenes, checklist) | claude-haiku-5-5 | bajo | claude-sonnet-5-5, esfuerzo bajo | ninguno |
| Vigía (solo lectura: estancadas, decisiones pendientes, recuento de hallazgos) | claude-haiku-5-5 | bajo | claude-sonnet-5-5, esfuerzo bajo | ninguno |

Los subagentes `planeador`, `revisor`, `constructor`, `ayudante` y `vigia` vienen en este plugin (`agents/`) y fijan su modelo en el frontmatter. El orquestador es la sesión principal, no un subagente.

**Señales para pasar al relevo** (las observa el orquestador o la persona): el modelo no aparece en `/model` o el host dice que no está disponible; error de límite de uso o sobrecarga dos veces seguidas; respuesta rechazada por seguridad en una tarea legítima; el plan de la cuenta no incluye el modelo. Antes de cambiar el orquestador, corre `/relevo` para dejar el estado en la tarea.

**Cambiar de modelo:** `/model` en la sesión; o `claude --model <id>` al abrirla.

**Otros hosts o host desconocido:** mismos roles y niveles (frontera, alto, medio, económico), sin nombres de modelo; el orquestador abre una sesión por rol y pega el brief. Confirma los nombres de modelo del host con su fuente oficial.

## Reglas
- Cualquier rol que tome una tarea registra su sesión: al tomar una tarea, registra tu sesión (ver /relevo, "Registrar la sesión").
- Salida corta: tabla, señales y la advertencia si aplica; sin explicaciones extra.
- No cambies de modelo ni lances relevos por tu cuenta; solo indica qué hacer.
