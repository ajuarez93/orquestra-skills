# Principios, lista por pantalla y brief del auditor

Referencia de `orquestra-ux`. Incluye las reglas de inventario, evidencia, captura y rendimiento de `auditar` y `revisar`. Los principios son generales; lo propio de cada proyecto está en su perfil de UX.

## Principios

1. **Cada pantalla tiene un propósito.** Responde al menos una pregunta del perfil. Un componente que no aporta al usuario se cuestiona.
2. **Información, no solo datos.** Una métrica o una gráfica dice qué significa y si importa, no solo el número.
3. **Divulgación progresiva.** Primero lo esencial para el usuario principal; el detalle técnico, bajo demanda y a un paso.
4. **Lenguaje del usuario.** Nada de nombres internos. El término técnico necesario se explica donde aparece, sin perder precisión.
5. **Jerarquía clara.** Lo más importante se ve primero; una acción principal por pantalla, fácil de identificar.
6. **Navegación predecible.** Lo mismo está siempre en el mismo lugar y se llama igual; el usuario sabe dónde está y cómo volver.
7. **Mínima carga.** Menos pasos, menos campos, menos texto. Valores por defecto razonables.
8. **Consistencia.** Mismos componentes, mismos tokens y un color con un solo significado en toda la app.
9. **Todos los estados diseñados.** Carga, error, sin datos y éxito.
10. **Gráficas y mapas que explican.** Título que dice la conclusión, ejes y unidades legibles, leyenda, y el dato no depende solo del color.
11. **Accesible.** WCAG 2.2 nivel AA.
12. **Adaptable.** Sirve en el dispositivo principal y funciona en el de consulta rápida.

## Lista por pantalla

Para `auditar` (segunda pasada) y `revisar`. Cada punto: `cumple`, `no cumple` o `no verificado`, con evidencia.

### Propósito y contenido
- [ ] Se entiende en 5 segundos para qué es la pantalla y qué se puede hacer.
- [ ] Responde al menos una pregunta del perfil; se puede decir cuál.
- [ ] No hay palabras internas del perfil ni claves de código en textos, etiquetas, filtros o mensajes.
- [ ] Los números llevan unidad, período y, si aplica, qué tan confiables son.
- [ ] El detalle avanzado está disponible sin ocupar el primer plano.

### Acciones y navegación
- [ ] Hay una acción principal y se distingue de las secundarias.
- [ ] Los filtros dicen qué filtran, muestran lo aplicado y se pueden quitar de una vez.
- [ ] El usuario sabe dónde está y puede volver sin perder lo que hizo.
- [ ] Las acciones destructivas piden confirmación o se pueden deshacer.

### Estados
- [ ] Carga: indica que algo pasa y no salta el contenido al llegar.
- [ ] Error: dice qué pasó en lenguaje del usuario y qué hacer; no muestra códigos ni trazas.
- [ ] Sin datos: explica por qué está vacío y cuál es el siguiente paso.
- [ ] Éxito: confirma lo hecho.

### Accesibilidad (WCAG 2.2 AA)
- [ ] Contraste: texto 4.5:1; texto grande, íconos y bordes de controles 3:1.
- [ ] Todo se opera con teclado, con foco visible y no tapado por barras fijas.
- [ ] Objetivos táctiles de 24×24 px CSS como mínimo en web; 44 pt en iOS y 48 dp en Android según las guías de cada plataforma.
- [ ] Campos con etiqueta visible; errores de formulario descritos en texto y junto al campo.
- [ ] La información no depende solo del color (estado con ícono o texto).
- [ ] Imágenes e íconos con función tienen nombre accesible; las gráficas tienen alternativa (tabla o resumen).
- [ ] El contenido se reacomoda a 320 px de ancho y con texto al 200 % sin scroll horizontal.
- [ ] Lo que se arrastra tiene alternativa con un solo toque o clic.

### Consistencia y adaptación
- [ ] Usa componentes y tokens existentes; no hay variantes nuevas sin motivo.
- [ ] Los colores con significado coinciden con el perfil.
- [ ] En el dispositivo de consulta rápida: sin desbordes, texto legible y la acción principal alcanzable.

