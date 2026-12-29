# Checklist de SEO y crecimiento (herramientas gratuitas)

Base de la auditoría de `orquestra-seo`. Cada punto trae `why` (por qué importa) y `detectionHint` (cómo detectarlo), con la misma forma que los ítems de `get_foundations_checklist`, para poder ampliarlo después.

- **Escala:** `landing` (sitio de marketing), `app` (producto con login), `platform` (producto con backend, correo y varias apps). Un punto aplica a las escalas listadas.
- **Modo:** `auto` = se comprueba con comandos desde el repo o la red; `manual` = solo se ve en una consola (Search Console, GA4, Meta, SES) con el usuario presente.
- **Estado en la tabla:** cumple, no cumple, no verificado. Lo manual sin acceso a consola va como `no verificado (consola)`.

## Host canónico

| key | punto | why | detectionHint | escala | modo |
|---|---|---|---|---|---|
| `canonical_host` | Un solo host canónico (por ejemplo www) en `canonical`, `og:url`, `twitter:url` y `url` del JSON-LD | Si el mismo contenido sale en dos hosts, Google reparte la señal y indexa el que no quieres | `curl -s <url> \| grep -io '<link rel="canonical"[^>]*'` y repetir con og:url, twitter:url y el JSON-LD; todos con el mismo host | landing, app, platform | auto |
| `apex_redirect` | El apex redirige al host canónico con 301 | Sin 301 el apex compite con el host canónico y duplica páginas | `curl -sI http://<apex>` y `https://<apex>`: código 301 y `location` al host canónico; en Amplify, custom rules (respaldo previo antes de editarlas) | landing, app, platform | auto |
| `robots_sitemap` | `robots.txt` con línea `Sitemap:` al host canónico | Es la vía más simple para que los buscadores encuentren el sitemap | `curl -s <host>/robots.txt \| head` | landing, app, platform | auto |

## Páginas y sitemap

| key | punto | why | detectionHint | escala | modo |
|---|---|---|---|---|---|
| `page_meta` | Cada página con `title`, `description`, `canonical`, `og:*` y `robots` propios | Títulos y descripciones repetidos o ausentes bajan el clic y confunden a Google | HTML renderizado de 3 a 5 rutas con grep; en SPA, el hook o componente de SEO por ruta (`grep -rn` acotado); Next.js: `generateMetadata` con `alternates.canonical` y `metadataBase` | landing, app, platform | auto |
| `private_noindex` | Páginas con token privado (invitaciones, portales, pantallas de proyector) con `noindex` y `canonical` sin token | Una URL con token indexada filtra contenido privado y duplica páginas | Grep del hook de SEO por rutas con `token`; `curl` de una URL de ejemplo y revisar `robots` y `canonical` | app, platform | auto |
| `sitemap_build` | Sitemap generado en build con `lastmod` real | Un sitemap escrito a mano se desactualiza y el `lastmod` falso resta confianza | Script de prebuild en `package.json`; `lastmod` con `git log -1 --format=%cI -- <archivo>`; si el clon de CI es superficial, conservar el versionado; `grep -c '<lastmod>' sitemap.xml` | landing, app, platform | auto |
| `sitemap_clean` | El sitemap solo lista URLs indexables del host canónico | Listar URLs privadas o redirigidas ensucia el informe de cobertura | `curl -s <host>/sitemap.xml \| grep -c '<loc>'` y revisar que ninguna sea privada o de otro host | landing, app, platform | auto |

## Datos estructurados y redes

| key | punto | why | detectionHint | escala | modo |
|---|---|---|---|---|---|
| `jsonld_org_site` | JSON-LD `Organization` + `WebSite` con `inLanguage` | Alimenta el panel de conocimiento y el nombre del sitio en resultados | Extraer los bloques `application/ld+json` y validarlos con `jq .`; revisar `inLanguage` (por ejemplo `es-MX`) | landing, app, platform | auto |
| `jsonld_app` | `SoftwareApplication` con `priceCurrency` si hay app descargable | Habilita resultados enriquecidos de aplicación | Mismo parseo; campos `offers.price` y `offers.priceCurrency` | landing, app | auto |
| `jsonld_event` | `Event` solo en páginas indexables | Un evento en una página `noindex` no se muestra y puede dar aviso en Rich Results | Grep de `"@type":"Event"` y cruzarlo con las rutas indexables | app, platform | auto |
| `jsonld_validate` | JSON-LD validado en Rich Results Test | El parseo sólo prueba sintaxis; la prueba oficial prueba elegibilidad | Rich Results Test (gratuita) sobre la URL; no se puede por CLI | landing, app, platform | manual |
| `og_image` | `og:image` absoluta de 1200×630 y `twitter:card` | Sin imagen absoluta y del tamaño correcto, el enlace compartido sale pobre | `curl -s <url> \| grep -io 'og:image[^>]*'`; `sips -g pixelWidth -g pixelHeight <archivo>` | landing, app, platform | auto |

## Apps privadas

| key | punto | why | detectionHint | escala | modo |
|---|---|---|---|---|---|
| `private_app_noindex` | App privada con header `X-Robots-Tag: noindex` (y `meta noindex`), y `robots.txt` sin `Disallow` sobre esas rutas | Con `Disallow` el buscador no rastrea la página, no lee el `noindex` y puede listar la URL sin contenido si alguien la enlaza; `noindex` necesita que la página se pueda rastrear | `curl -sI <app>` (header), `curl -s <app>/robots.txt` y grep del `meta robots`; en Amplify, `customHttp.yml` | app, platform | auto |

## Favicons y marca

