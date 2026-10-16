import test from 'node:test';
import assert from 'node:assert/strict';
// Opt-in integration suite against a running local demo: DEMO_TEST_URL=http://localhost:4173 npm test
const base=process.env.DEMO_TEST_URL;
test('two clients: room sync, host permissions, game start, movement, replay and host transfer',{skip:!base,timeout:15000},async()=>{
  const post=async(path,data={})=>{const r=await fetch(base+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});return {status:r.status,data:await r.json()};};
  const snap=async token=>{const ctrl=new AbortController();try{const res=await fetch(base+'/events?token='+token,{signal:ctrl.signal}),reader=res.body.getReader();let text='';while(!text.includes('\n\n')){const {value,done}=await reader.read();if(done)throw Error('stream ended');text+=new TextDecoder().decode(value);}return JSON.parse(text.split('\n\n')[0].slice(6));}finally{ctrl.abort();}};
  let a,b,c;
  try{
    a=(await post('create',{name:'Test host'})).data;b=(await post('join',{code:a.code,name:'Test guest'})).data;
    assert.equal((await snap(a.token)).players.length,2);assert.equal((await snap(b.token)).host,a.id);
    assert.equal((await post('start',{token:b.token})).status,403);
    assert.equal((await post('start',{token:a.token})).status,200);
    assert.equal((await post('join',{code:a.code,name:'Too late'})).status,409);
    await new Promise(r=>setTimeout(r,3100));
    for(let i=0;i<5;i++){await post('input',{token:a.token,x:1,y:0,jump:false});await new Promise(r=>setTimeout(r,50));}
    const ga=(await snap(a.token)).game,gb=(await snap(b.token)).game;
    assert.ok(ga.players[0].x>3.5);assert.ok(Math.abs(ga.players[0].x-gb.players[0].x)<.3);assert.ok(ga.tiles.some(t=>t!==null));
    // Both clients must eventually fall through both islands; poll instead of assuming a fixed death time.
    let ended=false;
    for(let i=0;i<40&&!ended;i++){await new Promise(r=>setTimeout(r,200));ended=(await snap(a.token)).game.phase==='ended';}
    assert.equal(ended,true);
    assert.equal((await post('start',{token:a.token})).status,200);
    await post('leave',{token:a.token});a=null;assert.equal((await snap(b.token)).host,b.id);
    assert.equal((await post('input',{token:'not-a-token',x:0,y:0})).status,401);
  }finally{if(a)await post('leave',{token:a.token});if(b)await post('leave',{token:b.token});if(c)await post('leave',{token:c.token});}
});
