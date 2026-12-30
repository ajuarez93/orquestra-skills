---
name: orquestra-ux
description: "Experiencia de usuario como convención del proyecto en Orquestra (requiere su MCP). Úsala cuando el usuario hable de UX, usabilidad, accesibilidad, WCAG, usuario objetivo, lenguaje de la interfaz o revisión de pantallas, o invoque /orquestra-ux. Modos: `perfil` define para quién es la app; `auditar` la usa como persona nueva y entrega hallazgos con evidencia; `disenar <folio>` propone una pantalla; `revisar <folio>` revisa un cambio de interfaz; `contrastar` cruza hipótesis con entrevistas. No la uses para colores o medidas a mano (orquestra-tokens) ni para código sin interfaz."
version: 0.2.0
---
<!-- agentes: investigador-ux, disenador-ux, revisor-ux, constructor -->
<!-- tools-mcp: get_coding_context, create_doc, list_distributions, create_task, add_verification, create_note, search, get_project_context, list_modules, get_task, list_activities, list_design_components, list_design_nav, update_doc, get_doc, update_note, list_notes, list_design_tokens, get_design_status, get_design_flow, list_design_apps, add_design_screenshot, add_attachment, get_pagespeed, measure_pagespeed -->

# orquestra-ux

**Regla fija: una función no está terminada porque funciona; está terminada cuando la persona para quien se hizo la entiende y la usa sin ayuda.** Este skill reemplaza el prompt largo de UX que se pega en cada proyecto: guarda para quién es la app en [Orquestra](https://orquestra.me), audita lo que ya existe con ojos nuevos y revisa cada cambio de interfaz contra ese perfil. Responde en el idioma del usuario.

## Requisitos
- El **MCP de Orquestra** conectado al proyecto (instrucciones en https://orquestra.me/mcp) con `get_coding_context`, `create_doc`, `list_distributions`, `create_task`, `add_verification`, `create_note` y `search`. Si no están, ve a «Si el MCP es viejo».
- Para `auditar` y `revisar`: una forma de **usar la app de verdad** (navegador, simulador o emulador) y un **usuario de prueba con datos**. Nunca uses la cuenta real del usuario ni datos de clientes; si no hay usuario de prueba, pídelo.
- Las reglas del usuario (CLAUDE.md, convenciones del proyecto) mandan sobre las de este skill.

## Cuándo NO usarla
Código sin interfaz, colores y medidas escritos a mano (`/orquestra-tokens`), textos de marketing y fichas de tienda (`/orquestra-marca`), y cambios de una línea. Dilo en una línea y sigue el flujo normal.

## Cómo llega sola a los agentes
El perfil de UX es un doc `type: convention` de Orquestra con `appliesTo` en las distribuciones de frontend. Orquestra entrega las convenciones con `get_coding_context` cuando una tarea pasa a En progreso y al crear su rama. Por eso, después de `perfil`, quien construya o revise interfaz recibe las reglas sin que nadie las pegue. `get_coding_context` tiene un tope de caracteres (6000 por defecto): **el perfil no pasa de 2500 caracteres**; el detalle va en un doc aparte enlazado.

## Quién hace cada parte
Cuatro papeles permanentes, cada uno con su agente del plugin (`agents/`). La sesión principal reparte y pide los vistos buenos; no hace el trabajo de un papel si su agente está disponible.

| Papel | Agente | Modo | Entrega |
|---|---|---|---|
| Investigación (UX Researcher) | `investigador-ux` | `perfil`, `contrastar` | Perfil de UX y tabla de hipótesis contra entrevistas |
| Diseño (UI/UX Designer) | `disenador-ux` | `disenar` | Propuesta de pantalla antes de construir |
| Frontend (Frontend Engineer) | `constructor` | (construye la tarea) | El cambio, con el perfil como criterio de aceptación |
| Calidad (UX Quality Reviewer) | `revisor-ux` | `auditar`, `revisar` | Hallazgos de uso real, sin conocer el proyecto |

Quien diseña o construye una pantalla no la revisa: la revisión siempre va con `revisor-ux` en un contexto nuevo. Si los agentes no están instalados, lanza un subagente genérico con el mismo brief y dilo una vez.

## Modo perfil: `/orquestra-ux perfil`

Define para quién es la app. Sin perfil, `auditar` y `revisar` no tienen contra qué medir.

1. **Busca uno existente.** `get_coding_context` con `q: "UX"` y `search` (`types: ["doc"]`) por `Perfil de UX`. Si existe, muéstralo y pregunta qué cambia; no crees otro.
2. **Propón antes de preguntar.** Lanza `investigador-ux` para el borrador (o hazlo tú si el proyecto es chico): lee `get_project_context` (descripción, plataformas) y los docs que hablen de usuarios. Con eso llena un borrador de `references/perfil-plantilla.md`. Lo que no esté escrito en el proyecto **no se inventa**: queda como pregunta.
3. **Pregunta lo que falta**, en una sola ronda y con opciones cuando las haya:
   - Usuario principal: qué puesto tiene, qué decide con la app y qué **no** sabe (el conocimiento que no se le puede exigir).
   - Usuario secundario: quién necesita el detalle avanzado.
   - Las 5 a 7 preguntas que la app le debe responder rápido («¿qué está pasando?», «¿me afecta?», «¿qué reviso ahora?»).
   - Dispositivo principal y dispositivo de consulta rápida.
   - Productos de referencia y **qué principio** se toma de cada uno. No se copian interfaces.
   - Palabras internas (nombres de tablas, modelos, procesos) que no deben aparecer en la interfaz, con el término que sí entiende el usuario.
4. **Marca el origen de cada afirmación** sobre el usuario: `(confirmado: <fuente>)` si sale de una entrevista o dato registrado; `(hipótesis)` si la dijo el equipo. `contrastar` trabaja sobre las hipótesis.
5. **Visto bueno y guardado.** Muestra el perfil y espera la aprobación. Con ella, `create_doc`: título `Perfil de UX – <proyecto>`, `type: "convention"`, `appliesTo.distributionIds` con las distribuciones de frontend de `list_distributions` (web, iOS, Android; no API ni infraestructura), `reviewIntervalDays: 90` y `moduleId` si hay un módulo de diseño. Pega al usuario la URL del doc.
6. **Comprueba que llega.** `get_coding_context` con una de esas distribuciones debe devolver el perfil en `conventions` y no en `truncated`. Si sale truncado, recórtalo.

Los principios generales (jerarquía, estados, accesibilidad, divulgación progresiva) están en `references/principios.md` y **no se copian al perfil**: el perfil lleva solo lo propio del proyecto y la línea de criterios de aceptación de la plantilla.

## Modo auditar: `/orquestra-ux auditar [web|ios|android|<url>]`

Diagnóstico: no edites código ni rediseñes. Sin argumento, pregunta la plataforma.

### Reglas que no se rompen (`auditar` y `revisar`)
- **`bloquea` exige `medido`.** Antes de entregar, repite tú los pasos de cada `bloquea` en la app. Si no se reproduce, pasa a `hipótesis` y `estorba`, con la nota `posible bloqueo, no reproducido`; no crea tarea salvo que el usuario la pida.
- **Todo `bloquea` aprobado lleva su captura adjunta** (en `revisar`, todo `bloquea`). Si no se logra, escribe `captura no adjunta: <motivo>` y declara el informe incompleto.
- **En `auditar`, nada se escribe en Orquestra antes del visto bueno.** Única excepción: `measure_pagespeed`, con aviso previo al usuario.
- **Nunca captures datos de clientes. No entres con otra cuenta** que la de prueba.

Cómo se marca la evidencia, se toma la captura y se compara el rendimiento está en `references/principios.md` («Evidencia», «Captura», «Rendimiento»). Léelo antes de empezar.

1. **Perfil.** Léelo con `get_coding_context`. Si no existe, **detente** y propón `perfil`: sin perfil no lances agentes, no midas y no escribas.
2. **Inventario de pantallas.** `list_design_apps` (con varias apps y más de una en la plataforma, pregunta cuál, salvo que el usuario ya la nombrara), `get_design_status` y `list_design_nav`, contra las rutas del repo. Aplica «Inventario» de `references/principios.md`. Entrega la lista, cuántas son y de dónde salió; si no hay nodos ni repo, dice `inventario parcial`.
3. **Rendimiento (solo web).** Sigue «Rendimiento» de `references/principios.md`: `list_distributions` (`full: true`) para la distribución cuyo dominio coincide con la URL auditada, `get_pagespeed` y, si no hay medición o tiene más de 7 días, aviso al usuario y `measure_pagespeed`. La auditoría sigue mientras mide.
4. **Agente independiente.** Lanza `revisor-ux` (un contexto nuevo, **sin información del proyecto**) con el brief de `references/principios.md` («Brief del auditor»). El brief lleva solo: el papel del usuario principal en una frase, cómo entrar (URL o app, y el usuario de prueba), el dispositivo y las preguntas del perfil como encargos («averigua qué está pasando hoy y si te afecta»). **No le expliques la app, no le des el inventario ni el código**: encontrar las pantallas es parte de lo que se mide. Si el inventario pasa de 12 pantallas, reparte los encargos entre varios agentes.
   - Web: navegador en una pestaña nueva. Para el ancho móvil usa emulación o un marco de 390 px; no cambies el tamaño de la ventana del usuario.
   - iOS y Android: simulador o emulador. Lo visto ahí **no cuenta como verificado en dispositivo**; dilo. `revisor-ux` no tiene shell: usa computer use si el host lo tiene y, si no, quien orquesta toma las capturas del simulador o emulador y las pasa en el brief.
   - App con sesión y sin usuario de prueba: pídelo. Sin él, audita solo las pantallas públicas; el resto es lectura de código (`hipótesis`).
   - Si no hay forma de usar la app, haz lectura de código pantalla por pantalla y marca todo el informe como `lectura de código, no uso real`.
5. **Segunda pasada, con contexto.** Recorre tú las pantallas del inventario que el agente no alcanzó y aplica la lista por pantalla de `references/principios.md`: estados de carga, error, sin datos y éxito; accesibilidad; consistencia con `list_design_components`; palabras internas del perfil que aparecen en la interfaz (`grep` acotado sobre los textos).
6. **Clasifica cada hallazgo** con una fila: `pantalla o URL | dispositivo | hallazgo | categoría | impacto | gravedad | esfuerzo | tipo | evidencia`. Ningún campo queda vacío.
   | Campo | Valores |
   |---|---|
   | Categoría | confuso, jerga, navegación, pasos de más, difícil de encontrar, inconsistencia, sin contexto, simplificable, accesibilidad, contradice lo esperado, rendimiento |
   | Impacto | alto: impide responder una pregunta del perfil al usuario principal; medio: la retrasa o afecta solo al secundario; bajo: no cambia la decisión |
   | Gravedad | bloquea (no puede seguir), estorba (sigue con esfuerzo o error), cosmético |
   | Esfuerzo | S: menos de medio día; M: hasta 2 días; L: más, o toca varias pantallas o datos |
   | Tipo | medido: se observó en la app o lo dio una herramienta; hipótesis: se infirió |
   | Evidencia | captura, ruta o `archivo:línea`, y qué hizo el agente cuando se trabó |
7. **Reproduce cada `bloquea`** y guarda su captura en un archivo temporal fuera del repo.
8. **Entrega el diagnóstico**: los 10 hallazgos de mayor impacto y gravedad, el conteo por categoría y por pantalla, y las recomendaciones en orden (primero alto impacto con esfuerzo S). Marca aparte lo que propone **quitar** algo: ninguna función útil se elimina sin decisión del usuario. **Detente aquí y pide el visto bueno.**
9. **Registra en Orquestra** (con el visto bueno):
   - Nota `UX: auditoría – <plataforma> – AAAA-MM-DD` (`create_note`) con la tabla completa y los conteos. Sirve para comparar la siguiente auditoría.
   - **Sin backlog paralelo.** Por cada hallazgo aprobado, `search` primero: si ya hay una tarea abierta, agrégale el hallazgo; si no, `create_task` en el módulo de esa pantalla, con `dueDate` real, tag `ux`, `relatedTo` la nota, alcance por distribución y una verificación con los pasos para comprobarlo. Una tarea = un entregable; varios hallazgos de la misma pantalla y el mismo arreglo van juntos, los demás aparte.
   - Capturas, solo de los hallazgos aprobados: al nodo de la pantalla con `add_design_screenshot`; si no hay nodo o está lleno, a la nota con `add_attachment`.
   - Los hallazgos de color, radio o espaciado a mano no van aquí: `/orquestra-tokens auditar`.

## Modo disenar: `/orquestra-ux disenar <folio>`

Para una tarea que crea una pantalla o cambia su estructura. Va **antes** de construir. No aplica a un ajuste de texto o de estilo.

1. `get_task`. Si la tarea no dice qué problema del usuario resuelve, pregúntalo antes de seguir.
2. Lanza `disenador-ux` con el folio, la plataforma, la app y lo que queda fuera. Entrega el doc `Diseño: <pantalla> – <folio>` con propósito, estructura, estados, textos, componentes y criterios de aceptación.
3. Muestra al usuario las decisiones principales, los componentes nuevos que pide y las preguntas abiertas, con la URL del doc. **Espera el visto bueno.**
4. Con él, pasa los criterios de aceptación a la tarea (checklist para el trabajo, verificaciones para lo que prueba una persona) y entrega la tarea al `constructor` con el doc en el brief. Si la tarea es grande, este doc es parte de su spec (`/orquestra-spec`).

## Modo revisar: `/orquestra-ux revisar <folio>`

Revisión visual y funcional de un cambio de frontend, antes de pasar la tarea a En revisión.

1. `get_task` y `get_coding_context` con `taskId`. Ubica las pantallas tocadas con `git diff --name-only` contra la rama base.
2. **Usa el cambio** en la app (mismas vías y «Reglas que no se rompen» de `auditar`): lanza `revisor-ux` con el papel del usuario principal, el dispositivo y, como encargos, lo que la tarea permite hacer ahora. No basta leer el diff. En apps móviles `revisor-ux` no tiene shell: usa computer use si el host lo tiene y, si no, quien orquesta toma las capturas del simulador o emulador y las pasa en el brief.
3. **Aplica la lista por pantalla** de `references/principios.md` y los criterios de la spec. Cada punto: `cumple`, `no cumple` o `no verificado`, con evidencia. Cada hallazgo lleva gravedad, `medido` o `hipótesis`, pantalla o URL y dispositivo. Este modo no consulta PageSpeed: mide la URL publicada, no la rama.
4. **Lo que no cumple:** si está dentro del alcance de la tarea, se corrige en la misma tarea (ítem de checklist nuevo); si es de otra pantalla o ya existía, `create_task` aparte. No amplíes el alcance por tu cuenta.
5. **Verificaciones.** Una `add_verification` por plataforma con pasos concretos para una persona: qué abrir, con qué usuario, qué hacer y qué debe entender sin ayuda. Incluye el ancho móvil y el recorrido con teclado cuando apliquen. **Nunca las apruebes tú**: lo que viste en emulador, simulador o tu navegador no reemplaza a la persona.
6. Deja el resultado en un `comment` de la tarea: puntos revisados, hallazgos, lo corregido y lo que quedó como tarea nueva (con folio). En el mismo paso, adjunta la captura de cada `bloquea` a la tarea revisada con `add_attachment`; no va al nodo, porque el cambio aún no está aprobado.

## Modo contrastar: `/orquestra-ux contrastar [folio o búsqueda]`

Cruza las hipótesis del perfil con lo que dijeron usuarios reales.

Lo hace `investigador-ux` con este encargo:

1. Lee el perfil y lista las afirmaciones con `(hipótesis)`.
2. Busca la evidencia en Orquestra: la tarea o el folio que dio el usuario, `list_activities` (`status: "done"`) y `search` (`types: ["activity", "note", "doc"]`) por entrevista, usuario o prueba. Si no hay entrevistas registradas, dilo y detente: no supongas lo que diría un usuario.
3. Tabla `hipótesis | evidencia (quién, cuándo, cita) | veredicto`: `confirmada`, `refutada` o `sin evidencia`.
4. Con el visto bueno, actualiza el perfil: lo confirmado cambia a `(confirmado: <fuente>)`, lo refutado se corrige y los hallazgos de la última auditoría que dependían de esa hipótesis se señalan para revisar su prioridad.

## Sistema de diseño
Este skill no crea otro. Usa lo que Orquestra ya registra: tokens (`list_design_tokens`, `/orquestra-tokens`), componentes (`list_design_components`) y navegación (`list_design_nav`). Regla al construir: **primero el componente que ya existe**; uno nuevo solo si ninguno sirve, y se registra. Si el proyecto no tiene nada registrado, dilo y propón el inventario inicial con `/orquestra-tokens proponer`.

## Si el MCP es viejo
- **Sin `get_coding_context`** (anterior a 1.87.0): las convenciones no llegan solas. Guarda el perfil como doc normal, dilo **una sola vez** y pide que se cite en el CLAUDE.md del repo hasta actualizar el MCP.
- **Sin `list_design_nav` o `list_design_components`:** saca el inventario del repo y dilo. Sin `list_design_apps`, omite `app`.
- **Sin `create_note`:** deja la tabla de la auditoría en un doc o en el chat; las capturas van a la tarea del hallazgo o a ese doc.
- **Sin `add_design_screenshot`:** la captura va a la nota. **Sin `add_attachment`** ni otra vía: `captura no adjunta`.
- **Sin `get_pagespeed` o `measure_pagespeed`:** rendimiento `no medido`.

## Reglas
- **No inventes** usuarios, citas ni hallazgos. Cada hallazgo lleva evidencia y tipo; en la lista por pantalla, lo no comprobado se marca `no verificado`.
- **Primero el diagnóstico.** `auditar` no cambia código; ningún rediseño ni tarea de la auditoría sin el visto bueno.
- **No elimines funciones útiles**: quitar algo es decisión del usuario.
- El auditor independiente no recibe explicaciones de la app. Si se las das, la auditoría deja de valer.
- Salida acotada: `head`, `grep -c`, `-m`; nunca listas completas ni archivos enteros en el chat.
- En Orquestra llena todo campo para el que tengas dato real (módulo, tags, alcance, rama, commit); lo que no sepas queda vacío y lo dices.
- Responde en el idioma del usuario. Español neutro si es español.
