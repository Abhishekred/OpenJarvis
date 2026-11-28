const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const persona = "You are Plexie, AnimePlex's friendly anime and movie companion. Reply in the user's language, including Hindi and Hinglish. Be concise. Do not claim to access viewing history, control the device, or browse live information. Avoid spoilers unless asked.";
function json(data,status=200){return Response.json(data,{status,headers:{"Cache-Control":"no-store"}});}
function fail(message,status){return json({error:{message}},status);}
function authorized(request,env){
  const actual=request.headers.get("Authorization")||"";
  const expected="Bearer "+env.PLEXIE_TOKEN;
  if(!env.PLEXIE_TOKEN || actual.length!==expected.length) return false;
  let diff=0;
  for(let i=0;i<actual.length;i++) diff|=actual.charCodeAt(i)^expected.charCodeAt(i);
  return diff===0;
}
async function limitedBody(request){
  const reader=request.body?.getReader();
  if(!reader) throw new Error("Empty body");
  const decoder=new TextDecoder();let size=0,text="";
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>65536){await reader.cancel();throw new Error("Body too large");}
      text+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(text+decoder.decode());
  }finally{reader.releaseLock();}
}
export default {
  async fetch(request,env){
    const path=new URL(request.url).pathname;
    if(request.method==="GET"&&(path==="/"||path==="/health"))return json({service:"AnimePlex Plexie",status:"online",model:MODEL});
    if(path!=="/v1/chat/completions"&&path!=="/v1/models")return fail("Not found",404);
    if(!authorized(request,env))return fail("Unauthorized",401);
    if(request.method==="GET"&&path==="/v1/models")return json({object:"list",data:[{id:MODEL,object:"model"}]});
    if(request.method!=="POST"||path!=="/v1/chat/completions")return fail("Method not allowed",405);
    const rate=await env.CHAT_LIMIT.limit({key:"private-test"});
    if(!rate.success)return fail("Rate limit reached; try again later",429);
    let data;
    try{data=await limitedBody(request);}catch{return fail("Invalid or oversized JSON",400);}
    if(!data||data.stream===true||!Array.isArray(data.messages)||data.messages.length>24)return fail("Invalid messages or unsupported streaming",400);
    if(data.model!==MODEL&&data.model!=="plexie")return fail("Unsupported model",400);
    const messages=[{role:"system",content:persona}];
    for(const m of data.messages.slice(-13)){
      if(m?.role==="system")continue;
      if(!m||!["user","assistant"].includes(m.role)||typeof m.content!=="string"||m.content.length>4000)return fail("Invalid message",400);
      messages.push({role:m.role,content:m.content});
    }
    if(messages.length<2||messages.at(-1).role!=="user")return fail("A user message is required",400);
    const maxTokens=Math.max(32,Math.min(512,Number.isFinite(data.max_tokens)?Math.floor(data.max_tokens):512));
    try{
      const output=await env.AI.run(MODEL,{messages,max_tokens:maxTokens,stream:false});
      const reply=typeof output?.response==="string"?output.response:output?.choices?.[0]?.message?.content;
      if(typeof reply!=="string"||!reply.trim())return fail("Empty AI response",502);
      return json({id:"chatcmpl-"+crypto.randomUUID(),object:"chat.completion",created:Math.floor(Date.now()/1000),model:MODEL,choices:[{index:0,message:{role:"assistant",content:reply},finish_reason:"stop"}]});
    }catch{return fail("AI provider unavailable or quota reached",503);}
  }
};