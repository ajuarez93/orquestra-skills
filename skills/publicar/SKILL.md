---
name: publicar
description: "Sube un build a TestFlight (iOS) o a Google Play (Android) por comando desde el repo de la app, y lo registra en la tarea de Orquestra (requiere el MCP de Orquestra). Úsala cuando el usuario pida publicar, subir un build, mandar a TestFlight o a Play, o invoque /publicar. `/publicar ios [scheme]` y `/publicar android [track]` (track por defecto internal). No envía a revisión de tienda ni asigna testers: eso se hace en la consola."
version: 0.1.0
---

# publicar

Automatiza la subida de builds que la base de conocimiento describe en "Publicación de apps por comando: TestFlight y Google Play". Todo corre en la Mac del usuario, con llaves que ya están en rutas conocidas. Responde en el idioma del usuario.

## Reglas generales
- **Nunca imprimas secretos**: ni el contenido de la llave `.p8`, ni el JSON de la cuenta de servicio, ni contraseñas del keystore. Solo rutas, Key ID e Issuer ID. No copies llaves a repos.
- **Tarea.** Deduce el folio de la rama (por ejemplo `feat/orq-123-algo` → ORQ-123) y confírmalo con `get_task`. Si la rama no trae folio, pregunta cuál tarea. Sin tarea no hay `mark_deployed`; pregunta antes de seguir.
- **Commits** sin firma ni mención de Claude o Anthropic, y solo si el usuario no pidió lo contrario. Sin push salvo que lo pida.
- **Requisitos:** MCP de Orquestra con `get_task`, `mark_deployed` y `update_task`. Si no están, detente y dilo.
- Al terminar una subida, deja `update_task` con `comment` (sin cambiar estatus ni pasar a "En revisión" sin que lo pidan): build o versionCode, entorno (testflight o internal), hora local y sha. Comando, no log completo.
- Si un paso falla, **detente** con el mensaje y la causa; no reintentes en bucle ni cambies de método a escondidas.
- Lo que solo se hace en consola se lista al final bajo **"Con José en Chrome"**: invitar la cuenta de servicio a la app en Play Console, asignar testers de TestFlight o de Play, enviar a revisión de tienda, declaraciones de Play (comerciante, seguridad de datos), aceptar acuerdos nuevos de Apple.
- Acota la salida de los comandos (`| tail -20`); nunca vuelques logs completos de xcodebuild o gradle.

## `/publicar ios [scheme]`

1. **Llave.** Debe existir `~/.appstoreconnect/private_keys/AuthKey_*.p8` (`ls`, sin leerla). Key ID es el sufijo del nombre del archivo. El Issuer ID sale de `~/.claude/snippets/apple-asc-key.md` si existe; si no, pídelo. Si no hay `.p8`, detente: "falta la llave de App Store Connect; se descarga una sola vez en App Store Connect → Usuarios y acceso → Claves".
2. **Proyecto y scheme.** Busca `*.xcworkspace` (fuera de `Pods/` y `.xcodeproj/`) y, si no hay, `*.xcodeproj` en el repo. Con `xcodebuild -list` toma el scheme del argumento; sin argumento, si hay uno solo úsalo y si hay varios pregunta.
3. **Tests.** Si el CLAUDE.md del repo define cómo correrlos, córrelos al simulador (`xcodebuild test` con ese comando) y detente si fallan. Si no los define, dilo en una línea y sigue.
4. **Build number.** Lee `CURRENT_PROJECT_VERSION` de `project.pbxproj` (todos los targets: app, extensiones, widgets) y súbelo en uno a todos con el mismo valor. **Nunca reutilices un build** ya subido; si el valor actual ya existe en App Store Connect, usa el siguiente. Si hay `agvtool`, pregúntate si aplica; si no, edita el pbxproj con `sed` limitado a esa clave.
5. **Archive.** Carpeta `~/Library/Developer/Xcode/Archives/<AAAA-MM-DD>/` (créala). 
   `xcodebuild -scheme <Scheme> -configuration Release -destination "generic/platform=iOS" -archivePath <carpeta>/<Scheme>.xcarchive -allowProvisioningUpdates archive | tail -20`.
   Si falla por firma o perfiles, detente y di cuál (cuenta de Xcode sin sesión, certificado, perfil).