## Inventario

Solo `auditar`.

- **App.** `list_design_apps`. Con una, se omite `app`. Con varias, se usa la que nombró el usuario; si no nombró una y más de una tiene la plataforma, se pregunta.
- **Fuentes.** `get_design_status` y `list_design_nav` (`platform`, `tree: true`). Las rutas del repo salen del router en web, las vistas en iOS o los destinos de navegación en Android, con comandos acotados.
- **Con nodos:** la base son los nodos de pantalla. Si hay repo, se compara con sus rutas:
  - Está en el repo y no en el registro: se agrega al recorrido y se informa.
  - Está en el registro y no en el repo: se busca en la app; si no aparece, se informa como posible registro viejo.
  - `get_design_status` marca elementos desactualizados: se dice cuántos.
- **Sin nodos:** rutas del repo, y se ofrece la guía de `get_design_flow`.
- **Sin repo:** solo el registro, y se dice que no se comparó.
- **Sin nodos ni repo:** los menús visibles de la app; el informe dice `inventario parcial`.
- La skill informa las diferencias; no edita nodos.
- **`revisor-ux` no recibe el inventario.** Encontrar las pantallas es parte de lo que se mide. Recorre lo que piden sus encargos; la sesión que orquesta revisa en la segunda pasada las pantallas que él no alcanzó.

## Evidencia

Cada hallazgo de `auditar` y `revisar` dice su tipo, la pantalla (o URL) y el dispositivo.

- `medido`: se observó en la app o lo dio una herramienta, y otra persona puede repetirlo.
- `hipótesis`: se infirió. Incluye toda lectura de código sin uso real.
- **`bloquea` exige `medido`.** Antes de entregar, la sesión que orquesta repite los pasos de cada `bloquea`. Reproducir es confirmar en la pantalla lo que el revisor describió; no hace falta que la sesión también se confunda, porque ya conoce la app.
  - Se reproduce: queda `bloquea` y `medido`, y la captura se guarda en un archivo temporal fuera del repo.
  - No se reproduce: pasa a `hipótesis` y `estorba`, con la nota `posible bloqueo, no reproducido`. Sigue en la tabla y no crea tarea, salvo que el usuario la pida.

## Captura

La toma y la sube la sesión que orquesta. **Regla única: todo `bloquea` aprobado lleva su captura adjunta** (en `revisar`, todo `bloquea`). Si no se logra, el informe dice `captura no adjunta: <motivo>` y se declara incompleto.

Cómo obtener el archivo:
- **Web:** la tool `computer` de Chrome, acción `screenshot` o `zoom` con `save_to_disk: true`; devuelve la ruta de un jpg.
- **iOS (simulador), vía prevista:** `xcrun simctl io booted screenshot <archivo>`.
- **Android (emulador), vía prevista:** `adb exec-out screencap -p > <archivo>`.

Si la vía no deja un archivo, es `captura no adjunta`.

| | `auditar` | `revisar` |
|---|---|---|
| Cuándo se sube | Tras el visto bueno | Al dejar el resultado; este modo no tiene visto bueno y ya escribe en la tarea |
| Dónde | Nodo de la pantalla (`add_design_screenshot`, con `platform` y `key`); si no hay o está lleno, la nota de la auditoría (`add_attachment`) | La tarea revisada, con `add_attachment`. No va al nodo: es un cambio aún sin aprobar |

| Caso | Qué se hace |
|---|---|
| Más de 5 MB (tope del nodo, que admite 12 capturas png, jpg o webp) | Repetir con `zoom` sobre la zona; si sigue igual y mide hasta 15 MB, a la nota |
| Formato no válido | Volver a tomarla en png o jpg |
| Error al subir | Un reintento, después la nota; si también falla, `captura no adjunta` |
| Visto bueno parcial | Solo se suben las capturas de los hallazgos aprobados |
| Sin nota (MCP viejo o el usuario no la quiere) | A la tarea del hallazgo o al doc que la reemplace; si no hay ninguno, `captura no adjunta` |
| App con sesión y sin usuario de prueba | No se entra con otra cuenta ni se captura. Se pide el usuario; sin él, se auditan solo las pantallas públicas y lo demás es lectura de código (`hipótesis`) |

