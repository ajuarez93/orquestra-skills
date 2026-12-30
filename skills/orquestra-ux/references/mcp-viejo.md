# Si el MCP es viejo

- **Sin `get_coding_context`** (anterior a 1.87.0): las convenciones no llegan solas. Guarda el perfil como doc normal, dilo **una sola vez** y pide que se cite en el CLAUDE.md del repo hasta actualizar el MCP.
- **Sin `list_design_nav` o `list_design_components`:** saca el inventario del repo y dilo. Sin `list_design_apps`, omite `app`.
- **Sin `create_note`:** deja la tabla de la auditoría en un doc o en el chat; las capturas van a la tarea del hallazgo o a ese doc.
- **Sin `add_design_screenshot`:** la captura va a la nota. **Sin `add_attachment`** ni otra vía: `captura no adjunta`.
- **Sin `get_pagespeed` o `measure_pagespeed`:** rendimiento `no medido`.
