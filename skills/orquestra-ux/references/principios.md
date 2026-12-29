# Principios, lista por pantalla y brief del auditor

Referencia de `orquestra-ux`. Los principios son generales; lo propio de cada proyecto está en su perfil de UX.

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

## Brief del auditor

Texto para el subagente independiente. Sustituye lo que está entre `< >` y **no agregues nada sobre cómo funciona la app**.

```
Eres <puesto del usuario principal, en una frase, con lo que NO sabe>. Es la primera vez que usas esta aplicación y nadie te la explicó.

Cómo entrar: <URL o app>. Usuario: <usuario de prueba>. No uses otra cuenta ni cambies datos fuera de los encargos.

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

Informe, máximo 40 líneas: por encargo, logrado o no, pasos y dónde te trabaste; después la lista de hallazgos, uno por línea: pantalla | qué pasó | qué esperabas | captura o ruta.
```

El agente reporta lo que vivió. La categoría, el impacto, la gravedad y el esfuerzo los pone quien orquesta, con el perfil y el código a la vista.