No borres capturas ni crees nodos para subirlas. **Nunca captures datos de clientes.**

## Rendimiento

Solo `auditar` y solo web. `revisar` no lo consulta: PageSpeed mide la URL publicada, no la rama. iOS, Android, escritorio y lo que está detrás de un inicio de sesión no se miden. La medición es móvil y de la URL del dominio de la distribución.

1. Usa la distribución web cuyo dominio coincide con la URL auditada. Si ninguna coincide (por ejemplo, localhost), `no medido`.
2. Si la última medición (`get_pagespeed`) tiene 7 días o menos, úsala. Si no hay o es más vieja, avisa al usuario y llama a `measure_pagespeed`.
3. Medir **es una escritura**, porque cambia el estado de la distribución. Es la única permitida antes del visto bueno; basta el aviso.
4. Espera hasta 2 minutos, mientras sigue la auditoría. Un 409 indica que ya hay una en curso: espera esa. Si falla o no termina, no la repitas: usa la anterior con su fecha y la marca `más de 7 días`, o `no medido` si no hay.

Umbrales por defecto ([Web Vitals](https://web.dev/articles/vitals)): **LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1**. El perfil puede cambiarlos; una métrica ausente o ilegible en el perfil usa el valor por defecto, y se dice.

| Dato | Comparación | Si supera el umbral |
|---|---|---|
| Usuarios reales (`field`, percentil 75) | LCP, INP y CLS | Hallazgo `medido`, `estorba`, impacto medio |
| Laboratorio, si falta el dato real | Solo LCP y CLS; aclara que es una corrida, no un percentil 75 | Hallazgo `medido (laboratorio)`, `estorba`, impacto bajo |
| INP sin dato real | No se compara; TBT no lo sustituye | `no medido` |

- Un hallazgo por métrica, categoría `rendimiento`. Nunca `bloquea`. Un valor igual al umbral cumple.
- Cita URL, dispositivo (móvil), fecha y fuente. Vale solo para la URL medida. Si `field.source` es `origin`, di que el dato es de todo el dominio.

## Brief del auditor

Texto para el subagente independiente. Sustituye lo que está entre `< >` y **no agregues nada sobre cómo funciona la app ni la lista de sus pantallas**.

```
Eres <puesto del usuario principal, en una frase, con lo que NO sabe>. Es la primera vez que usas esta aplicación y nadie te la explicó.

Cómo entrar: <URL o app>. Dispositivo: <escritorio, ancho móvil de 390 px, simulador o emulador>. Usuario: <usuario de prueba>. No uses otra cuenta ni cambies datos fuera de los encargos.

Encargos (hazlos en orden, como lo haría esa persona):
1. <pregunta del perfil convertida en encargo>
2. <…>

Mientras trabajas, anota en el momento:
- Qué esperabas que pasara y qué pasó.
- Cada palabra que no entendiste.
- Cada vez que dudaste dónde hacer clic o volviste atrás.
- Cuántos pasos te tomó cada encargo y si lo lograste.
- Lo que te pareció de más o te distrajo.

No leas el código ni la documentación. No supongas lo que quiso hacer el equipo. Si no logras un encargo en 3 minutos, déjalo y anótalo como no logrado.

Informe, máximo 40 líneas: por encargo, logrado o no, pasos y dónde te trabaste; después la lista de hallazgos, uno por línea: pantalla o URL | dispositivo | qué pasó | qué esperabas | medido o hipótesis | captura o ruta. "medido" es lo que viste al usar la app; "hipótesis" es lo que supones.
```

El agente reporta lo que vivió. La categoría (incluida `rendimiento`, que sale de la medición), el impacto, la gravedad y el esfuerzo los pone quien orquesta, con el perfil y el código a la vista.
