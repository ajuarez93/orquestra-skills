# Patrones de barrido por plataforma

Comandos de `auditar`. Corre cada uno **por carpeta de la app** y con `head`; cuenta primero con `grep -c` o `-l` si la salida puede ser grande. Sustituye `<APP>` por la raíz de la app y `<FUENTE>` por el archivo de tokens (el de `sourceRef`) para excluirlo.

## Exclusiones comunes
- Carpetas: `node_modules`, `build`, `dist`, `.next`, `Pods`, `DerivedData`, `.gradle`, `.git`, `coverage`, `public/assets`, `assets`, `generated`, `__tests__`, `tests`, `test`, `fixtures`, `.storybook`, `Preview Content`.
- Archivos: `*.svg`, `*.png`, `*.jpg`, `*.lock`, `package-lock.json`, `yarn.lock`, `Package.resolved`, `*.min.*`, `*.test.*`, `*.spec.*`, `*Tests.swift`, `*Preview*.swift`, `*Previews.swift`.
- Siempre la fuente de tokens (`<FUENTE>`).

Opciones base de grep (úsalas en todos): 
```
GREP="grep -rnE --exclude-dir={node_modules,build,dist,.next,Pods,DerivedData,.gradle,.git,coverage,assets,generated,__tests__,tests,test,fixtures,.storybook} --exclude={*.svg,*.lock,package-lock.json,Package.resolved,*.min.*,*.test.*,*.spec.*,*Tests.swift,*Preview*.swift,<FUENTE>}"
```
Con `grep` de macOS la llave `{a,b}` la expande zsh. Si usas `rg`, equivale a `rg -n -g '!node_modules' -g '!build' ...`.

## Web (CSS, JSX, HTML, Tailwind)
Extensiones: `--include=*.{css,scss,jsx,tsx,js,ts,html,vue}`.

| Qué | Comando (añade `<APP>/src | head -60`) |
|---|---|
| Hex | `$GREP --include=*.{css,scss,jsx,tsx,js,ts,html} '#[0-9a-fA-F]{3,8}\b'` |
| rgb / rgba | `$GREP '\brgba?\([^)]*\)'` |
| hsl / hsla | `$GREP '\bhsla?\([^)]*\)'` |
| Tailwind arbitrario (color) | `$GREP "(bg\|text\|border\|ring\|fill\|stroke\|from\|to\|via)-\[#?[0-9a-zA-Z(),.%]+\]"` |
| Radios | `$GREP 'border-radius:\s*[0-9.]+(px\|rem)'` y, en JSX, `$GREP 'borderRadius:\s*[0-9]+'` |
| Fuentes | `$GREP 'font-family:' ` y `$GREP 'fontFamily:\s*['\"]'` |
| Sombras | `$GREP 'box-shadow:\|boxShadow:\s*['\"`]'` |
| Espaciados | `$GREP '(padding\|margin\|gap):\s*[0-9.]+(px\|rem)'` (solo si hay escala; ver SKILL) |
| Estilos inline | `$GREP 'style=\{\{' -c` para dimensionar; luego los hex dentro |

Ejemplo completo (hex, fuera de la fuente, acotado):
```
cd <APP> && grep -rnE '#[0-9a-fA-F]{3,8}\b' src --include=*.css --include=*.jsx --include=*.js --include=*.html \
  --exclude-dir=node_modules --exclude-dir=dist --exclude=theme.js | head -60
```
Cuenta por archivo: `... | cut -d: -f1 | sort | uniq -c | sort -rn | head -15`.

Falsos positivos de hex: anclas (`href="#top"`), ids de CSS (`#header`), entidades (`&#39;`), colores de commits. Descarta lo que no esté en una propiedad de color.

## iOS (Swift)
Extensiones: `--include=*.swift`. Carpeta: la de la app (por ejemplo `Orquestra/`), no la raíz del repo.

| Qué | Patrón |
|---|---|
| `Color(red:` | `'Color\(red:'` |
| `Color(hex:` y `UIColor(hex:` | `'(Color\|UIColor)\(hex:'` |
| `UIColor(` | `'UIColor\((red\|white\|hue)'` |
| Hex en cadenas | `'"#?[0-9a-fA-F]{6,8}"'` |
| Colores del sistema usados como marca | `'\.(red\|blue\|green\|orange)\b'` (revisar a mano: pueden ser válidos) |
| Radios | `'\.cornerRadius\([0-9.]+\)\|cornerRadius:\s*[0-9.]+'` |
| Espaciados | `'\.padding\([0-9.]+\)\|spacing:\s*[0-9.]+'` (solo con escala) |
| Fuentes | `'\.font\(\.system\(size:\s*[0-9.]+\|Font\.custom\("'` |
| Sombras | `'\.shadow\(color:'` |

Ejemplo: `cd <APP> && grep -rnE 'Color\(red:|(Color|UIColor)\(hex:|\.cornerRadius\([0-9.]+\)' . --include=*.swift --exclude=OrchColors.swift --exclude='*Preview*' | head -60`

## Android (Kotlin / Compose / XML)
Extensiones: `--include=*.kt --include=*.xml`. Carpeta: `app/src/main`.

