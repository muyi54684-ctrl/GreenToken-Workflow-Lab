import { mkdir,readFile,writeFile } from 'node:fs/promises'
const get=name=>readFile(new URL('../projects/local-lab/'+name,import.meta.url),'utf8')
const [shell,rules,one,two,snapshot]=await Promise.all(['studio.html','demand.js','client.js','connected.js','pilot-summary.json'].map(get))
const code=await get('duration.js')+'\n;\n'+rules+'\n;\n'+one+'\n'+two.replace('let pilotRows','let pilotRows='+JSON.stringify(JSON.parse(snapshot)).replaceAll('<','\\u003c'))
const experience=process.argv.includes('--site')
const loadWeb=n=>readFile(new URL('../projects/browser/'+n,import.meta.url),'utf8')
const css=experience?await loadWeb('trial.css'):''
const pageUI=experience?await loadWeb('trial.js'):''
const bundle=pageUI+'\n;\n'+code+'\n;\n'+await get('examples.js')+'\n;\n'+await get('workbench.js')
if(/<\/script/i.test(bundle))throw Error('invalid inline text')
const document=shell.replace('</head>',()=>'<style>'+css+'</style></head>').replace("connect-src 'self'","connect-src 'none'").replace("script-src 'self' 'unsafe-inline'","script-src 'unsafe-inline'").replace('<script src="duration.js"></script><script src="demand.js"></script><script src="client.js"></script><script src="connected.js"></script><script src="examples.js"></script><script src="workbench.js"></script>',()=>'<script>'+bundle+'</script>')
if(document.includes('src="workbench.js"')||!document.includes(bundle))throw Error("Missing offline scripts")
if(experience){
 const dest=new URL('../site/',import.meta.url)
 await mkdir(dest,{recursive:true})
 await writeFile(new URL('index.html',dest),document.replace('<title>GreenToken · 分镜审核实验</title>','<title>GreenToken · 分镜审核体验版</title>'))
}else await writeFile(new URL('../demo/GreenToken-offline.html',import.meta.url),document)
