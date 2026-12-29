const PROFILE_KEY='ncp:profiles';
const DATES_KEY='ncp:daily:dates'; // only for deleting accounts, see deleteAccount
const PUZZLES=new Set(['2x2','3x3','4x4','5x5','6x6','7x7','pyraminx','megaminx','skewb']);
const GLOBALS=new Set(['coins','streak','totalSolves','trainingTime']);
// Times nobody can reach (well below the world records): not accepted, not shown.
const MIN_TIME={'2x2':0.2,'3x3':2,'4x4':10,'5x5':20,'6x6':40,'7x7':60,pyraminx:0.3,megaminx:14,skewb:0.3};
// Ready pieces of the boards, 100 rows each, kept in the memory of this copy of
// the Worker. Only public data (no CORS headers, nothing about who asks). Pages
// after the end of a board are answered without Redis. If this copy still has to
// ask Redis unusually often, it keeps the pieces longer to save the quota.
const CACHE_MS=30000,CACHE_BUSY_MS=600000,CACHE_SIZE=300,BLOCK=100;
const BUSY_WINDOW_MS=3600000,BUSY_READS=150;
let reads=[]; // when Redis was asked, for the last hour
const cache=new Map(); // key -> { at, data }

export default{
  async fetch(request,env){
    const origin=request.headers.get('Origin')||'';
    const cors=corsHeaders(origin,env);
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
    try{
      const url=new URL(request.url);
      if(request.method==='GET'&&url.pathname==='/health')return json({ok:true},200,cors);
      if(request.method==='GET'&&url.pathname==='/leaderboard'&&await tooMany(request,env))return json({error:'Too many requests'},429,cors);
      if(request.method==='GET'&&url.pathname==='/leaderboard')return await getLeaderboard(url,env,cors);
      if(request.method==='POST'&&url.pathname==='/publish')return await publish(request,env,cors);
      if(request.method==='POST'&&url.pathname==='/delete-account')return await deleteAccount(request,env,cors);
      return json({error:'Not found'},404,cors);
    }catch(error){console.error(error);return json({error:'Internal server error'},500,cors);}
  }
};

async function publish(request,env,cors){
  const token=bearer(request);if(!token)return json({error:'Authentication required'},401,cors);
  const account=await verifyFirebaseToken(token,env);if(!account?.localId)return json({error:'Invalid Firebase token'},401,cors);
  const uid=account.localId;
  const limited=await redis(env,['SET',`ncp:rate:${uid}`,'1','EX','8','NX']);
  if(limited===null)return json({error:'Too many updates'},429,cors);
  const body=await request.json().catch(()=>null);if(!validPayload(body))return json({error:'Invalid payload'},400,cors);
  const nickname=safeText(body.nickname||account.displayName||'Cuber',32);
  const titleId=body.titleId===null?null:safeText(body.titleId||'',64);
  const profile=JSON.stringify({nickname,titleId,updatedAt:Date.now()});
  const commands=[['HSET',PROFILE_KEY,uid,profile]];
  for(const key of GLOBALS){const score=finiteScore(body.global?.[key]);commands.push(['ZADD',`ncp:board:${key}`,score,uid]);}
  // A puzzle missing from the request has not changed: its boards stay as they
  // are. (Older clients always send all nine.) An empty one clears its boards.
  for(const puzzle of PUZZLES){
    if(!Object.hasOwn(body.puzzles,puzzle))continue;
    const stats=body.puzzles[puzzle]||{};
    addOptional(commands,`ncp:board:pb:${puzzle}`,stats.pb,uid,MIN_TIME[puzzle]);
    for(const avg of['ao5','ao12','ao50','ao100'])addOptional(commands,`ncp:board:best:${puzzle}:${avg}`,stats.best?.[avg],uid,MIN_TIME[puzzle]);
    for(const avg of['ao5','ao12','ao100'])addOptional(commands,`ncp:board:current:${puzzle}:${avg}`,stats.current?.[avg],uid,MIN_TIME[puzzle]);
  }
  await pipeline(env,commands);
  // partial: tells the site that it may leave out unchanged puzzles.
  return json({ok:true,partial:true},200,cors);
}

