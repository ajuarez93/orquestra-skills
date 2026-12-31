# Si el MCP es viejo

- **Faltan claves de SEO en `get_foundations_checklist`, o falta `get_practices` / `run_practices`:** pide actualizar el MCP (instrucciones en https://orquestra.me/mcp) y dilo una vez. Mientras, comprueba con `references/checklist.md`, guarda todo en la nota y reporta solo las claves que ese MCP acepte.
- **Sin `measure_pagespeed` o `get_pagespeed`:** salta Core Web Vitals, márcalo `no verificado` y dilo.
- **Sin `set_tracking_ids` o `get_tracking_ids`:** deja los IDs en la nota de la auditoría y avisa que se actualice el MCP (instrucciones en https://orquestra.me/mcp). Nunca te detengas por eso.
- **Sin `specDocId` en `create_task`:** enlaza la spec solo con `relatedTo`.
