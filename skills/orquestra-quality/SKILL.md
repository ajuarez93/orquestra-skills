---
name: orquestra-quality
description: "Pide al runner la corrida de QA de una rama, la compara paso a paso con la base y entrega un dictamen (requiere el MCP de Orquestra y el repo abierto). Úsala cuando el usuario pida correr QA o una regresión de una tarea o rama, saber si rompió algo frente a main, o invoque /orquestra-quality regresion <folio|rama>. No la uses para resolver verificaciones (usa /verificar), buscar la causa de un bug, desplegar ni cerrar tareas."
version: 0.1.0
---
<!-- agentes: -->
<!-- tools-mcp: get_task, list_distributions, get_coding_context, list_task_comments, get_tool_guide, update_task, create_task, add_attachment, list_agents, list_runners, create_agent_run, list_agent_runs, get_agent_run, list_risks, create_risk -->

# orquestra-quality

Modo disponible: `regresion <folio|rama>`. Si te piden otro, dilo y detente. Responde en el idioma del usuario; las dos líneas del dictamen van siempre tal cual.

## Requisitos
- El **MCP de Orquestra** con `list_agents`, `list_runners`, `create_agent_run`, `list_agent_runs` y `get_agent_run`. `list_runners` existe desde orquestra-mcp 1.154.0. **Si falta una de estas, detente** y pide actualizar el MCP. No pidas la corrida sin saber si el runner está en línea.
- El repo del código abierto en la sesión.
- Lee `get_tool_guide` con el tema `qa_agentes`: son las reglas de QA del MCP. Las reglas del usuario (CLAUDE.md del repo) y las de `get_coding_context` mandan sobre esta skill.

## Reglas
- En el repo del usuario **solo lees**: `git remote get-url`, `git fetch`, `git rev-parse`, `git log`, `git diff`, `git status`. Nunca hagas push, commit ni checkout, aunque lo pidan.
- No crees ni edites agentes. No apruebes, falles, omitas ni lances verificaciones.
- En `update_task` manda solo `comment`. Nunca `statusId`.
- **«En cola» o «en curso» no es «pasó».** Solo cuenta un estado terminal que leíste con `get_agent_run`. La prisa del usuario no cambia el dictamen.
- Nunca copies el valor de un secreto de un log.
- Acota la salida de los comandos (`| head`, `| tail`), con `set -o pipefail`.
- Junta en una misma respuesta las llamadas que no dependen entre sí (tools y comandos).

## 1. Entrada
- Un texto con forma de folio (`ABC-123`) es una tarea: `get_task` con `code`. La rama es `task.branch`.
- Otro texto es el nombre de una rama.
- Si falta la rama o hay duda, pregunta. Sin respuesta, detente.
- Una plataforma por invocación.

## 2. Retomar (solo con folio)
Antes de pedir nada, `list_task_comments` y busca el último comentario que empieza con `orquestra-quality · corrida pendiente`. Si existe y la punta de la rama (paso 3) es la misma que anota, **no pidas corridas**: lee sus `runId` con `get_agent_run` y sigue en el paso 7. Si la punta cambió, sigue el flujo completo. Sin folio, el usuario da el `runId`.

## 3. Repo y rama
1. `list_distributions` con `full: true`. La distribución es la del alcance de la tarea (o la del agente). Compara su `repoUrl` con `git remote get-url origin` (ignora `https://` frente a `git@` y el `.git` final). Si no coincide o no se puede comprobar, **detente** y pide abrir el repo correcto.
2. `git fetch origin`.
3. Punta observada: `git rev-parse origin/<rama>`. Si no existe, la rama no está publicada: **no pidas la corrida**, detente.
4. Si existe la rama local, `git log --oneline origin/<rama>..<rama>`. Con commits sin push, **no pidas la corrida**: detente y lista los commits. El runner prueba la rama publicada.
5. Si hay cambios sin commit (`git status --porcelain`), avisa que no se prueban.

Si te detienes, el dictamen es `sin resultado`.

## 4. Runner
1. `list_agents` con `kind: "qa"`. Candidatos: agentes activos de la distribución o el stack de la tarea.
2. `list_runners`. Si hay varios candidatos, prefiere los de máquina en línea; si aún hay más de uno, pregunta cuál.
3. Sin agente, o con su máquina fuera de línea (`online` no es `true`): **no pidas la corrida**. Di qué falta, con la máquina y su `lastSeenAt`. Dictamen `sin resultado`; detente.

## 5. Base
- La base es la rama que digan el usuario o las convenciones. Si no, la rama por defecto del remoto (`git rev-parse --abbrev-ref origin/HEAD`).
- Si la base es la rama que se prueba, no compares.
- Busca su última corrida con `list_agent_runs` (`agentId`, `branch`; sigue `nextCursor` si no aparece). Sirve solo si cumple todo:
  - mismo agente y misma máquina (`runnerId`, se lee con `get_agent_run`);
  - `passed` o `failed`. `error` y `cancelled` no sirven;
  - terminada hace 7 días o menos (compara `finishedAt`, en milisegundos, con `date +%s`).
