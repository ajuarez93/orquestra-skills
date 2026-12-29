---
name: vigia
description: "Instala, revisa y quita el vigía de Orquestra (orquestra-qa-agent vigia) como LaunchAgent en la Mac, para que los eventos de la web despierten a la sesión de Claude Code que tiene la tarea (requiere el MCP de Orquestra y macOS). Úsala cuando el usuario pida dejar corriendo el vigía, ver si está vivo o quitarlo, o invoque /vigia instalar, /vigia estado o /vigia quitar. No la uses en otros sistemas ni para correr las pruebas de QA (eso es el daemon `start`)."
version: 0.1.1
---
<!-- agentes: -->
<!-- tools-mcp: create_task -->

# vigia

El vigía vigila el feed de eventos de Orquestra y, por cada evento de una tarea, despierta a la sesión de Claude Code que la tiene o deja un aviso. Sin el proceso, ningún evento de la web llega a una sesión. Esta skill lo deja corriendo con `launchd`. Responde en el idioma del usuario.

## Requisitos
- macOS y el paquete `orquestra-qa-agent` en versión 0.15.0 o mayor (trae el comando `vigia`).
- El MCP de Orquestra conectado y la configuración del agente en `~/.orquestra/` (token del usuario). Si falta, pide al usuario emparejar la Mac con `npx orquestra-qa-agent pair <código> --name "<nombre>"` (una sola vez, según el README del paquete).
- Las reglas del usuario mandan sobre esta skill.

## Reglas
- Pide confirmación **antes** de escribir el plist, de cargarlo y de borrarlo.
- Pregunta en el chat (`AskUserQuestion` con 2-4 opciones, o texto).
- Todo cambio de `statusId` lleva `comment`. Nunca muevas una tarea a "Listo".
- Acota la salida (`| tail -20`, `| head`, `| grep`). Nunca imprimas el token ni el contenido de la configuración.
- Si un paso falla, **detente** y di la causa.

## Datos del vigía
- Label: `me.orquestra.vigia`. Plist: `~/Library/LaunchAgents/me.orquestra.vigia.plist`.
- Log: `~/.orquestra/vigia.log`.
- Estado: `~/.orquestra/vigia-state.json` y `~/.orquestra/vigia-cursor.json`. Avisos de respaldo: `~/.orquestra/vigia-avisos.md`.
- Mapa de sesiones: `~/.orquestra/sessions.json` (lo escribe `/relevo`).
- Dominio de `launchctl`: `gui/$(id -u)`.

## `/vigia instalar`

1. **Comprobar el paquete.**
   1. `command -v orquestra-qa-agent` da la ruta fija (`<ruta>`). `launchd` corre en un entorno mínimo y no resuelve `npx` bien; por eso se usa la instalación global.
   2. Si no hay ruta, ofrece `npm install -g orquestra-qa-agent` y espera el sí.
   3. Versión: `npm ls -g orquestra-qa-agent --depth=0 | tail -3`. Si es menor que 0.15.0, ofrece `npm install -g orquestra-qa-agent@latest`.
2. **Ver si ya corre.** `launchctl print gui/$(id -u)/me.orquestra.vigia 2>&1 | head -5`. Si ya está cargado, dilo y pregunta si reinstalar (primero `bootout`).
3. **Mostrar el plist y pedir confirmación.** Escríbelo con estos valores y muéstralo al usuario antes:
   ```xml
   <?xml version="1.0" encoding="UTF-8"?>
   <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
   <plist version="1.0"><dict>
     <key>Label</key><string>me.orquestra.vigia</string>
     <key>ProgramArguments</key><array>
       <string><ruta></string>
       <string>vigia</string>
     </array>
     <key>EnvironmentVariables</key><dict>
       <key>PATH</key><string><carpeta de node>:/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin</string>
     </dict>
     <key>RunAtLoad</key><true/>
     <key>KeepAlive</key><true/>
     <key>StandardOutPath</key><string><HOME>/.orquestra/vigia.log</string>
     <key>StandardErrorPath</key><string><HOME>/.orquestra/vigia.log</string>
   </dict></plist>
   ```
   - `<carpeta de node>` sale de `dirname "$(command -v node)"`. El vigía lanza `claude`, así que también debe estar en ese PATH: agrega `dirname "$(command -v claude)"` si es otra carpeta.
   - Usa rutas absolutas expandidas; `launchd` no expande `~` ni `$HOME`.
   - Pregunta: "¿Escribo este plist?" Opciones: "Sí, escribir y cargar", "Cambiar algo", "Cancelar".