| key | punto | why | detectionHint | escala | modo |
|---|---|---|---|---|---|
| `favicon_svg` | `favicon.svg` de menos de 5 KB | Es el ícono moderno y escala sin pérdida; uno pesado retrasa la carga | `ls -l public/favicon.svg`; trazar con potrace si viene de un PNG | landing, app, platform | auto |
| `favicon_ico` | `favicon.ico` con 16, 32 y 48 px | Navegadores y lectores viejos aún piden `/favicon.ico` | `file public/favicon.ico` (lista de tamaños) | landing, app, platform | auto |
| `apple_touch` | `apple-touch-icon` de 180 px | iOS lo usa al agregar a pantalla de inicio | `file` sobre el PNG (180×180) y `<link rel="apple-touch-icon">` | landing, app, platform | auto |
| `icons_pwa` | `icon-192` e `icon-512`, con versión maskable | Android y Chrome los exigen para instalar y para el manifest | `file` de cada ícono y su referencia en el manifest | landing, app, platform | auto |
| `manifest` | `manifest.webmanifest` válido y enlazado | Define nombre, colores e íconos de la instalación | `curl -s <host>/manifest.webmanifest \| jq .` (falla si el JSON no es válido) | app, platform | auto |
| `og_asset` | `og-image` y logo de correo (por ejemplo 120 px) versionados con el resto | Sin los activos de marca en un solo lugar, cada canal usa una versión distinta | `ls` del directorio público; un comando o script de sincronización de marca (por ejemplo `sync-brand`) si el proyecto lo tiene | landing, app, platform | auto |

## DNS y correo

| key | punto | why | detectionHint | escala | modo |
|---|---|---|---|---|---|
| `dns_spf` | SPF en la raíz del dominio | Sin SPF, el correo del dominio cae en spam o se suplanta con facilidad | `dig +short TXT <dominio>` y buscar `v=spf1`; un solo registro SPF | landing, app, platform | auto |
| `dns_dmarc` | DMARC `p=none` con `rua` | Da visibilidad de quién envía en nombre del dominio antes de endurecer la política | `dig +short TXT _dmarc.<dominio>` con `v=DMARC1; p=none; rua=mailto:...` | landing, app, platform | auto |
| `dns_verification` | TXT de verificación (Search Console y, si aplica, Meta) conservados | Perder el TXT de Google rompe la propiedad de Search Console | `dig +short TXT <dominio>`: `google-site-verification=` y, si aplica, `facebook-domain-verification=`; al editar, un solo UPSERT con todo el conjunto | landing, app, platform | auto |
| `ses_domain` | Dominio en SES con Easy DKIM y MAIL FROM | Sin DKIM y MAIL FROM propio baja la entregabilidad | `aws sesv2 get-email-identity --email-identity <dominio>` (lectura, con el perfil del proyecto): DKIM en SUCCESS y MAIL FROM configurado | platform | manual |
| `cognito_email` | Si hay Cognito: `EmailSendingAccount: DEVELOPER` y Lambda `CustomMessage` con HTML de marca | Con el remitente por defecto de Cognito, los correos de acceso salen sin marca y con límites bajos | Plantilla SAM o CloudFormation: `EmailConfiguration` y `LambdaConfig.CustomMessage` | platform | auto |

## Medición

| key | punto | why | detectionHint | escala | modo |
|---|---|---|---|---|---|
| `ga4_installed` | GA4 instalado y con ID guardado en Orquestra | Sin medición no hay forma de ver qué trae tráfico ni qué convierte | `get_tracking_ids`; grep de `gtag` y `G-` en el HTML o el entrypoint | landing, app, platform | auto |
| `ga4_config` | Flujo web con URL del sitio y medición mejorada; eventos clave del embudo; retención de 14 meses | Sin eventos clave, GA4 solo cuenta visitas, no resultados | Admin de GA4 (flujo, eventos clave, retención) | landing, app, platform | manual |
| `ga4_gsc_link` | GA4 vinculado a Search Console | Une consultas de búsqueda con comportamiento en el sitio | Admin de GA4 → Vínculos de productos | landing, app, platform | manual |
| `consent_v2` | Consent Mode v2 (tarea aparte) | Requisito legal y de Google Ads en varias regiones; se resuelve con su propia spec | Grep de `gtag('consent'` y banner de consentimiento | landing, app, platform | auto |
| `cwv` | Core Web Vitals móviles en verde | Son señal de ranking y de experiencia | `measure_pagespeed` y `get_pagespeed` con la distribución | landing, app, platform | auto |

## Search Console

| key | punto | why | detectionHint | escala | modo |
|---|---|---|---|---|---|
| `gsc_property` | Propiedad de dominio (`sc-domain`) verificada por DNS TXT | Cubre todos los subdominios y protocolos con una sola propiedad | Search Console → selector de propiedades; `dig +short TXT <dominio>` para el TXT | landing, app, platform | manual |
| `gsc_coverage` | Páginas indexadas revisadas: sin «canonical alternativo» inesperado ni URLs privadas con `?token` | Revela duplicados por host y fugas de URLs privadas | Informe de páginas; las privadas indexadas se quitan con eliminación temporal más `noindex` | landing, app, platform | manual |
| `gsc_sitemap` | Sitemap del host canónico enviado, sin sitemaps viejos | Un sitemap viejo apunta a hosts o rutas que ya no existen | Search Console → Sitemaps | landing, app, platform | manual |
| `gsc_indexing` | Páginas clave con indexación solicitada | Acorta el tiempo de aparición de páginas nuevas | Inspección de URL → Solicitar indexación | landing, app, platform | manual |