// Remove only the authenticated user's member from every leaderboard.  This
// endpoint is deliberately idempotent: a client can retry it after a network
// failure without affecting any other user's scores.  The Upstash token never
// leaves the Worker.
async function deleteAccount(request,env,cors){
  const token=bearer(request);if(!token)return json({error:'Authentication required'},401,cors);
  const account=await verifyFirebaseToken(token,env);if(!account?.localId)return json({error:'Invalid Firebase token'},401,cors);
  const uid=account.localId;
  const puzzleList=[...PUZZLES];
  const commands=[['HDEL',PROFILE_KEY,uid],['DEL',`ncp:rate:${uid}`]];
  for(const key of GLOBALS)commands.push(['ZREM',`ncp:board:${key}`,uid]);
  for(const puzzle of PUZZLES){
    commands.push(['ZREM',`ncp:board:pb:${puzzle}`,uid]);
    for(const avg of['ao5','ao12','ao50','ao100'])commands.push(['ZREM',`ncp:board:best:${puzzle}:${avg}`,uid]);
    for(const avg of['ao5','ao12','ao100'])commands.push(['ZREM',`ncp:board:current:${puzzle}:${avg}`,uid]);
  }
  await pipeline(env,commands);
  cache.clear();

  // The scramble of the day is gone from the site, but its old boards may still
  // hold this user's results. They are keyed by date and discipline.  Read the shared date
  // index, remove only this UID, then remove an index date only when no daily
  // board for that date contains any users.
  const dates=await redis(env,['ZRANGE',DATES_KEY,0,-1]);
  const dailyCommands=[];
  for(const date of(dates||[]))for(const puzzle of puzzleList)dailyCommands.push(['ZREM',`ncp:board:daily:${date}:${puzzle}`,uid]);
  for(let offset=0;offset<dailyCommands.length;offset+=400)await pipeline(env,dailyCommands.slice(offset,offset+400));
  const countCommands=[];
  for(const date of(dates||[]))for(const puzzle of puzzleList)countCommands.push(['ZCARD',`ncp:board:daily:${date}:${puzzle}`]);
  const counts=[];
  for(let offset=0;offset<countCommands.length;offset+=400)counts.push(...await pipeline(env,countCommands.slice(offset,offset+400)));
  const emptyDates=[];
  for(let i=0;i<(dates||[]).length;i++){
    const first=i*puzzleList.length;
    if(puzzleList.every((_,puzzleIndex)=>Number(counts[first+puzzleIndex]||0)===0))emptyDates.push(dates[i]);
  }
  for(let offset=0;offset<emptyDates.length;offset+=400)await pipeline(env,emptyDates.slice(offset,offset+400).map(date=>['ZREM',DATES_KEY,date]));
  return json({ok:true},200,cors);
}

async function getLeaderboard(url,env,cors){
  const board=url.searchParams.get('board')||'coins';if(!validBoard(board))return json({error:'Invalid board'},400,cors);
  const limit=Math.min(20,Math.max(1,Math.floor(Number(url.searchParams.get('limit')))||5));
  const offset=Math.max(0,Math.min(10000,Math.floor(Number(url.searchParams.get('offset')))||0));
  const first=await getBlock(env,board,0),total=first.data.total;
  const rows=[];let at=first.at;
  for(let index=offset;index<Math.min(offset+limit,total);index++){
    const block=index<BLOCK?first:await getBlock(env,board,Math.floor(index/BLOCK));
    const row=block.data.rows[index%BLOCK];if(row)rows.push(row);
    at=Math.min(at,block.at);
  }
  // age: the site does not keep an answer longer than 30 seconds in total.
  return json({rows,total,age:Date.now()-at},200,cors);
}

// Per address, see [[ratelimits]] in wrangler.toml. A failure must not close the board.
async function tooMany(request,env){
  try{return !!env.READ_LIMIT&&!(await env.READ_LIMIT.limit({key:request.headers.get('CF-Connecting-IP')||'unknown'})).success;}
  catch(_){return false;}
}