4. **Escribir y cargar.**
   1. `mkdir -p ~/.orquestra ~/Library/LaunchAgents` y escribe el plist.
   2. `plutil -lint ~/Library/LaunchAgents/me.orquestra.vigia.plist`. Si falla, **detente**.
   3. `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/me.orquestra.vigia.plist`.
5. **Revisar el log.** Espera unos segundos y corre `tail -20 ~/.orquestra/vigia.log`. Si hay un error de token, de configuración o de `claude` no encontrado, dilo y propón el arreglo. Confirma el proceso con `pgrep -fl "orquestra-qa-agent.*vigia" | head -3`.
6. **Registrar la sesión actual.** Si hay una tarea En progreso en esta sesión, haz el paso "Registrar la sesión" de la skill `/relevo` con su folio. Sin tarea En progreso, dilo y sigue: el mapa es opcional.
7. **Prueba de punta a punta.**
   1. Pide al usuario una tarea de prueba (o crea una con `create_task` si él lo pide) y que escriba un comentario en ella desde la web. Si no hay tarea de prueba, no uses una real sin permiso.
   2. Sigue el log: `tail -20 ~/.orquestra/vigia.log`, con pausas, hasta ver el evento (máximo ~1 minuto).
   3. Reporta uno de estos resultados: la sesión despertó (`claude -p --resume` lanzado), llegó el aviso (liga a la tarea) o no pasó nada, con el último motivo del log. Un evento de otro agente o `decision.requested` se salta por diseño.
   4. Recuerda al usuario: el vigía despierta sesiones ya terminadas; no interrumpe una sesión viva. Entre eventos de la misma tarea espera 5 minutos.

## `/vigia estado`

1. Proceso: `launchctl print gui/$(id -u)/me.orquestra.vigia 2>&1 | grep -E "state|pid|last exit" | head -5` y `pgrep -fl "orquestra-qa-agent.*vigia" | head -3`.
2. Log reciente: `tail -20 ~/.orquestra/vigia.log`.
3. Sesiones registradas: lee `~/.orquestra/sessions.json` y muestra por folio la cantidad de sesiones, su `label` y la antigüedad de `updatedAt`. No muestres otros campos sensibles.
4. Último aviso de respaldo, si existe: `tail -5 ~/.orquestra/vigia-avisos.md`.
5. Resume en una línea: "vivo", "caído" o "no instalado", con la causa probable y qué comando sigue.

## `/vigia quitar`

1. Pide confirmación: "¿Detengo y borro el vigía?" Opciones: "Sí, quitar", "Solo detener", "Cancelar".
2. `launchctl bootout gui/$(id -u)/me.orquestra.vigia`.
3. Con "Sí, quitar", borra el plist: `rm ~/Library/LaunchAgents/me.orquestra.vigia.plist`.
4. No borres `~/.orquestra/` (token, sesiones, estado). Di que se queda.
5. Confirma con `launchctl print gui/$(id -u)/me.orquestra.vigia 2>&1 | head -2`: debe decir que no existe.

## Cuándo NO usarla
- En Linux o Windows.
- Para las corridas de QA: eso es `orquestra-qa-agent start`.
- Para editar el mapa de sesiones a mano: lo escribe `/relevo`.