| Qué | Patrón |
|---|---|
| `Color(0x…)` | `'Color\(0x[0-9a-fA-F]{6,8}\)'` |
| `Color.parseColor` | `'Color\.parseColor\("'` |
| Hex en XML | `'#[0-9a-fA-F]{3,8}\b'` en `res/**/*.xml` excepto `res/values/colors.xml` (si es la fuente) |
| `.dp` sueltos | `'[0-9]+(\.[0-9]+)?\.dp'` (solo con escala; en `RoundedCornerShape\([0-9]+\.dp` sí cuenta como radio) |
| `.sp` sueltos | `'[0-9]+\.sp'` |
| Fuentes | `'FontFamily\(\|fontFamily ='` |

Ejemplo: `cd <APP>/app/src/main && grep -rnE 'Color\(0x[0-9a-fA-F]{6,8}\)|RoundedCornerShape\([0-9]+\.dp' . --include=*.kt --exclude=Color.kt | head -60`

## Landing y artifact HTML
Un solo archivo o carpeta pequeña: `grep -nE '#[0-9a-fA-F]{3,8}\b|rgba?\(' archivo.html | head -60`. La fuente de tokens es el bloque `:root` (y su bloque oscuro) del mismo archivo; todo lo demás debe usar `var(--token)`. Colores dentro de `<svg>` de logo se ignoran.

## Usos de token

Para la adopción hace falta contar cuántas veces el código **usa** un token, no solo los literales. Arma la lista de símbolos con los `sourceRef` de `list_design_tokens` (el nombre con que el código referencia cada token) y cuenta sus apariciones fuera de la fuente de tokens, con las mismas exclusiones del barrido:

| Plataforma | Qué se cuenta | Comando (acotado) |
|---|---|---|
| Web (CSS) | `var(--<token>)` | `grep -rnoE 'var\(--[a-z0-9-]+\)' <carpetas> --include='*.css' --include='*.jsx' --include='*.tsx' \| wc -l` |
| Web (JS/JSX) | El objeto del tema que indique `sourceRef` (por ejemplo `COLOR.brand`) | `grep -rnoE '\b<OBJETO>\.[A-Za-z0-9_]+' <carpetas> \| wc -l` |
| Web (Tailwind) | Clases del tema definidas en `tailwind.config` (`bg-brand`, `text-danger`) | `grep -rnoE '\b(bg\|text\|border\|ring\|fill\|stroke)-(<nombres del tema>)\b' <carpetas> \| wc -l` |
| iOS | Las constantes del tema (`Color.orchPrimary`, según `sourceRef`) | `grep -rnoE '\.<prefijo>[A-Z][A-Za-z0-9]+' <carpeta de la app> --include='*.swift' \| wc -l` |
| Android | Las constantes del tema (`OrqBrand`), `MaterialTheme.colorScheme.…` y `@color/…` | `grep -rnoE '\b<Prefijo>[A-Z][A-Za-z0-9]+\|MaterialTheme\.colorScheme\.[a-zA-Z]+\|@color/[a-z0-9_]+' <carpeta de la app> \| wc -l` |

- Cuenta solo símbolos que existan como token registrado; un nombre parecido que no esté en `list_design_tokens` no suma.
- Saca del conteo los archivos de la fuente de tokens (ahí se definen, no se usan).
- Si los `sourceRef` son vagos y no dan el símbolo, no hay forma fiable de contar: la adopción queda `no verificado`.

## Distancia de color
Normaliza a RGB 0 a 255 y calcula `d = sqrt((r1-r2)² + (g1-g2)² + (b1-b2)²)`. Umbrales del skill: `d ≤ 12` cercano; `13 ≤ d ≤ 30` parecido (solo se menciona); `d > 30` sin relación. Con alfa distinto, compara color y alfa por separado y exige alfa igual (±0.02). Cálculo rápido: `node -e 'const h=s=>s.slice(1).match(/../g).map(x=>parseInt(x,16));const a=h("#2e6fd1"),b=h("#2f6fd0");console.log(Math.hypot(...a.map((v,i)=>v-b[i])).toFixed(1))'`.
Radios: cercano si la diferencia es ≤ 1 px.

## Excepciones por defecto
No cuentan como hallazgo:
- `transparent`, `currentColor`, `inherit`, `initial`, `unset`, `none`, `0`, `Color.clear`, `Color.Transparent`, `UIColor.clear`.
- `#fff`/`#ffffff` y `#000`/`#000000` (y `Color.white`, `Color.black`, `Color.White`, `Color.Black`) **solo si el proyecto lo decide**; por defecto se reportan como `sin token` de baja prioridad. Pregunta una vez y recuérdalo en la nota de cobertura.
- Radios `0` y `50%` (círculo), `999px`/`9999px` si existe `radius-pill`.
- Valores dentro de la fuente de tokens, de tests y fixtures, previews y código generado.
- Valores dinámicos (color calculado, elegido por el usuario o recibido en datos).
- Lista propia del proyecto: si existe `.orquestra-tokens-ignore` (un patrón por línea) o la nota `Tokens: excepciones`, léela y aplícala; no la crees sin que el usuario lo pida.
