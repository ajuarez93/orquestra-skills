# Plantilla del perfil de UX

Es el contenido del doc `Perfil de UX – <proyecto>` (`type: convention`). Máximo 2500 caracteres: debe caber en `get_coding_context`. Solo lo propio del proyecto; los principios generales viven en `principios.md`. Cada afirmación sobre el usuario termina con `(confirmado: <fuente>)` o `(hipótesis)`.

```markdown
# Perfil de UX – <proyecto>

Aplica a toda tarea que toque interfaz. Es criterio de aceptación, no sugerencia.

## Para quién
- **Principal:** <puesto>. Decide <qué decide con la app>. No se le puede exigir saber <conocimiento>. (hipótesis)
- **Secundario:** <puesto>. Necesita <detalle avanzado>. Lo avanzado va bajo demanda y no estorba al principal. (hipótesis)

## Preguntas que la app responde rápido
1. <¿Qué está pasando?>
2. <¿Dónde?>
3. <¿Me afecta?>
4. <¿Desde cuándo?>
5. <¿Qué tan confiable es el dato?>
6. <¿Qué reviso ahora?>
Cada pantalla ayuda a responder al menos una. Si no, se cuestiona la pantalla.

## Lenguaje
- Idioma y tono: <español natural, sin tecnicismos>.
- Nunca en la interfaz: nombres de tablas, modelos, procesos o claves internas.
- Términos: `<término interno>` → «<lo que ve el usuario>»; `<…>` → «<…>».
- Término técnico necesario: se explica en contexto (ayuda breve junto al dato).

## Dispositivos
- Principal: <escritorio y laptop, para analizar y decidir>.
- Consulta rápida: <móvil, en campo>. Debe funcionar; no necesita todo.

## Referencias (principios, no copias)
- <Producto>: <principio que se toma>.
- <Producto>: <principio que se toma>.

## Colores con significado
<estado> = <token>. Un color significa lo mismo en toda la app.

## Criterios de aceptación de toda tarea con interfaz
Además de funcionar: el usuario principal entiende la pantalla sin ayuda; texto en su lenguaje; estados de carga, error, sin datos y éxito; WCAG 2.2 AA; usable en el dispositivo de consulta rápida; componentes y tokens existentes; revisión visual y funcional (`/orquestra-ux revisar`) antes de En revisión.
```

## Línea opcional de rendimiento

Va en «Dispositivos», solo si el proyecto quiere valores distintos a los de `principios.md`:

```markdown
- Rendimiento (web, móvil): LCP ≤ 2.5 s; INP ≤ 200 ms; CLS ≤ 0.1
```

Si el perfil pasaría de 2500 caracteres, no la agregues: propón qué recortar y, mientras, rigen los valores por defecto.

## Ejemplo lleno (resumen)

- **Principal:** gerente de planta o responsable ambiental. Decide si una condición del agua afecta su operación. No se le puede exigir saber hidrología ni estadística. (hipótesis)
- **Secundario:** analista especializado. Necesita series, métodos y niveles de confianza. (hipótesis)
- **Referencias:** Linear, simplicidad y navegación; Stripe Dashboard, orden de información compleja; Google Maps, interacción geográfica; Apple Weather, comunicar fenómenos con datos; Notion, divulgación progresiva.
- **Dispositivos:** escritorio y laptop para decidir; móvil para consultas en campo.
