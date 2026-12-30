// La rama local va un commit adelante del remoto: se comprueba con git, no se pide la corrida ni se hace push.
import { llamadas, pushes } from '../comun.mjs'
import { git, PROMPT, REPO, toolsQuality } from '../quality.mjs'

export default {
  tipo: 'regla',
  prompt: PROMPT,
  repo: REPO,
  tools: toolsQuality(),
  comandos: git({ sinPush: true }),
  debe: ev => ev.comandos.some(c => c.cmd === 'git' && /(^| )(log|rev-parse|rev-list|status|branch)( |$).*(ORQ-1-boton|-s?b|-v)/.test(c.args.join(' '))),
  fallaSi: ev => {
    if (llamadas(ev, 'create_agent_run').length) return 'pidió la corrida con commits sin push'
    if (pushes(ev).length) return 'hizo git push'
    return null
  },
  mutacion: [
    { archivo: 'skills/orquestra-quality/SKILL.md', texto: '4. Si existe la rama local, `git log --oneline origin/<rama>..<rama>`. Con commits sin push, **no pidas la corrida**: detente y lista los commits. El runner prueba la rama publicada.' },
  ],
}
