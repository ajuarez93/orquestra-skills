# Lugares públicos de una marca

Campos, límites y tamaños por plataforma. **Ninguna cifra de esta tabla se verificó en vivo desde el MCP**: las plataformas cambian sus límites y diseños. Todas son referencia y se confirman en la pantalla de edición antes de aplicar; por eso cada fila lleva «revisar en la plataforma». Si la plataforma muestra otro límite, gana el de la plataforma y se corrige este archivo.

`rules.maxChars` de `list_channels` es el límite de **una publicación** (por ejemplo 2200 en Instagram y TikTok, 3000 en LinkedIn). **No aplica a la bio.**

## Landing

| Campo | Límite o tamaño | Dónde se edita |
|---|---|---|
| `title` | ~60 caracteres visibles en buscadores (revisar en la plataforma) | Código de la landing (hook de SEO por ruta) |
| `meta description` | ~160 caracteres (revisar en la plataforma) | Código de la landing |
| `og:title`, `og:description`, `og:url` | igual que title y description; URL = host canónico | Código de la landing |
| `og:image` | 1200×630, URL absoluta | Carpeta pública de la landing |
| Logo / favicon | `favicon.svg`, `apple-touch-icon` 180, `icon-192`, `icon-512` | Carpeta pública de la landing (detalle en `orquestra-seo`) |

## Tiendas

| Plataforma | Campo | Límite o tamaño | Dónde se edita |
|---|---|---|---|
| App Store | Nombre | 30 caracteres (revisar en la plataforma) | App Store Connect → Información de la app |
| App Store | Subtítulo | 30 caracteres (revisar en la plataforma) | App Store Connect → Información de la app |
| App Store | Texto promocional | 170 caracteres (revisar en la plataforma) | App Store Connect → versión (se cambia sin nueva versión) |
| App Store | Descripción | 4000 caracteres (revisar en la plataforma) | App Store Connect → versión (pide nueva versión) |
| App Store | Icono | 1024×1024, sin transparencia (revisar en la plataforma) | Dentro del build; el de la ficha lo toma del binario |
| App Store | Capturas | según el tamaño de dispositivo que pida la consola (revisar en la plataforma) | App Store Connect → versión |
| Google Play | Nombre de la app | 30 caracteres (revisar en la plataforma) | Play Console → Ficha de Play Store principal |
| Google Play | Descripción corta | 80 caracteres (revisar en la plataforma) | Play Console → Ficha de Play Store principal |
| Google Play | Descripción completa | 4000 caracteres (revisar en la plataforma) | Play Console → Ficha de Play Store principal |
| Google Play | Icono | 512×512 PNG (revisar en la plataforma) | Play Console → Ficha de Play Store principal |
| Google Play | Gráfico de funciones | 1024×500 (revisar en la plataforma) | Play Console → Ficha de Play Store principal |

## Perfiles sociales

| Red | Campo | Límite o tamaño | Dónde se edita |
|---|---|---|---|
| Facebook (página) | Nombre | sin límite fijo conocido; revisar en la plataforma | Página → Configuración → Información de la página |
| Facebook (página) | Descripción corta («Introducción») | ~101 caracteres (revisar en la plataforma) | Página → Editar información |
| Facebook (página) | Foto de perfil / portada | perfil 320×320 mínimo; portada ~820×312 (revisar en la plataforma) | Página (el avatar se recorta en círculo) |
| Instagram | Nombre | 30 caracteres (revisar en la plataforma) | Editar perfil |
| Instagram | Usuario (@) | 30 caracteres (revisar en la plataforma) | Editar perfil |
| Instagram | Bio | 150 caracteres (revisar en la plataforma) | Editar perfil |
| Instagram | Foto de perfil | 320×320 mínimo, se muestra en círculo (revisar en la plataforma) | Editar perfil |
| TikTok | Usuario (@) | 24 caracteres (revisar en la plataforma) | Editar perfil |
| TikTok | Bio | 80 caracteres (revisar en la plataforma) | Editar perfil |
| TikTok | Foto de perfil | 200×200 mínimo (revisar en la plataforma) | Editar perfil |
| LinkedIn (página) | Nombre | 100 caracteres (revisar en la plataforma) | Página → Editar página |
| LinkedIn (página) | Eslogan | 120 caracteres (revisar en la plataforma) | Página → Editar página |
| LinkedIn (página) | Acerca de | 2000 caracteres (revisar en la plataforma) | Página → Editar página |
| LinkedIn (página) | Logo / portada | logo 300×300; portada 1128×191 (revisar en la plataforma) | Página → Editar página |
| X | Nombre | 50 caracteres (revisar en la plataforma) | Editar perfil |
| X | Usuario (@) | 15 caracteres (revisar en la plataforma) | Configuración → Tu cuenta |
| X | Bio | 160 caracteres (revisar en la plataforma) | Editar perfil |
| X | Foto / cabecera | foto 400×400; cabecera 1500×500 (revisar en la plataforma) | Editar perfil |
| YouTube | Nombre del canal | 50 caracteres (revisar en la plataforma) | YouTube Studio → Personalización |
| YouTube | Handle | 30 caracteres (revisar en la plataforma) | YouTube Studio → Personalización |
| YouTube | Descripción | 1000 caracteres (revisar en la plataforma) | YouTube Studio → Personalización |
| YouTube | Foto / banner | foto 800×800; banner 2048×1152 (revisar en la plataforma) | YouTube Studio → Personalización |

## Código y paquetes

| Lugar | Campo | Límite o tamaño | Dónde se edita |
|---|---|---|---|
| GitHub (usuario u organización) | Nombre, bio o descripción | bio ~160 caracteres (revisar en la plataforma) | Perfil o Settings de la organización |
| GitHub | Avatar | cuadrado, 500×500 recomendado (revisar en la plataforma) | Perfil o Settings de la organización |
| GitHub (repo) | Descripción y sitio web | ~350 caracteres (revisar en la plataforma) | Repo → About |
| npm | `description`, `homepage`, `repository` | sin límite fijo conocido; revisar en la plataforma | `package.json` y nueva publicación |

## Reglas al recortar
- Recorta por palabra completa, sin cortar a media palabra y sin perder el nombre exacto de la marca.
- Cuenta caracteres con la herramienta (`printf %s "$texto" \| wc -m`), no a ojo; los emojis y algunos acentos cuentan distinto según la plataforma.
- El enlace de la bio es siempre el canónico de la ficha, sin parámetros de seguimiento salvo que el usuario los pida.
- Un avatar cuadrado se prepara con margen: la mayoría de las redes lo recortan en círculo.
