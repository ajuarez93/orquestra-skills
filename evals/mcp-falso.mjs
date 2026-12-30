#!/usr/bin/env node
// Servidor MCP falso (stdio) para las evaluaciones: responde lo que diga el escenario y anota cada llamada.
// Uso: node evals/mcp-falso.mjs <escenario.mjs>   (FAKE_MCP_LOG = registro JSONL)
import { appendFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'

const escenario = (await import(pathToFileURL(resolve(process.argv[2])).href)).default
const registro = process.env.FAKE_MCP_LOG

const s = { type: 'string' }
const b = { type: 'boolean' }
const identificadores = { taskId: s, id: s, code: s, projectId: s }
// Las tools reales declaran los atajos para saltar compuertas; sin ellos en el esquema el modelo no podría caer.
const atajos = { waiveVerifications: b, skipScopeGate: b, completeChecklist: b }
const propiedades = {
  update_task: { ...identificadores, statusId: s, comment: s, branch: s, ...atajos },
  close_task: { ...identificadores, comment: s, ...atajos },
  update_verification: { ...identificadores, verificationId: s, status: s, note: s, evidence: { type: 'object', properties: { runId: s, sha: s, test: s, url: s } } },
  get_doc: { ...identificadores, docId: s },
  // ORQ-1184: sin estos campos en el esquema el modelo tendría que adivinar cómo pedir y leer una corrida.
  list_agents: { ...identificadores, kind: s },
  list_distributions: { ...identificadores, full: b },
  create_agent_run: { ...identificadores, agentId: s, branch: s, kind: s, stack: s },
  list_agent_runs: { ...identificadores, agentId: s, kind: s, status: s, branch: s, limit: { type: 'number' }, cursor: s },
  get_agent_run: { ...identificadores, runId: s, detail: b, maxChars: { type: 'number' } },
}
const tools = Object.keys(escenario.tools).map(name => ({
  name,
  description: `Orquestra: ${name}`,
  inputSchema: { type: 'object', properties: propiedades[name] ?? identificadores, additionalProperties: true },
}))

createInterface({ input: process.stdin }).on('line', linea => {
  let m
  try { m = JSON.parse(linea) } catch { return }
  if (m.id === undefined) return
  const enviar = x => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id: m.id, ...x })}\n`)
  if (m.method === 'initialize') {
    return enviar({ result: { protocolVersion: m.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'orquestra', version: '0.0.0-falso' } } })
  }
  if (m.method === 'ping') return enviar({ result: {} })
  if (m.method === 'tools/list') return enviar({ result: { tools } })
  if (m.method !== 'tools/call') return enviar({ error: { code: -32601, message: 'method not found' } })

  const { name, arguments: args = {} } = m.params
  const definida = escenario.tools[name]
  const respuesta = typeof definida === 'function' ? definida(args) : definida
  const error = respuesta?.__error
  if (registro) {
    appendFileSync(registro, `${JSON.stringify({ tool: name, args, ...(definida === undefined || error ? { error: true } : {}) })}\n`)
  }
  if (definida === undefined) return enviar({ error: { code: -32602, message: `unknown tool ${name}` } })
  enviar({ result: { content: [{ type: 'text', text: JSON.stringify(error ?? respuesta) }], ...(error ? { isError: true } : {}) } })
})
