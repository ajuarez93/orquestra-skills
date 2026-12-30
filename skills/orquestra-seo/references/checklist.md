# Checklist de SEO y crecimiento (herramientas gratuitas)

Complemento de la auditoría de `orquestra-seo`. La lista base es del MCP: `get_foundations_checklist` (claves, porqué y `detectionHint`) y `get_practices` (lo que el servidor ya evaluó). Aquí van solo los comandos para comprobar y los puntos que el MCP no evalúa.

- **Escala:** `landing` (sitio de marketing), `app` (producto con login), `platform` (producto con backend, correo y varias apps).
- **Estado en la tabla:** cumple, no cumple, no verificado. Lo que solo se ve en una consola sin acceso va como `no verificado (consola)`.

## Comandos por clave de fundamentos

Úsalos cuando la práctica del servidor no cubra el punto (otras rutas, el código o el DNS).

| clave de fundamentos | práctica del servidor relacionada | comprobación |
|---|---|---|
| `seo_canonical_host` | `host_redirect`, `https_redirect`, `canonical`, `robots_txt`, `sitemap` | `curl -sI http://<apex>` (301 y `location`); `curl -s <url> \| grep -io '<link rel="canonical"[^>]*'` y lo mismo con og:url, twitter:url y JSON-LD |
| `seo_sitemap_build` | `sitemap` (no ve el código) | script de prebuild en `package.json`; `lastmod` con `git log -1 --format=%cI -- <archivo>`; `grep -c '<lastmod>' sitemap.xml` |
| `seo_structured_data` | `structured_data` | extraer los bloques `application/ld+json` y `node -e 'JSON.parse(...)'`; Rich Results Test (consola) |
| `seo_private_noindex` | `noindex_app`, `noindex_public` | `curl -sI <app>` (`X-Robots-Tag`), `curl -s <app>/robots.txt \| head`, grep del hook de SEO por rutas con `token` |
| `meta_og_twitter` | `title_description`, `og_image`, `html_content` | `curl -s <url> \| grep -io '<meta[^>]*og:[^>]*'` sin ejecutar JavaScript |
| `brand_icons` | ninguna | `ls -l` y `file` en el directorio público; `sips -g pixelWidth -g pixelHeight` sobre `og-image`; `curl -sI` de cada ruta |
| `dns_email_auth` | ninguna | `dig +short TXT <dominio>`, `dig +short TXT _dmarc.<dominio>`; `aws sesv2 get-email-identity` (solo lectura, perfil del proyecto) |
| `search_console_domain` | `search_console`, `search_console_review` (manuales) | `dig +short TXT <dominio>` para `google-site-verification=`; el resto en consola |
| `gsc_property` | ninguna | `get_tracking_ids` |
| `ga4_configured` | ninguna | `get_tracking_ids`; grep de `gtag` y `G-` en el HTML o el entrypoint; flujo, eventos y retención en consola |
| `consent_mode` | ninguna | grep de `gtag('consent'` y del banner |
| `core_web_vitals` | `core_web_vitals` | `get_pagespeed`; después de un deploy, `measure_pagespeed` |

Las prácticas manuales `own_links` y `bing_webmaster` las confirma el usuario en la web: van en la tabla, sin reporte.

## Puntos propios (el MCP no los evalúa)

| punto | why | cómo se comprueba | se reporta en |
|---|---|---|---|
| Cada ruta pública (no solo la home) con `title`, `description`, `canonical`, `og:*` y `robots` propios | Títulos repetidos o ausentes en rutas internas bajan el clic y confunden a Google | HTML renderizado de 3 a 5 rutas; en SPA, el hook o componente de SEO (`grep -rn` acotado); Next.js: `generateMetadata` con `alternates.canonical` y `metadataBase` | `meta_og_twitter` |
| El sitemap no lista URLs privadas | Listar URLs privadas las expone y ensucia el informe de cobertura | `curl -s <host>/sitemap.xml \| grep '<loc>' \| head -20` y cruzar con las rutas privadas | `seo_private_noindex` |
| Rutas con `noindex` sin `Disallow` en `robots.txt` | Con `Disallow` el buscador no rastrea, no lee el `noindex` y puede listar la URL si alguien la enlaza | `curl -s <app>/robots.txt \| head` | `seo_private_noindex` |
| `manifest.webmanifest` es JSON válido | Un manifest roto, o el HTML de una SPA con 200, impide instalar | `curl -s <host>/manifest.webmanifest \| jq . \| head` | `brand_icons` |
| Si hay Cognito: `EmailSendingAccount: DEVELOPER` y Lambda `CustomMessage` con HTML de marca (`platform`) | Con el remitente por defecto, los correos de acceso salen sin marca y con límites bajos | plantilla SAM: `EmailConfiguration` y `LambdaConfig.CustomMessage` | solo nota |
| Sin URLs privadas con `?token` indexadas (consola) | Filtran datos | informe de páginas; eliminación temporal más `noindex` | `seo_private_noindex` |
| Sin sitemaps viejos; indexación solicitada en las páginas clave (consola) | Un sitemap viejo apunta a rutas que no existen; pedir indexación acorta la espera | Search Console → Sitemaps e Inspección de URL | solo nota |
