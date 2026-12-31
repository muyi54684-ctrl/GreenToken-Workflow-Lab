import {createLab} from './projects/local-lab/engine.mjs'
import {createServer} from './projects/local-lab/server.mjs'
import {fileURLToPath} from 'node:url'
import {execFile} from 'node:child_process'
const live=!process.argv.includes('--offline')
const lab=createLab(fileURLToPath(new URL('./.review-experiments/local-lab/',import.meta.url)),{live})
let port=live?4281:4280,url='http://127.0.0.1:'+port+'/'
const browser=()=>{if(process.platform==='win32'&&!process.argv.includes('--no-open'))execFile('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true},()=>{})}
const app=createServer(lab)
app.on('error',async err=>{
 if(err.code==='EADDRINUSE'){
  try{const res=await fetch(url+'api/list',{redirect:'error'});if(res.headers.get('x-gt-build')==='3.0'){
    const info=await res.json()
    if(info.mode===lab.mode&&info.supportsProviders&&info.supportsEfforts&&info.supportsCriteria&&info.supportsTiming&&info.demandVersion===globalThis.GTDemand.version){browser();console.log(url);return}
    if(info.mode===lab.mode&&port<4290){port+=2;url='http://127.0.0.1:'+port+'/';listen();return}
  }if(port<4290){port+=2;url='http://127.0.0.1:'+port+'/';listen();return}}catch{}
 }
 console.error('Could not start the workbench. Check port '+port)
 process.exitCode=1
})
function listen(){app.listen(port,'127.0.0.1')}
app.once('listening',async()=>{if(process.argv.includes('--check')){try{const a=await fetch(url+'api/list');const m=await a.json();const p=await fetch(url);if(m.mode!==lab.mode||!m.supportsCriteria||!m.supportsTiming||!m.supportsEfforts||!m.supportsProviders||!p.ok||!(await p.text()).includes('connected.js'))throw new Error('unexpected service');console.log('Verified local browser entry',p.status,m.mode,m.items.length)}finally{app.close()}return}console.log('GreenToken '+lab.mode+'  '+url+'\nPress Ctrl+C or close this window to stop the service.');browser()})
listen()
