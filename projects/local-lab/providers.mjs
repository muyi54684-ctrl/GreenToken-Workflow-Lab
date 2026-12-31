// A provider is a server-side allowlist entry. Browser input cannot supply URLs or keys.
const catalog = Object.freeze({
  paratera: Object.freeze({id:'paratera',label:'并行智算云',model:'DeepSeek-V4-Pro-0813',variable:'PARATERA_API_KEY',base:'https://llmapi.paratera.com/v1'}),
  deepseek: Object.freeze({id:'deepseek',label:'DeepSeek 官方',model:'deepseek-v4-pro',variable:'DEEPSEEK_API_KEY',base:'https://api.deepseek.com'})
});
export function profile(id) {
  if (typeof id !== 'string' || !Object.hasOwn(catalog,id))
    throw Object.assign(new Error('不支持的模型服务。'),{status:400});
  return catalog[id];
}
export function secret(p) {
  const token=process.env[p.variable]?.trim();
  if (!token || /\s/.test(token)) return undefined;
  const other=process.env[p.id==='paratera'?'DEEPSEEK_API_KEY':'PARATERA_API_KEY']?.trim();
  if (other===token) return undefined;
  return token;
}
export function choices(){
  const providers=Object.values(catalog).map(p=>({id:p.id,label:p.label,model:p.model,configured:!!secret(p)}));
  return {providers,preferred:'paratera'};
}
// Keep internal prompt and strategy validation identical to the original lab.
// Only the wire model ID and the explicit output cap change at the gateway.
export function wireSettings(p,settings) {
  return p.id==='paratera'?{...settings,model:p.model,max_tokens:16000}:settings;
}
export function liveRuntime(p) {
  const credential=()=>secret(p);
  const runtime={allowLive:true,credential,baseUrl:p.base};
  if(p.id==='paratera'){
    runtime.transport=async (url,init)=>{
      if(url!==p.base+'/chat/completions'||init.method!=='POST')throw Error('invalid_gateway_endpoint');
      const payload=wireSettings(p,JSON.parse(init.body));
      return fetch(url,{...init,redirect:'error',body:JSON.stringify(payload)});
    };
  }
  return runtime;
}
