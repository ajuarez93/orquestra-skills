#!/usr/bin/env node
// Registra la sesión de Claude Code de un folio en el mapa local que lee el vigía.
// Uso: node registrar-sesion.mjs "<folio>" "<label de la presencia>" "<ruta de sessions.json>"
//
// De dónde sale cada dato (verificado en Claude Code 2.1.317): Claude Code escribe
// `~/.claude/sessions/<pid>.json` con `sessionId`, `cwd` y `pid` de cada sesión viva. El comando
// sube por los procesos padre hasta encontrar ese archivo. No hay variable de entorno con el id de
// sesión. Si no lo encuentra (otro host o versión), usa de respaldo el transcript más reciente de
// `~/.claude/projects/<cwd con / y . cambiados por ->/*.jsonl` (el nombre del archivo es el id); si
// tampoco, no registres nada y avisa.
// `cwd` es la carpeta donde empezó la sesión, no la del worktree: `--resume` busca el transcript
// por esa carpeta. No la sustituyas por `pwd` del worktree.
// Comando (sin dependencias; toma un bloqueo `sessions.json.lock` mientras lee, modifica y escribe,
// para que dos sesiones que registran a la vez no se pisen; escribe de forma atómica; crea el
// archivo si no existe; quita las entradas con más de 30 días; solo toca el folio dado: reemplaza
// la entrada con el mismo `sessionId` o el mismo `label` de ese folio y deja intactas las demás):
import cp from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const [folio,label,file]=process.argv.slice(2);
if(!folio||!label||!file){console.error("faltan argumentos");process.exit(1)}
const find=()=>{let p=process.pid;for(let i=0;i<12&&p>1;i++){
  const f=path.join(os.homedir(),".claude","sessions",p+".json");
  try{const j=JSON.parse(fs.readFileSync(f,"utf8"));if(j.sessionId&&j.cwd)return{sessionId:j.sessionId,cwd:j.cwd,pid:j.pid}}catch{}
  p=+cp.execSync("ps -o ppid= -p "+p).toString().trim()||0}
  const d=path.join(os.homedir(),".claude","projects",process.cwd().replace(/[\/.]/g,"-"));
  try{const t=fs.readdirSync(d).filter(n=>n.endsWith(".jsonl")).map(n=>[n,fs.statSync(path.join(d,n)).mtimeMs]).sort((a,b)=>b[1]-a[1])[0];
    if(t)return{sessionId:t[0].slice(0,-6),cwd:process.cwd()}}catch{}};
const s=find();if(!s){console.error("sin sesion");process.exit(1)}
fs.mkdirSync(path.dirname(file),{recursive:true});
const lock=file+".lock";let fd;
for(let i=0;fd===undefined;i++){try{fd=fs.openSync(lock,"wx")}catch(e){if(e.code!=="EEXIST")throw e;
  try{if(Date.now()-fs.statSync(lock).mtimeMs>10000)fs.unlinkSync(lock)}catch{}
  if(i>100){console.error("mapa ocupado, no lo toco");process.exit(1)}
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,100)}}
let code=0;
try{let m={},ok=true;try{m=JSON.parse(fs.readFileSync(file,"utf8"))}catch(e){if(e.code!=="ENOENT"){console.error("mapa ilegible, no lo toco");ok=false;code=1}}
  if(ok){const old=Date.now()-30*864e5;
    for(const k of Object.keys(m)){const a=(Array.isArray(m[k])?m[k]:m[k]?[m[k]]:[]).filter(e=>e&&!(e.updatedAt<old));if(a.length)m[k]=a;else delete m[k]}
    const keep=(m[folio]||[]).filter(e=>e.sessionId!==s.sessionId&&e.label!==label);
    m[folio]=[...keep,{sessionId:s.sessionId,cwd:s.cwd,label,...(s.pid?{pid:s.pid}:{}),updatedAt:Date.now()}];
    const tmp=file+"."+process.pid+".tmp";fs.writeFileSync(tmp,JSON.stringify(m,null,2),{mode:0o600});fs.renameSync(tmp,file);
    console.log("registrada",folio,s.sessionId)}
}finally{fs.closeSync(fd);try{fs.unlinkSync(lock)}catch{}}
process.exit(code)
