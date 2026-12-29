---
name: orquestra-seo
description: "SEO y crecimiento con herramientas gratuitas, registrado en Orquestra (requiere el MCP de Orquestra). Úsala cuando el usuario hable de SEO, Search Console, GA4, favicons, indexación, sitemap, DMARC o SPF de un sitio, o invoque /orquestra-seo. `auditar <dominio o distribución>` verifica en frío (solo lectura) y entrega una tabla; `plan` convierte la tabla en spec y tareas; `consola` guía Search Console, GA4 y DNS con el usuario presente. No la uses para publicidad de pago ni para contenido de redes."
version: 0.1.1
---
<!-- agentes: -->
<!-- tools-mcp: get_project_context, list_distributions, create_note, create_task, search, get_tracking_ids, get_foundations_checklist, measure_pagespeed, get_pagespeed, update_note, report_foundations, list_modules, set_tracking_ids -->

# orquestra-seo

El patrón completo de visibilidad y medición de un sitio, hecho solo con herramientas gratuitas (Search Console, GA4, Rich Results Test, PageSpeed, `dig`, `curl`) y con todo el registro dentro de [Orquestra](https://orquestra.me). **Regla fija: solo herramientas gratuitas**; si algo exige pago, dilo y propón la alternativa gratuita. Nace de la receta aplicada en un proyecto real el 10 dic 2026 y se generaliza aquí. Responde en el idioma del usuario.

## Requisitos
- El **MCP de Orquestra** conectado al proyecto (instrucciones en https://orquestra.me/mcp) con `get_project_context`, `list_distributions`, `create_note`, `create_task` y `search`. Si no están, **detente** y dilo; no inventes un sustituto.
- Para el modo `consola`: el **navegador Chrome del usuario** con el usuario presente. Él hace los logins, acepta términos, descarga llaves y pulsa «Guardar cambios» en permisos. Carga las tools de Chrome con una sola llamada a `ToolSearch`.
- Las reglas del usuario (CLAUDE.md, convenciones del proyecto) mandan sobre las de este skill.

## Cuándo NO usarla
Anuncios de pago, Meta Ads, contenido y publicación en redes, copy de marketing, y cambios de una línea (un title o un meta). Dilo en una línea y sigue el flujo normal.

## Modo auditar: `/orquestra-seo auditar <dominio o distribución>`

Verificación en frío y **solo lectura**: no edites código, DNS ni consolas.

0. **Contexto.** `get_project_context` una vez. Resuelve la distribución web con `list_distributions` (por nombre o dominio) y toma su dominio. Con `get_tracking_ids` lee los IDs ya guardados. Detecta el stack del repo (SPA, Next.js, estático) para elegir cómo leer las páginas.
1. **Lista de puntos.** `get_foundations_checklist` hoy cubre readme, analytics, crash_reporting, error_alerting, dependency_scanning y ci_pipeline, **sin ítems de SEO**. Usa entonces la lista de este skill (detalle, porqué y detección en `references/checklist.md`) y dilo **una sola vez**. Si el MCP ya trae ítems de SEO, úsalos como base y completa con los de la referencia que falten.
2. **Comprueba cada punto** con comandos acotados (`head`, `grep -c`, `curl -sI`, `dig +short`). Marca cada uno `cumple`, `no cumple` o `no verificado`; nunca supongas.

   | Grupo | Qué se comprueba | Cómo |
   |---|---|---|
   | Host canónico | Un solo host (por ejemplo www): `canonical`, `og:url`, `twitter:url`, `url` del JSON-LD, `robots.txt` con `Sitemap:` y sitemap apuntan a él; apex → host canónico con 301 | `curl -s <url> \| grep -io '<link rel="canonical"[^>]*'`, `curl -sI http://<apex>` (código y `location`), `curl -s <host>/robots.txt \| head`, `curl -s <host>/sitemap.xml \| head -20` |
   | Por página | `title`, `description`, `canonical`, `og:*` y `robots` presentes y únicos | grep del HTML renderizado; en SPA, el componente o hook que fija el SEO por ruta (`grep -rn` acotado) |
   | Páginas privadas con token | URLs con token en la ruta o `?token` llevan `noindex` y `canonical` sin token | grep del hook de SEO y `curl` de una URL de ejemplo |
   | Sitemap | Generado en build, con `lastmod` real por `git log -1 --format=%cI -- <archivo>`; si el clon de CI es superficial, se conserva el versionado | script de prebuild; `grep -c '<lastmod>'` |
   | JSON-LD | `Organization` + `WebSite` con `inLanguage`; `SoftwareApplication` con `priceCurrency` si hay app; `Event` solo en páginas indexables | extraer los bloques y `node -e 'JSON.parse(...)'`; validar con Rich Results Test (consola) |
   | Apps privadas | `noindex` por header `X-Robots-Tag` (y `meta noindex`), y `robots.txt` **sin** `Disallow` sobre esas rutas: si se bloquea el rastreo, el buscador no lee el `noindex` | `curl -sI <app>` y `curl -s <app>/robots.txt` |
   | Redes sociales | `og:image` absoluta de 1200×630 y `twitter:card` | `curl -s ... \| grep -io 'og:image[^>]*'`; `file`/`sips -g pixelWidth` sobre la imagen |
   | Favicons | `favicon.svg` de menos de 5 KB, `.ico` con 16/32/48, `apple-touch-icon` 180, `icon-192` e `icon-512` (más maskable), `og-image`, logo para correo, `manifest.webmanifest` | `ls -l` y `file` en el directorio público; `curl -sI` de cada ruta |
   | DNS | SPF en la raíz, DMARC `p=none` con `rua`, TXT de verificación (Search Console, Meta) | `dig +short TXT <dominio>` y `dig +short TXT _dmarc.<dominio>` |
   | Correo | Dominio en SES con Easy DKIM y MAIL FROM; si hay Cognito, `EmailSendingAccount: DEVELOPER` y Lambda `CustomMessage` con HTML de marca | `aws sesv2 get-email-identity` (solo lectura, con el perfil del proyecto) y `grep` de la plantilla SAM |
   | Core Web Vitals | LCP, CLS e INP en móvil | `measure_pagespeed` con la distribución y luego `get_pagespeed` (corre en segundo plano, 10 a 40 s) |
   | Medición | GA4 instalado y con ID guardado en Orquestra | `get_tracking_ids` y grep de `gtag`/`G-` en el HTML |

   **Next.js:** no hay hook por página; revisa `generateMetadata` con `alternates.canonical` por ruta y `metadataBase` en el layout.
3. **Lo que solo se ve en consola** (Search Console: indexadas vs «canonical alternativo», sitemap enviado, URLs privadas indexadas; GA4: flujo, eventos clave, retención, vínculos; Rich Results Test) se marca **`no verificado (consola)`** y lo cubre el modo `consola`.
4. **Entrega** una tabla: **punto | realidad (cumple / no cumple / no verificado) | evidencia** (`archivo:línea` o el comando usado). Al final, un conteo (`Cumple N · No cumple N · No verificado N`) y los 3 huecos más graves.
5. **Guarda la tabla en Orquestra.** Busca con `search` (`types: ["note"]`) una nota del día; si existe, `update_note`; si no, `create_note` con título `Auditoría SEO y crecimiento – <host> – AAAA-MM-DD` (fecha local), `relatedTo: {type: "distribution", id}`, `moduleId` si se conoce y la tabla en el cuerpo. Si usaste los ítems del MCP, repórtalos con `report_foundations` (solo las `key` que ese MCP acepte; los demás van únicamente en la nota). No guardes nada si la corrida quedó a medias: dilo.

## Modo plan: `/orquestra-seo plan`

Parte de la tabla de la última auditoría (la nota del día; si no hay, corre `auditar` primero).

1. **Spec.** Llama al skill `orquestra-spec` con la tabla como origen: **una spec por proyecto**, con criterios verificables por punto. No crees tareas hasta que el usuario apruebe la spec. Al pedir la aprobación, pega siempre `https://app.orquestra.me/<projectId>/docs/<docId>` (nunca la ruta pública `/docs/<workspaceId>/...`).
2. **Tareas.** Con la spec aprobada, `create_task` **una por entregable que falte**: `workCategory: 'build'` para código del repo y `'delivery'` para lo que se hace en consolas (Search Console, GA4, DNS). Una tarea = un entregable; nada de «X, Y y Z» en un título ni integraciones enteras como ítem.
   - `moduleId` real (`list_modules`; si no hay uno de marca, SEO o crecimiento, propón crearlo) y `dueDate` con criterio.
   - `specDocId` y `relatedTo` apuntan a la spec; `type`, `priority`, `tags`, `stack` y `estimatedDays` con datos reales.
   - `checklist`: solo trabajo. `verifications`: lo que prueba el usuario, con pasos concretos (qué abrir, qué se espera ver).
3. **Cierra** con la lista de folios creados y el enlace de la spec.

## Modo consola: `/orquestra-seo consola`

Con el usuario presente y Chrome. Cada paso se registra en la tarea de Orquestra que corresponda.

**Search Console**
1. Propiedad de **dominio** (`sc-domain:<dominio>`) verificada con un TXT en DNS (Route 53 u otro proveedor); cubre todos los subdominios.
2. Revisar el informe de páginas: indexadas vs «Página alternativa con etiqueta canónica adecuada», URLs privadas con `?token` indexadas (eliminación temporal + `noindex` en el código) y sitemaps viejos.
3. Enviar el sitemap del **host canónico**.
4. Inspección de URL → **Solicitar indexación** de las páginas clave.
5. Vincular Search Console con GA4.

**GA4**
1. Crear la propiedad y un flujo web con la URL del sitio y la **medición mejorada** activa.
2. Marcar como **eventos clave** los del embudo real del producto (los define la spec, no el skill).
3. Retención de datos en **14 meses**.
4. Vincular con Search Console.
5. **Consent Mode v2** va como tarea aparte.

**DNS**
1. SPF en la raíz (un solo registro TXT que incluya a quien envía correo).
2. DMARC en `_dmarc`: `v=DMARC1; p=none; rua=mailto:<buzón>`.
3. TXT de verificación de Meta con **un solo UPSERT** del conjunto de TXT de la raíz, **conservando** el de Google y los existentes (respalda antes el conjunto actual).

**Al terminar:** `set_tracking_ids` con los IDs reales (`ga4_measurement_id`, `meta_pixel_id`, `gtm_container_id`) que el usuario dio o que leíste literal en la consola o el código; **nunca inventados**. Si ya hay uno distinto guardado, muestra el conflicto y repite con `confirmReplace: true` solo si el usuario confirma. Marca el avance en la tarea (checklist y `comment`).

**Quién hace qué**

| El usuario | El agente |
|---|---|
| Iniciar sesión en Google, AWS y Meta | Navegar la consola con Chrome y leer lo que muestra |
| Aceptar términos y declaraciones legales | Rellenar formularios y propuestas de registros |
| Descargar llaves o credenciales | Dejar los TXT/SPF/DMARC listos para pegar o aplicarlos con CLI |
| Pulsar «Guardar cambios» de permisos y vínculos | Solicitar indexación y enviar sitemaps |
| Aprobar la spec | `set_tracking_ids`, notas, tareas y comentarios en Orquestra |

Si Chrome pide algo de la lista de la izquierda, **detente y pídeselo**; no lo hagas por él.

## Si el MCP es viejo
- **Sin ítems de SEO en `get_foundations_checklist`** (lo normal hoy): usa la lista de este skill y dilo una vez.
- **Sin `measure_pagespeed` o `get_pagespeed`:** salta Core Web Vitals, márcalo `no verificado` y dilo.
- **Sin `set_tracking_ids` o `get_tracking_ids`:** deja los IDs en la nota de la auditoría y avisa que se actualice el MCP (instrucciones en https://orquestra.me/mcp). Nunca te detengas por eso.
- **Sin `specDocId` en `create_task`:** enlaza la spec solo con `relatedTo`.

## Reglas
- **No inventes**: lo que no verificaste se marca `no verificado`; los IDs de GA4 o Meta solo salen del usuario o del código real.
- Responde en el idioma del usuario; salida corta y comandos acotados (`head`, `tail`, `grep -c`), sin volcar HTML ni logs completos.
- En Orquestra llena todo campo para el que tengas dato real (tipo, módulo, tags, stack, relaciones, rama, commit); lo que no sepas queda vacío y lo dices.
- Auditar no escribe fuera de Orquestra. Los cambios de código, DNS o consolas van en tareas y con el visto bueno del usuario.
- Sigue las reglas de commits y atribución del usuario o del proyecto.
