---
name: orquestra-marca
description: "Presencia de marca consistente en landing, tiendas y redes, registrada en Orquestra (requiere el MCP de Orquestra). Úsala cuando el usuario hable de presencia de marca, perfiles de redes, bio, avatar, mismo nombre y descripción en todas las redes, ficha de App Store o Google Play, o invoque /orquestra-marca. `ficha` crea la ficha de marca canónica; `auditar` compara cada lugar público contra ella y entrega una tabla; `corregir` prepara los textos recortados y el orden de cambios para hacerlos con el usuario en Chrome. No la uses para publicar contenido, SEO técnico ni diseño de logos."
version: 0.1.1
---
<!-- agentes: -->
<!-- tools-mcp: list_channels, list_distributions, list_knowledge, create_knowledge, update_knowledge, create_note, update_note, create_task, search, update_channel, get_claqueta_brand, list_claqueta_logos, list_design_tokens, get_tracking_ids, get_project_context, list_modules -->

# orquestra-marca

**Regla fija: una sola ficha de marca canónica; todo lugar público la refleja y cualquier diferencia es un hallazgo.** Nombre, descripción (recortada al límite de cada lugar), imagen de perfil y enlace canónico deben ser los mismos en la landing, las fichas de tienda y los perfiles sociales. Pedido por José el 10 dic 2026 (antes la revisión se hacía a mano). Todo el registro vive en [Orquestra](https://orquestra.me). Responde en el idioma del usuario.

## Requisitos
- El **MCP de Orquestra** conectado al proyecto (instrucciones en https://orquestra.me/mcp) con `list_channels`, `list_distributions`, `list_knowledge`, `create_knowledge`, `update_knowledge`, `create_note`, `update_note`, `create_task` y `search`. Sin ellos, ve a «Si el MCP es viejo».
- Para leer perfiles con login o editar bio, avatar y fichas de tienda: el **navegador Chrome del usuario con el usuario presente** (carga las tools de Chrome con una sola llamada a `ToolSearch`). **El agente nunca escribe credenciales ni códigos de verificación**: el usuario inicia sesión, acepta términos y pulsa «Guardar».
- Las reglas del usuario (CLAUDE.md, convenciones del proyecto) mandan sobre las de este skill.

## Cuándo NO usarla
Redactar o programar publicaciones (módulo Contenido), SEO técnico de la landing (`orquestra-seo`), diseñar o rehacer un logo, anuncios de pago y cambios de una sola línea en un solo lugar. Dilo en una línea y sigue el flujo normal.

## Tools del MCP que usa
Confirmadas (descripción y parámetros leídos):
- `list_channels` (canales del proyecto: `type`, `name`, `handle`, `postproxyUsername`, `connected` y `rules`), `update_channel` (`id`, `name`, `handle`, `type`).
- `list_distributions` (compacta: `type`, `label`, `phase`, `version`; con `full: true` trae todos los campos, ahí buscas dominio, bundle id y URLs de tienda si existen).
- `get_claqueta_brand` (kit de Claqueta: logos con `asset_id`, paletas, tipografía, voz, `pautas` y `redes`; falla con 409 si el proyecto no está vinculado) y `list_claqueta_logos`.
- `list_design_tokens` (`kind`, `platform`), `list_knowledge` (`q`, `tag`, `full`), `create_knowledge`, `update_knowledge`, `search` (`types`), `create_note`, `update_note`, `create_task`, `get_tracking_ids`.

**`rules.maxChars` de `list_channels` es el límite de una publicación, no el de la bio.** No lo uses para recortar la bio; usa los límites de `references/lugares.md`.

## Modo ficha: `/orquestra-marca ficha`

Construye o actualiza la **Ficha de marca** como conocimiento del workspace. Nada inventado: lo que no exista se deja como `pendiente` y se pregunta al usuario.

1. **No dupliques.** `list_knowledge` con `q: "Ficha de marca"` (o `search` con `types: ["knowledge"]`). Si existe, léela con `full: true` y actualízala; si no, crea una.
2. **Reúne los datos** de fuentes reales:
   - `get_project_context` (nombre y descripción del proyecto) y `list_distributions` con `full: true` (landing, iOS y Android con dominio, bundle id o URL de tienda).
   - `list_channels` (red, nombre, `handle`; un `handle` vacío o una URL se anota tal cual) y, para repos y paquetes, el `package.json` y el remoto git si el usuario lo pide.
   - `get_claqueta_brand` (logos, paleta, tipografía y, si existen, `marca.pautas` y `marca.redes` como tono y perfiles). Si responde 409, sigue sin kit.
   - `list_design_tokens` con `kind: color`, `platform: web` para la paleta.
3. **Campos de la ficha** (tabla en el cuerpo, Markdown):
   - Nombre exacto (mayúsculas y acentos) y pronunciación si el kit la trae.
   - Handle preferido y alternos, y el handle real hoy en cada red.
   - Tagline (≤ 60), descripción corta (≤ 160, es la meta description), media (≤ 300) y larga (≤ 4000, tiendas).
   - Bio por red, ya recortada al límite de bio de esa red (`references/lugares.md`).
   - Enlace canónico (el host elegido de la landing, por ejemplo con `www`; verifica con `curl -sI`) y correo público.
   - Avatar canónico: archivo (ruta o `asset_id` del kit), tamaño, y **hash sha256** (`shasum -a 256`) para comparar; portada igual.
   - Paleta (hex de los tokens), tipografía y tono.
   - Lista de **lugares públicos** con su URL: landing, tiendas, canales, GitHub y npm si aplican.
4. **Muestra la ficha** al usuario, con lo `pendiente` marcado, y guárdala con `create_knowledge` o `update_knowledge` (`tags: ["marca"]`, `linkToProject: true` al crear). Las descripciones las propone el agente solo a partir de lo que el proyecto ya dice; el usuario las aprueba antes de guardar.

## Modo auditar: `/orquestra-marca auditar [producto]`

Solo lectura: no edites perfiles, fichas ni código. Si no hay ficha, corre `ficha` primero.

1. **Lee la ficha** (`list_knowledge` con `full: true`) y la lista de lugares.
2. **Obtén el valor actual de cada lugar** con comandos acotados:

   | Lugar | Cómo se lee |
   |---|---|
   | Landing | `curl -s <url> \| grep -io '<title>[^<]*\|<meta[^>]*\(description\|og:[a-z:]*\|twitter:[a-z:]*\)[^>]*' \| head -30`; la imagen: `curl -s -o f.png <og:image>` y `shasum -a 256`, `sips -g pixelWidth -g pixelHeight` |
   | App Store | página pública `apps.apple.com/<país>/app/id<id>` por fetch o Chrome: nombre, subtítulo, descripción, icono |
   | Google Play | página pública `play.google.com/store/apps/details?id=<bundle>`: título, descripción corta y larga, icono |
   | Perfiles sociales | página pública con Chrome (`get_page_text` basta para nombre, bio y enlace; captura para el avatar). No uses APIs de redes: no son gratuitas ni estables |
   | GitHub / npm | `gh api users/<org>` o `curl -s https://registry.npmjs.org/<paquete>` acotado con `head` o `jq` |

   Si la plataforma pide login para ver el dato, pide al usuario que inicie sesión en Chrome; si no se puede, márcalo `no verificado`.
3. **Compara por campo**: nombre, descripción o bio, avatar, enlace y handle.
   - Avatar: descarga y compara hash. Si la red recomprime o recorta la imagen (lo normal), el hash no sirve: compara visualmente con captura y **dilo** en la tabla.
   - Texto: igual solo si coincide con la versión de la ficha para ese límite (el recorte a la longitud permitida cuenta como igual).
4. **Entrega** una tabla **lugar | campo | valor actual | valor de la ficha | veredicto** (`igual`, `distinto` o `no verificado`), un conteo final (`Igual N · Distinto N · No verificado N`) y los 3 huecos más visibles.
5. **Guarda la nota** `Presencia de marca – <producto> – AAAA-MM-DD` (fecha local): busca con `search` (`types: ["note"]`); si hay una del día, `update_note`; si no, `create_note` con `relatedTo: {type: "distribution", id}` de la landing, `moduleId` si se conoce y la tabla en el cuerpo. No guardes nada si la corrida quedó a medias: dilo.
6. **Tareas por diferencia real** (con el visto bueno del usuario, una por lugar, nunca una gigante):
   - `workCategory: 'delivery'` si se corrige en una consola o perfil; `'build'` si es la landing (código del repo).
   - `moduleId` real (`list_modules`) y `dueDate` con criterio; `relatedTo` apunta a la nota; `type`, `priority`, `tags` (por ejemplo `marca`) y `stack` con datos reales.
   - `checklist`: un ítem por campo a cambiar. `verifications`: URL pública que el usuario abre y qué debe ver (nombre, bio, avatar, enlace).

## Modo corregir: `/orquestra-marca corregir [lugar]`

Con el usuario presente y Chrome. La landing se corrige como código en su tarea `build`; el resto, aquí.

1. Toma las tareas `delivery` abiertas (o el lugar pedido) y arma **una lista de cambios por lugar, en el orden en que se hacen**: dónde se edita (`references/lugares.md`), campo, texto exacto **ya recortado al límite**, y el archivo de avatar o portada con su tamaño recomendado.
2. En Chrome, navega a la pantalla de edición. **El usuario inicia sesión y pulsa «Guardar»**; el agente puede rellenar campos de texto y subir el archivo (`file_upload`), pero no credenciales ni verificaciones de identidad. Si una tienda exige nueva versión o revisión para cambiar la ficha, dilo y deja el paso como pendiente.
3. Al terminar cada lugar, vuelve a leer la página pública y compara con la ficha; marca el ítem del checklist y deja un `comment` en la tarea.
4. Si un handle cambió o estaba vacío (por ejemplo Instagram o LinkedIn en `list_channels`), actualiza el canal con `update_channel` (`id`, `handle`, y `name` si cambió) con el valor real leído en la red, nunca supuesto.
5. Actualiza la nota de la auditoría (`update_note`) con los lugares ya corregidos y la ficha (`update_knowledge`) si el usuario cambió algún valor canónico.

## Si el MCP es viejo
- **Sin `list_channels`:** pide al usuario la lista de perfiles (red y URL) y úsala como lugares; dilo una vez.
- **Sin `get_claqueta_brand` o con 409:** el avatar y la portada los da el usuario o el repo de la landing; marca el tono como `pendiente`.
- **Sin `list_knowledge` o `create_knowledge`:** deja la ficha en una nota (`create_note`) y avisa que se actualice el MCP.
- **Sin `list_distributions` con dominio o URL de tienda:** pídelos al usuario.

## Reglas
- **No inventes datos de marca**: lo que no exista queda `pendiente`; lo que no verificaste queda `no verificado`.
- Respeta los límites de caracteres reales de cada lugar; los marcados «revisar en la plataforma» se comprueban en su pantalla de edición antes de aplicarse.
- Salida corta y comandos acotados (`head`, `grep -c`, `jq`); nunca vuelques HTML ni listas completas.
- Auditar no escribe fuera de Orquestra. Los cambios en perfiles y tiendas van en tareas y con el visto bueno del usuario presente.
- En Orquestra llena todo campo para el que tengas dato real (tipo, módulo, tags, stack, relaciones); lo que no sepas queda vacío y lo dices.
- Sigue las reglas de commits y atribución del usuario o del proyecto.