6. **ExportOptions.plist** mínimo en el directorio temporal de la sesión (no en el repo): `method` = `app-store-connect`, `teamID` = `DEVELOPMENT_TEAM` del pbxproj, `destination` = `export`.
7. **Export.** Siempre con el PATH del sistema:
   `PATH=/usr/bin:/bin:/usr/sbin:/sbin xcodebuild -exportArchive -archivePath <xcarchive> -exportOptionsPlist <plist> -exportPath <carpeta de export> -allowProvisioningUpdates | tail -20`.
   El export firma con la sesión de Xcode del usuario; la llave con rol App Manager no puede exportar con certificados gestionados en la nube (403). Si falla con **"Copy failed"**, es el rsync de Homebrew (`/opt/homebrew/bin/rsync`) antes que `/usr/bin/rsync`: explica ese PATH y detente si ya iba con él. Si falla por firma, detente.
8. **Subir.** `xcrun altool --upload-app --type ios -f <ipa> --apiKey <KeyID> --apiIssuer <Issuer>`. Salida acotada. Una vez subido no se puede deshacer: confirma con el usuario antes de este paso si no lo pidió explícito.
9. **Commit del bump.** `git add` solo el pbxproj (y plists tocados) y commit `Build <n>: subida a TestFlight` (o el estilo del repo, con folio si lo usa). Anota el sha.
10. **Orquestra.** `mark_deployed` con `distId` de la distribución iOS de la tarea (`list_distributions`), `env: "testflight"` y el sha del commit del bump. Luego el comment del paso general.
11. **Cierra** con la versión (build), y **"Con José en Chrome"**: asignar testers en TestFlight, completar cumplimiento de exportación si Apple lo pide, enviar a revisión.

## `/publicar android [track]`

`track` por defecto `internal` (también `alpha`, `beta`, `production`; para `production` pide confirmación explícita).

1. **Firma.** Debe existir `keystore.properties` en la raíz del proyecto Android (sin leerlo). Si falta, detente: "falta keystore.properties; copia el de ~/Documents/Keystores/<producto>/ según su README". 
2. **Package y versión.** `applicationId` de `app/build.gradle(.kts)`. Si Play ya tiene ese `versionCode`, sube `versionCode` en uno antes de compilar; si no lo sabes, compila y deja que Play lo rechace (paso 4).
3. **Build.** `./gradlew bundleRelease | tail -20`. El AAB queda en `app/build/outputs/bundle/release/*.aab`. Si falla, detente con la causa.
4. **Subir** con el script del plugin (Edits API: insert → bundles.upload → tracks.update con notas → commit):
   `python3 <ruta de la skill>/scripts/play_upload.py <package> <aab> <track> --notes "<notas>"`
   - `<ruta de la skill>` es la carpeta de esta skill (`${CLAUDE_PLUGIN_ROOT}/skills/publicar` como plugin, o `~/.claude/skills/publicar` a mano).
   - Cuenta de servicio: `PLAY_SERVICE_ACCOUNT_JSON` o por defecto `~/Documents/Keystores/play-service-account.json`. Si no existe, detente.
   - Dependencias: `python3 -m pip install --user google-api-python-client google-auth` si el script dice que faltan.
   - Notas de versión: máximo 500 caracteres, `es-MX` por defecto (`--language`). Usa el mensaje del commit o el resumen de la tarea.
   - `--draft` si la app aún está en borrador en Play.
5. **Errores del script.** HTTP 401/403 o 404: la cuenta de servicio no tiene acceso a esa app. **Detente** y di que hay que invitarla en Play Console (Usuarios y permisos, permisos de lanzamiento sobre la app); el permiso puede tardar en propagarse. `versionCode` duplicado: sube `versionCode` en gradle y repite desde el paso 3.
6. **Commit** del cambio de `versionCode` si hubo, sin firma de Claude. Anota el sha (si no hubo commit nuevo, el de HEAD que se compiló).
7. **Orquestra.** `mark_deployed` con la distribución Android de la tarea, `env: "internal"` (con `track` distinto de internal, el entorno que corresponda: `play` solo en producción) y el sha. Luego el comment.
8. **Cierra** con el versionCode y **"Con José en Chrome"**: invitar la cuenta de servicio si faltaba, agregar testers al track, declaraciones pendientes, enviar a revisión.

## Cuándo NO usarla
Para builds de depuración, para publicar web o API (esos se despliegan con su propio flujo) o para enviar a revisión de tienda.