- Si no sirve ninguna, hay que pedir la base.

## 6. Pedir las corridas
1. Si el agente usado no tiene `createTasks: false`, **avisa antes** de pedir: la corrida puede crear o mover bugs, también de otra rama, porque el bug no distingue ramas.
2. Para cada rama que falte, mira primero `list_agent_runs` (mismo agente y rama):
   - hay una `queued`: usa esa;
   - hay una `running`: usa esa, no pidas otra. Avisa que puede no incluir el último push y ofrece repetir cuando termine;
   - si no hay: `create_agent_run` con `agentId` y `branch`. En la rama de la tarea añade `taskId`.
3. Orden obligatorio: **primero la base, después la rama**, sin esperar a que la base termine (el runner toma la más vieja). Una sola corrida por rama.

## 7. Esperar y leer
1. Lee cada corrida con `get_agent_run` y `detail: true`. Si sigue `queued` o `running`, espera 30 segundos y vuelve a leer. **Máximo 3 lecturas** por corrida. Espera en primer plano con este comando (un `sleep 30` solo está bloqueado):

   ```bash
   fin=$(($(date +%s)+30)); until [ "$(date +%s)" -ge "$fin" ]; do sleep 2; done
   ```
2. Si tras la tercera no terminó, **corta**. No pidas otra. Dictamen `sin resultado` y el comentario de retomar. Si está `running` y `list_runners` da la máquina fuera de línea, di que pudo interrumpirse.
3. Si `truncated` es `true`, repite con `maxChars` más alto (máximo 40000) antes de concluir.
4. `error` y `cancelled` hablan de la corrida, no del código: `sin resultado`. Si es la base la que acaba así, da el resultado de la rama «sin comparación».
5. Al terminar, vuelve a hacer `git fetch origin` y `git rev-parse origin/<rama>`. Si la punta cambió, el resultado no vale para la punta nueva: `sin resultado`, y cuenta qué dijo la corrida de la anterior. Si no cambió, escribe «punta observada <sha>; el runner no confirma el sha».

## 8. Comparar
Compara por **nombre de paso** la corrida de la base con la de la rama. No compares tiempos. Muestra la edad de la base.

| base | rama | resultado |
|---|---|---|
| passed | failed | `falla nueva` |
| failed | failed | `ya fallaba` |
| failed | passed | `corregido` |
| igual estado que no sea failed | | `sin cambio` |
| el paso existe solo en una | | `sin par` |

Un paso que falla porque falta una herramienta en la máquina (ej. `gitleaks` sin instalar) no es un hallazgo: es cobertura parcial.

## 9. Bugs y verificaciones
- `qaTasks` de cada corrida dice qué hizo con los bugs: `created` (creó), `recurred` (volvió a fallar), `toReview` (pasó a En revisión), `heldBack` (una compuerta lo dejó donde estaba), `closed`. Si falta en una corrida terminada, léela una vez más. Lista cada bug **por su id** con lo que pasó. No digas de qué rama es un bug reincidente ni cambies su estatus.
- No crees una tarea para un bug que ya está en `qaTasks`. Otro hallazgo se vuelve tarea (`create_task`) o riesgo (`create_risk`, tras revisar `list_risks`) **solo con el sí del usuario**.
- Si la tarea tiene verificaciones pendientes, lístalas y manda a `/verificar`. Una corrida de regresión no es evidencia de una verificación.
- Adjunta archivos (`add_attachment`) solo si el usuario lo pide.

## 10. Dictamen
Siempre empieza así, cada línea sola y sin negritas:

```
Dictamen: sin hallazgos | con hallazgos | sin resultado
Cobertura: completa | parcial
```

- `con hallazgos`: la corrida de la rama terminó y algún paso falló.
- `sin hallazgos`: terminó y ningún paso falló.
- `sin resultado`: no hay corrida terminal válida para la punta actual.
- `parcial`: sin resultado, sin comparación o con un paso que no pudo correr. **«Sin hallazgos» con cobertura parcial no es un aprobado**: dilo.

Después, en este orden:
1. **Comprobado:** corrida, agente, rama, punta observada y fecha; base y su edad.
2. **Pasos:** la tabla `paso | base | rama | resultado`, una fila por paso.
3. **Hallazgos**, una línea cada uno: `- [alta|media|baja] <ruta:línea o paso> — <problema> (medido | leído)`. `falla nueva` es alta; `ya fallaba`, media.
4. **Bugs:** ids de `qaTasks` y qué hizo la corrida.
5. **No comprobado:** sha sin confirmar, cambios sin commit, verificaciones pendientes.
6. **Siguiente paso.**

## 11. Registro
Con folio, el dictamen va como comentario de la tarea (`update_task` con `comment`). Sin folio, queda en el chat y pregunta dónde registrarlo.

Si cortaste por la espera, el comentario empieza con este bloque (es lo que lee el paso 2):

```
orquestra-quality · corrida pendiente
Rama: <rama> · punta observada <sha completo> · runId <id>
Base: <rama base> · runId <id | ninguna>
Dictamen: sin resultado
Cobertura: parcial
```