async function getBlock(env,board,number){
  const cacheKey=`${board}|${number}`,now=Date.now();
  reads=reads.filter(time=>now-time<BUSY_WINDOW_MS);
  const known=cache.get(cacheKey);
  if(known&&now-known.at<(reads.length>=BUSY_READS?CACHE_BUSY_MS:CACHE_MS))return known;
  reads.push(now);
  const key=`ncp:board:${board}`,start=number*BLOCK,min=GLOBALS.has(board)?null:MIN_TIME[board.split(':')[1]];
  const [total,raw]=await Promise.all(min===null
    ?[redis(env,['ZCARD',key]),redis(env,['ZRANGE',key,start,start+BLOCK-1,'REV','WITHSCORES'])]
    :[redis(env,['ZCOUNT',key,min,'+inf']),redis(env,['ZRANGE',key,min,'+inf','BYSCORE','LIMIT',start,BLOCK,'WITHSCORES'])]);
  const pairs=[];for(let i=0;i<(raw||[]).length;i+=2)pairs.push({uid:String(raw[i]),score:Number(raw[i+1])});
  const profiles=pairs.length?await redis(env,['HMGET',PROFILE_KEY,...pairs.map(x=>x.uid)]):[];
  const rows=pairs.map((entry,index)=>{let profile={};try{profile=JSON.parse(profiles?.[index]||'{}');}catch(_){}return{rank:start+index+1,nickname:profile.nickname||'Cuber',titleId:profile.titleId||null,score:entry.score};});
  const block={at:now,data:{rows,total:Number(total)||0}};
  cache.delete(cacheKey);cache.set(cacheKey,block);
  if(cache.size>CACHE_SIZE)cache.delete(cache.keys().next().value); // the oldest one
  return block;
}

function validPayload(body){return !!body&&typeof body==='object'&&!!body.global&&!!body.puzzles;}
function finiteScore(value){const n=Number(value);return Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER?n:0;}
// Only a real number above zero is a time: Number(null) would be 0, a fake record.
function validTime(value){return typeof value==='number'&&Number.isFinite(value)&&value>0&&value<=86400;}
function addOptional(commands,key,value,uid,min){if(validTime(value)&&value>=min)commands.push(['ZADD',key,Number(value),uid]);else commands.push(['ZREM',key,uid]);}
function validBoard(board){if(GLOBALS.has(board))return true;if(/^pb:/.test(board))return PUZZLES.has(board.slice(3));const match=board.match(/^(best|current):([^:]+):(ao5|ao12|ao50|ao100)$/);return!!match&&PUZZLES.has(match[2])&&(match[1]!=='current'||match[3]!=='ao50');}
function safeText(value,max){return String(value).replace(/[<>\u0000-\u001f]/g,'').trim().slice(0,max)||'Cuber';}
function bearer(request){const value=request.headers.get('Authorization')||'';return value.startsWith('Bearer ')?value.slice(7):null;}

async function verifyFirebaseToken(idToken,env){
  const response=await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(env.FIREBASE_WEB_API_KEY)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken})});
  if(!response.ok)return null;const data=await response.json();return data.users?.[0]||null;
}
async function redis(env,command){const base=String(env.UPSTASH_REDIS_REST_URL).replace(/\/$/,'');const response=await fetch(base,{method:'POST',headers:{Authorization:`Bearer ${env.UPSTASH_REDIS_REST_TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify(command)});const data=await response.json();if(!response.ok||data.error)throw new Error(data.error||`Upstash HTTP ${response.status}`);return data.result;}
async function pipeline(env,commands){const base=String(env.UPSTASH_REDIS_REST_URL).replace(/\/$/,'');const response=await fetch(`${base}/pipeline`,{method:'POST',headers:{Authorization:`Bearer ${env.UPSTASH_REDIS_REST_TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify(commands)});const data=await response.json();if(!response.ok)throw new Error(`Upstash pipeline HTTP ${response.status}`);for(const item of data)if(item.error)throw new Error(item.error);return data.map(x=>x.result);}
function corsHeaders(origin,env){const allowed=String(env.ALLOWED_ORIGINS||'').split(',').map(x=>x.trim());const accepted=allowed.includes(origin)?origin:allowed[0]||'*';return{'Access-Control-Allow-Origin':accepted,'Vary':'Origin','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Content-Type':'application/json; charset=utf-8'};}
function json(data,status,headers){return new Response(JSON.stringify(data),{status,headers});}
