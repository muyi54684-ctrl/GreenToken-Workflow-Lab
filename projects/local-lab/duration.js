// Whole-film duration is separate from the per-shot limit. Parse only explicit targets.
;(function(root){
 const head=/(?:总时长|总长度|全片(?:总?时长)?|整片(?:总?时长)?|成片(?:总?时长)?|视频总时长|total\s+(?:duration|runtime))\s*(?:必须|应当|需要|请|要求|需|应)?\s*(?:控制在|限制在|保持在|设定为|固定为|为|在|是|[:：=])?\s*/ig
 const amount=/^(?:(不超过|不得超过|至多|最多|上限(?:为)?|小于等于|至少|不低于|不少于|下限(?:为)?|≤|≥|<=|>=|约|大约|严格|恰好)\s*)?(\d{1,5}(?:\.\d+)?)\s*(?:(分钟|秒钟?|seconds?|secs?|s|min(?:utes?)?)\s*)?(?:(?:到|至|~|～|—|–|-|to)\s*(\d{1,5}(?:\.\d+)?)\s*(分钟|秒钟?|seconds?|secs?|s|min(?:utes?)?)\s*)?(以内|以下|以上|左右)?/i
 const seconds=(n,u)=>Number(n)*(/^(?:分钟|min)/i.test(u)?60:1)
 function parse(text=''){
   const source=(text||'').normalize('NFKC')
   const bounds=[]
   for(const m of source.matchAll(head)){
     const part=source.slice(m.index+m[0].length),a=part.match(amount)
     if(!a||!a[3]&&!a[5]||a[4]&&!a[5]||/约|左右/.test(a[0]))continue
     const v=seconds(a[2],a[3]||a[5])
     if(a[4])bounds.push([v,seconds(a[4],a[5])])
     else if(/至少|不低于|不少于|下限|≥|>=|以上/.test(a[0]))bounds.push([v,null])
     else if(/不超过|不得超过|至多|最多|上限|小于等于|≤|<=|以内|以下/.test(a[0]))bounds.push([0,v])
     else bounds.push([v,v])
   }
   if(!bounds.length)return null
   const min=Math.max(...bounds.map(b=>b[0])),upper=Math.min(...bounds.map(b=>b[1]??Infinity)),max=Number.isFinite(upper)?upper:null
   const target=max===null?`至少 ${min} 秒`:!min?`至多 ${max} 秒`:min===max?`${min} 秒`:`${min}–${max} 秒`
   // With shots of 4, 6 and 8 seconds, all even totals >= 4 are reachable.
   const feasible=Math.max(4,Math.ceil(min/2)*2)<=upper
   return {min,max,target,feasible}
 }
 function audit(board,t){
   const seconds=board.shots.reduce((sum,s)=>sum+s.durationSec,0)
   if(!t)return {seconds,pass:null,message:''}
   if(!t.feasible)return {seconds,pass:false,message:'按 4、6、8 秒分镜无法满足该总时长'}
   const delta=seconds<t.min?seconds-t.min:t.max!==null&&seconds>t.max?seconds-t.max:0
   return {seconds,pass:!delta,message:delta?(delta>0?'超出上限 ':'低于下限 ')+Number(Math.abs(delta).toFixed(3))+' 秒':'符合时长'}
 }
 function instruction(t){
   if(!t?.feasible)return ''
   return 'Whole film duration target in seconds: '+JSON.stringify({minimum:t.min,maximum:t.max})+'. The per-shot cap is not a limit on the whole film. Plan a feasible sequence of allowed durations before writing. Sum durationSec again before output. Fit the target without removing required events, sound cues, pauses or dialogue.'
 }
 root.GTDuration=Object.freeze({parse,audit,instruction})
})(globalThis)
