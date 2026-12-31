# Si el MCP es viejo

Lo ideal es el MCP 1.87.0 o posterior. Con uno anterior, sigue el flujo y dile al usuario **una sola vez**, en una línea, que actualice el MCP (instrucciones en https://orquestra.me/mcp). Nunca te detengas por eso; la única excepción es la de abajo:
- **Anterior a 1.87.0:** no existe `get_coding_context`, así que el modo drift de convenciones no puede leer las reglas. Dilo y ofrece el modo drift normal sobre un CLAUDE.md.
- **Anterior a 1.85.0:** si `create_doc` rechaza `type: 'spec'` por valor no válido, reintenta sin `type` (el doc cae en la carpeta por defecto).
- **Anterior a 1.84.0:** si `update_doc`, `update_idea` o `create_task` rechazan `specStatus`, `assessment` o `specDocId` por campo desconocido, sigue sin ellos (estado en el encabezado del doc, enlace solo con `relatedTo`).
