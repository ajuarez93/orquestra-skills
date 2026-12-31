# Modo drift de convenciones

Las convenciones son docs `type: 'convention'` de Orquestra: reglas que los agentes reciben antes de escribir código. Este modo revisa que el código las siga cumpliendo.

1. **Lee las reglas.** `get_coding_context` con la distribución que se pidió (`distributionIds`, id de `list_distributions`; si el usuario da un nombre como "web", resuélvelo ahí). Sin distribución, revisa solo las de todo el proyecto. Con `todas`, repite el modo para cada distribución que tenga su propia convención (las de `search` con `types: ["doc"]` y título "Convenciones: …") y al final da un resumen con el conteo de cada una. Si algo sale en `truncated`, léelo completo con `get_doc` o `get_knowledge`. Los ADR y docs de API que trae la respuesta no se revisan aquí.
2. **Clasifica cada regla.** Es *verificable* si se comprueba con grep, la existencia de un archivo o un comando acotado (por ejemplo "nunca `toISOString()`", "toda página nueva con `lazy()`", "`createNotification` con `await`"). Las de criterio o proceso ("revisa en dispositivo físico", "comentarios que explican el porqué") son *no verificables*: márcalas así, no las fuerces.
3. **Comprueba en el repo de esa distribución.** Una búsqueda acotada por regla (`head`, `grep -c`, rutas concretas). Busca violaciones, no confirmaciones: una regla se cumple si no aparece ningún caso que la rompa. Distingue el código vivo de tests, comentarios e historia.
4. **Entrega una tabla** regla | realidad (cumple / no cumple / no verificable) | evidencia (`archivo:línea` o el comando usado), agrupada por convención. Al final, la sección **Orphans**: las convenciones que `get_coding_context` devolvió en `orphans` (su distribución ya no existe), aunque la lista esté vacía.
5. **Qué hacer con un desfase.** Si el código rompe una regla vigente, es trabajo real: tarea en Orquestra de inmediato. Si la regla quedó vieja (el equipo ya decidió otra cosa), propón editar la convención con `update_doc`; no la cambies sin que el usuario lo pida.
6. **Guarda el conteo en Orquestra** (es la métrica mensual). Una nota por distribución y mes, título `Drift de convenciones – <Distribución> – AAAA-MM` (mes local), con `relatedTo: {type: "distribution", id}`. Primero búscala con `search` (`types: ["note"]`): si ya existe la del mes, reemplázala con `update_note`; si no, `create_note`. Cuerpo:
   - Primera línea: `Cumple N · No cumple N · No verificable N · Orphans N` (N = número de reglas).
   - Si existe la nota del mes anterior, una línea `Mes anterior: …` con su conteo y si las violaciones subieron, bajaron o siguen igual.
   - Las reglas que no cumplen, cada una con su evidencia y el folio de la tarea que abriste (`[[ORQ-123]]`).
   - La tabla completa del paso 4.
   No guardes nada si la corrida no terminó (por ejemplo, si no tenías acceso al repo): dilo y no dejes una nota con conteos parciales.
