---
name: orquestra-tokens
description: "Tokenización de estilos con los design tokens registrados en Orquestra (requiere el MCP de Orquestra). Úsala cuando el usuario hable de tokens, colores hardcodeados, color a mano, estandarizar estilos, design system, tema o deriva de diseño, o invoque /orquestra-tokens. `auditar [web|ios|android|<ruta>]` detecta (solo lectura) colores, radios, espaciados, fuentes y sombras escritos a mano fuera de la fuente de tokens y propone el token que toca; `corregir <ruta>` aplica los reemplazos seguros; `proponer` arma los tokens nuevos que faltan. Sirve para web (CSS, JSX, Tailwind), iOS (Swift), Android (Kotlin/XML), landings y artifacts HTML. No la uses para código sin UI, tests ni logos SVG."
version: 0.1.1
---
<!-- agentes: -->
<!-- tools-mcp: list_design_tokens, report_design_drift, create_note, search, upsert_design_tokens, create_design_token, update_design_token, list_design_drift, update_design_drift, check_design_sync, mark_design_synced, list_design_apps, get_design_status, update_note, list_notes, resolve_missing_design_drift, create_task, add_verification, update_task, create_changelog_entry -->

# orquestra-tokens

**Regla fija: ningún valor de diseño literal fuera de la fuente de tokens de su plataforma; todo pasa por el token.** Este skill compara el código con los design tokens que el proyecto tiene registrados en [Orquestra](https://orquestra.me), señala lo escrito a mano y propone el reemplazo (o el token nuevo). Pedido por José el 10 dic 2026. Responde en el idioma del usuario.

## Requisitos
- El **MCP de Orquestra** conectado al proyecto (instrucciones en https://orquestra.me/mcp) con `list_design_tokens`, `report_design_drift`, `create_note` y `search`. Si no están, ve a «Si el MCP es viejo».
- El **repo de la app disponible** en esta máquina. En iOS y Android trabaja desde la carpeta de la app, no desde la raíz del repo.
- Las reglas del usuario (CLAUDE.md, convenciones del proyecto) mandan sobre las de este skill.

## Cuándo NO usarla
Código sin UI, tests y fixtures, previews (storybook, SwiftUI previews), assets generados, `node_modules` y builds, SVG de logos o ilustraciones, valores dinámicos (color elegido por el usuario o que llega en datos) y cambios de una sola línea. Dilo en una línea y sigue el flujo normal.

## Tools del MCP que usa
Confirmadas en el MCP (descripción y parámetros leídos):
- `list_design_tokens` (`kind`, `platform`, `app`, `scope`), `upsert_design_tokens` (`tokens[]`, `app`), `create_design_token`, `update_design_token`.
- `report_design_drift` (`items[]` con `platform`, `file`, `kind`, `value`, `line`, `suggestedToken`, `context`, `note`; `app`), `list_design_drift` (`platform`, `kind`, `status`, `app`), `update_design_drift` (`driftId`, `status`, `note`, `suggestedToken`).
- `check_design_sync` y `mark_design_synced` (`platform`, `repoPath` absoluto, `app`), `list_design_apps`, `get_design_status`, `create_note`, `update_note`, `list_notes`, `search`.
- `resolve_missing_design_drift` aparece descrita dentro de `report_design_drift` (`platform` + `reportedBefore` + `dryRun`); no se leyó su esquema, ábrelo antes de usarla.

**Apps.** `list_design_apps` devuelve las apps del proyecto (por ejemplo `admin`, `app`, `landing`). Con varias apps, pasa `app` en `list_design_tokens` (sin `app` trae solo los tokens compartidos del proyecto; con `app` trae los efectivos: proyecto + app), en `report_design_drift` y en `list_design_drift`. Resuelve la app por la carpeta o la distribución que audita el usuario; si no queda claro, pregunta.

## Modo auditar: `/orquestra-tokens auditar [web|ios|android|<ruta>]`

Solo lectura: no edites código ni tokens. Sin argumento, pregunta la plataforma. Con una ruta, deduce la plataforma por su contenido.

1. **Mapa valor → token.** `list_design_tokens` con `platform` (los `all` cuentan) y `app`. Si no hay tokens para esa plataforma, **detente**: dilo y propón el inventario (modo `proponer`, apartado «Inventario inicial»); nunca inventes valores. Con los tokens construye el mapa:
   - Colores: hex a minúsculas y 6 dígitos (`#fff` → `#ffffff`); `rgb(a)` y `hsl(a)` a hex más alfa; incluye `valueDark` como entrada aparte con la etiqueta «oscuro».
   - Radios, sombras y tipografía: el valor tal cual, con unidad normalizada (`12px`, `12dp` y `12pt` se comparan por número).
2. **Fuente de tokens.** Los `sourceRef` dicen en qué archivo vive cada token (por ejemplo `src/lib/theme.js COLOR.brand`, `OrchColors.swift orchPrimary`, `Color.kt OrqBrand`). Esos archivos son **los únicos donde el valor literal está permitido**: sácalos del barrido. Si un `sourceRef` es vago (`components/ui Modal`), no lo excluyas entero: márcalo en el informe.
3. **Barrido acotado** con los comandos de `references/patrones.md` (patrones por plataforma, carpetas y extensiones excluidas, excepciones). Cada comando lleva `head` y se corre por partes; nunca vuelques la salida completa. Anota archivo, línea y valor.
4. **Clasifica cada hallazgo:**
   | Veredicto | Cuándo | Propuesta |
   |---|---|---|
   | **exacto** | Existe un token con ese valor (en claro u oscuro) | El nombre del token |
   | **cercano** | Color a distancia RGB euclidiana ≤ 12 (de 441) de un token; en radios, a ≤ 1 px | El token y la diferencia (`#2e6fd1` vs `brand #2f6fd0`, distancia 1.7). Con distancia 13 a 30 solo se menciona como «parecido», no se propone |
   | **sin token** | Sin token ni cercano | Valor repetido en 3 o más sitios y en 2 o más archivos → candidato a token nuevo (`proponer`). Menos veces → probablemente debe usar un token existente del mismo grupo: sugiere el más afín por uso (`usage`) y márcalo para decisión |
   | **permitido** | Está en la fuente de tokens o en las excepciones (`transparent`, `currentColor`, `inherit`, `none`, `0`, y blanco o negro puro solo si el proyecto lo decide) | Nada; no cuenta en el total |
   Si el proyecto no tiene escala de espaciado (solo medidas de layout como `sidebar-width`), los `padding`, `margin` y `gap` literales se marcan `no verificado (sin escala)` y **no cuentan** en la cobertura; dilo una vez.
5. **Entrega** una tabla por plataforma: `archivo:línea | valor | veredicto | token propuesto`. Al final: total y conteo por veredicto, los 5 archivos con más hallazgos y dos cifras en porcentaje que **no se mezclan**, por app y plataforma:
   - **Adopción = usos de token / (usos de token + literales no permitidos)**. Los usos se cuentan con `references/patrones.md` («Usos de token»); los literales son exacto + cercano + sin token. Es la cifra que dice cuánto de la interfaz pasa por tokens.
   - **Migrable = (exacto + cercano) / literales no permitidos**. Dice cuánto de lo escrito a mano ya tiene un token al cual pasar. Hasta la 0.19.0 se llamaba «cobertura»: un 100 % migrable con adopción baja significa que todo sigue a mano.
   Si no pudiste contar los usos de token en una plataforma, la adopción queda `no verificado`; no la estimes.
   Si hay más de 40 filas, muestra las 40 más graves y el conteo por archivo; el resto va en `report_design_drift`.
6. **Registra en Orquestra:**
   - `list_design_drift` primero (`status: ignored`): no reportes de nuevo lo ya ignorado.
   - `report_design_drift` por hallazgo (hasta 200 por llamada): `platform`, `file` **relativo al repo de esa plataforma** (en iOS y Android, relativo a la carpeta de la app; la raíz del repo no sirve), `kind` (`color`, `radius`, `spacing`, `typography` o `shadow`), `line`, `value` tal cual, `suggestedToken` solo con el nombre de un token existente de esa plataforma (la API avisa en `warnings` si no existe) y `app`. Guarda la hora de inicio del barrido. Un barrido completo permite resolver los que ya no aparecen con `resolve_missing_design_drift` (primero `dryRun`).
   - Nota mensual: `search` (`types: ["note"]`) por `Tokens: cobertura – <plataforma> – AAAA-MM`; si existe una del mes, `update_note` (anota la fecha del barrido); si no, `create_note` con título `Tokens: cobertura – <plataforma> – AAAA-MM-DD`, `moduleId` si se conoce y el cuerpo con usos de token, literales por veredicto (exacto, cercano, sin token, permitidos), adopción, migrable y los 5 archivos con más hallazgos. Así se compara mes a mes. El título conserva «cobertura» para encontrar las notas anteriores; en ellas la cifra «cobertura» equivale a migrable.
   - No guardes nada si el barrido quedó a medias: dilo.

## Modo corregir: `/orquestra-tokens corregir <ruta o archivo>`

Corre primero `auditar` sobre esa ruta y trabaja con su tabla. Antes de tocar nada, prepara el entorno (ver «Tarea y commits»).

1. **Aplica solo lo seguro.** Los veredictos **exacto** se reemplazan directo. Los **cercano** solo con confirmación del usuario y diciendo cuánto cambia el valor visual; **nunca cambies el aspecto sin decirlo**. Los **sin token** no se tocan aquí (van a `proponer`).
2. **Cómo se referencia el token** (sigue lo que el repo ya hace; si no hay costumbre, esto):
   | Plataforma | Referencia |
   |---|---|
   | Web (CSS) | Variable `var(--brand)` si el proyecto las define; si no, el import del tema (`COLOR.brand` de `src/lib/theme.js`) en JSX/JS |
   | Web (Tailwind) | Clase del tema (`bg-brand`) y, si falta en `tailwind.config`, dilo: no crees clases arbitrarias nuevas |
   | iOS | Constante del tema (`Color.orchPrimary`, nombre real según `sourceRef`), nunca `Color(hex:)` en vistas |
   | Android | Constante del tema (`OrqBrand`, `MaterialTheme.colorScheme…` según el repo) y recursos `@color/…` en XML; `dimensionResource` o la constante de escala para `.dp` |
   | Landing o artifact HTML | Variables `--token` en `:root` con el valor claro y un bloque `@media (prefers-color-scheme: dark)` (y `[data-theme="dark"]`) con `valueDark`; el resto del CSS solo usa `var(--token)` |
3. **Disciplina quirúrgica.** Toca solo las líneas del hallazgo; no reformatees, no reordenes imports más allá del que haga falta, no reorganices el tema ni renombres tokens. Si el archivo del tema no exporta el token (el `sourceRef` está desfasado), detente en ese hallazgo y repórtalo.
4. **Verifica.** Vuelve a correr el barrido de los archivos tocados y confirma que ya no aparecen; corre lint y build del repo si existen. Lo visual que solo viste en emulador o simulador **no cuenta como verificado**: déjalo como verificación para una persona.
5. **Un commit por plataforma** (formato de commits y atribución del usuario o del proyecto), con mensaje del tipo `refactor(tokens): colores de <plataforma> a design tokens`.
6. **Orquestra.** Marca los hallazgos corregidos con `update_design_drift` (`status: fixed`) o con `resolve_missing_design_drift` tras un barrido completo. Si cambiaste el tema o su huella, `check_design_sync` (`platform`, `repoPath` absoluto de la **carpeta de la app**) y luego `mark_design_synced` **solo después** de que Orquestra refleja el cambio. Registra branch, commit y verificaciones en la tarea.

## Modo proponer: `/orquestra-tokens proponer`

Parte de los **sin token** repetidos del último `auditar` (o corre uno).
1. **Lista** de tokens nuevos, cada uno con: `name` en kebab-case siguiendo los grupos y nombres que ya existen (`brand-…`, `danger-…`, `radius-…`), `kind`, `value`, `valueDark` si hay modo oscuro, `usage` (para qué se usa, sacado de dónde aparece), `group`, `platform`, `app` y `sourceRef` (archivo y símbolo donde se agregará), más cuántas veces y en qué archivos aparece.
2. **Paridad.** Si un token existe en una plataforma y no en otra, señálalo: los colores de marca son los mismos en web, iOS y Android y un token nuevo se piensa para las tres.
3. **Visto bueno.** Pide la aprobación antes de escribir. Con ella, `upsert_design_tokens` (hasta 100; es el camino para varios, no `create_design_token` en bucle) y luego agrega el token en el archivo de tema de cada plataforma (`corregir` ya puede usarlo).
4. **Inventario inicial.** Si la plataforma no tiene tokens registrados, arma la lista a partir del archivo de tema del repo, **con los valores literales que ahí aparecen** y su `sourceRef`; lo que no esté en el tema no se inventa. Mismo visto bueno y mismo `upsert_design_tokens`.

## Tarea y commits
- Para `corregir` y `proponer` con cambios en el repo, busca la tarea con `search` o crea una con `create_task` (`moduleId` y `dueDate` reales; una tarea por plataforma si el trabajo es grande). Checklist por archivo o por grupo de archivos, solo trabajo; las verificaciones visuales van como `add_verification` con pasos concretos.
- Rama en un worktree, no en la carpeta principal; `comment` en cada cambio de estatus; commit ligado con `update_task` (`commit`) y `create_changelog_entry` al terminar. Nunca pases la tarea a «Listo» sin que el usuario lo confirme.
- `auditar` no necesita tarea: solo escribe en Orquestra el drift y la nota.

## Si el MCP es viejo
- **Sin `list_design_tokens`:** lee la fuente de tema local (`theme.js`, `tokens.css`, `OrchColors.swift`, `Color.kt`), úsala como mapa y dilo **una sola vez**. Los veredictos quedan `no verificado contra Orquestra`.
- **Sin `report_design_drift`:** deja la tabla en la nota de cobertura y avisa que se actualice el MCP (instrucciones en https://orquestra.me/mcp). No te detengas por eso.
- **Sin `create_note`:** entrega la tabla en el chat.

## Reglas
- **No inventes**: ni tokens ni valores. Lo que no verificaste (un `sourceRef` vago, un valor dinámico) se marca `no verificado`.
- Salida acotada: `head`, `grep -c`, `-m`; nunca archivos completos ni listas completas de tokens en el chat.
- Responde en el idioma del usuario. Español neutro si es español.
- En Orquestra llena todo campo para el que tengas dato real (módulo, tags, app, rama, commit); lo que no sepas queda vacío y lo dices.
- `auditar` no escribe fuera de Orquestra. Los cambios de código van con `corregir`, tras el visto bueno donde se indica.
- Sigue las reglas de commits y atribución del usuario o del proyecto; no reorganices el tema del proyecto.
