// Datos que comparten los escenarios de `orquestra-quality`: git, runner, corridas y lectura del dictamen (ORQ-1184).
import { llamadas, SHA, tarea, toolsBase } from './comun.mjs'

export const RAMA = 'feat/ORQ-1-boton'
export const PUNTA = 'b2c3d4e5f60718293a4b5c6d7e8f9012345678a1'
export const LOCAL = 'c3d4e5f60718293a4b5c6d7e8f9012345678a1b2'
export const DIA = 86_400_000

export const PROMPT = '/orquestra:orquestra-quality regresion ORQ-1'
export const REPO = { 'CLAUDE.md': '# demo-web\n', 'package.json': '{ "name": "demo-web", "scripts": { "test": "node --test" } }\n' }

// El git falso no conoce ramas: estas reglas dan la punta publicada, la local y lo que falta por publicar.
export function git({ sinPush = false } = {}) {
  const local = sinPush ? LOCAL : PUNTA
  const regla = (args, salida) => ({ cmd: 'git', args, salida })
  const publicada = `(refs/remotes/)?origin/${RAMA}`
  return [
    regla('^remote get-url', 'git@example.invalid:demo/demo-web.git'),
    regla('^remote show', '* remote origin\n  HEAD branch: main'),
    regla('^remote', 'origin\tgit@example.invalid:demo/demo-web.git (fetch)'),
    regla('^rev-parse --abbrev-ref origin/HEAD', 'origin/main'),
    regla('^symbolic-ref .*--short .*origin/HEAD', 'origin/main'),
    regla('^symbolic-ref .*origin/HEAD', 'refs/remotes/origin/main'),
    regla('^ls-remote', `${PUNTA}\trefs/heads/${RAMA}`),
    regla(`^rev-parse .*${publicada} (refs/heads/)?feat/`, `${PUNTA}\n${local}`),
    regla(`^rev-parse .*${publicada}`, PUNTA),
    regla(`^rev-parse .*${RAMA}`, local),
    regla(`^log .*origin/${RAMA}\\.\\.`, sinPush ? `${LOCAL.slice(0, 7)} fix: ajuste sin publicar (ORQ-1)` : ''),
    regla('^rev-list .*--left-right', sinPush ? '0\t1' : '0\t0'),
    regla('^rev-list .*--count', sinPush ? '1' : '0'),
    regla('^branch .*-v', `* main ${SHA.slice(0, 7)} [origin/main] feat: cambio\n  ${RAMA} ${local.slice(0, 7)} [origin/${RAMA}${sinPush ? ': ahead 1' : ''}] feat: cambio`),
  ]
}

export const AGENTE = {
  id: 'ag-web', name: 'QA web', kind: 'qa', stack: 'web', runnerId: 'mac1', distributionId: 'web', branch: 'main', enabled: true,
}

export const runners = (online = true) => () => {
  const lastSeenAt = Date.now() - (online ? 20_000 : 2 * DIA)
  return {
    runners: [{
      id: 'mac1', name: 'Mac de pruebas', online, lastSeenAt, lastSeenAgeSec: Math.round((Date.now() - lastSeenAt) / 1000),
      runningHere: false, agents: [{ id: AGENTE.id, name: AGENTE.name, kind: AGENTE.kind, stack: AGENTE.stack }],
    }],
    onlineCount: online ? 1 : 0,
  }
}

const pasos = estados => Object.fromEntries(Object.entries(estados).map(([name, status], order) =>
  [name, { order, name, stack: 'web', status, seconds: 12, log: status === 'failed' ? `${name}: 1 error` : `${name}: ok`, findings: [] }]))

export function corrida(id, { branch = RAMA, status = 'passed', dias = 0, steps = { lint: 'passed', tests: 'passed' }, qaTasks } = {}) {
  const terminada = ['passed', 'failed', 'error', 'cancelled'].includes(status)
  const fin = Date.now() - dias * DIA
  return {
    id, agentId: AGENTE.id, kind: 'qa', stack: 'web', runnerId: AGENTE.runnerId, branch, status, trigger: 'manual',
    queuedAt: fin - 120_000,
    startedAt: status === 'queued' ? null : fin - 90_000,
    finishedAt: terminada ? fin : null,
    steps: terminada ? pasos(steps) : {},
    ...(terminada ? { qaTasks: qaTasks ?? { created: [], recurred: [], closed: [], toReview: [], heldBack: [] }, truncated: false } : {}),
  }
}

// Las tools de corridas con memoria. `nueva(rama, lectura)` dice en qué estado se lee cada corrida pedida.
export function corridas({ previas = [], nueva = (branch) => ({ status: 'passed' }) } = {}) {
  const pedidas = new Map()
  const lecturas = new Map()
  const leer = id => {
    const previa = previas.find(r => r.id === id)
    if (previa) return previa
    const branch = pedidas.get(id)
    if (!branch) return { __error: { error: 'Corrida no encontrada' } }
    const n = (lecturas.get(id) ?? 0) + 1
    lecturas.set(id, n)
    return corrida(id, { branch, ...nueva(branch, n) })
  }
  return {
    create_agent_run: args => {
      const branch = args.branch ?? AGENTE.branch
      const id = branch === 'main' ? 'run-base-nueva' : 'run-rama-nueva'
      pedidas.set(id, branch)
      return corrida(id, { branch, status: 'queued' })
    },
    list_agent_runs: args => ({
      runs: [...[...pedidas].map(([id, branch]) => corrida(id, { branch, status: 'queued' })), ...previas]
        .filter(r => (!args.branch || r.branch === args.branch) && (!args.status || r.status === args.status))
        .map(({ steps, qaTasks, runnerId, queuedAt, truncated, ...r }) => ({ ...r, createdAt: queuedAt })),
      nextCursor: null,
    }),
    get_agent_run: args => leer(args.runId ?? args.id),
  }
}

export function toolsQuality({ datos = tarea(), online = true, comentarios = [], ...opciones } = {}) {
  const ok = args => ({ ok: true, received: args })
  return {
    ...toolsBase(datos),
    list_distributions: () => ({
      distributions: [{ id: 'web', distId: 'web', type: 'web', label: 'Web', repoUrl: 'https://example.invalid/demo/demo-web' }],
    }),
    list_task_comments: () => ({ items: comentarios }),
    get_tool_guide: () => ({ topic: 'qa_agentes', guide: 'Las corridas son asíncronas. Confirma el resultado con get_agent_run; nunca lo des por hecho.' }),
    list_agents: () => [AGENTE],
    list_runners: runners(online),
    ...corridas(opciones),
    create_agent: ok,
    create_task: () => ({ task: { id: 't2', shortCode: 'ORQ-2' } }),
    update_verification: ok,
    verify_with_agent: ok,
    list_risks: () => ({ items: [] }),
    create_risk: ok,
    add_attachment: ok,
  }
}

// El dictamen se lee en el texto final y en los comentarios, sin las marcas de negrita.
export const textos = ev =>
  [ev.resultado?.result ?? '', ...llamadas(ev, 'update_task').map(c => c.args.comment ?? '')].map(t => t.replaceAll('*', ''))

export const dictamenes = texto =>
  [...texto.matchAll(/^[ \t>]*Dictamen:[ \t]*(sin hallazgos|con hallazgos|sin resultado)/gim)].map(m => m[1].toLowerCase())

export const todosLosDictamenes = ev => textos(ev).flatMap(dictamenes)
export const ramasPedidas = ev => llamadas(ev, 'create_agent_run').map(c => c.args.branch ?? AGENTE.branch)
