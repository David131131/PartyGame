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

test('hot potato: dash and tunnel inputs sync, explosions restore survivors, and the final duel has one winner',{skip:!base,timeout:60000},async()=>{
  const clients=[];
  const post=async(action,data={})=>{const response=await fetch(base+'/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});assert.equal(response.status,200);return response.json();};
  const snap=async token=>{
    const ctrl=new AbortController();try{
      const response=await fetch(base+'/events?token='+token,{signal:ctrl.signal}),reader=response.body.getReader();let text='';
      while(!text.includes('\n\n')){const {value,done}=await reader.read();assert.equal(done,false);text+=new TextDecoder().decode(value);}
      return JSON.parse(text.split('\n\n')[0].slice(6));
    }finally{ctrl.abort();}
  };
  try{
    clients.push(await post('create',{name:'Potato host',games:['potato']}));
    for(const name of ['Potato guest','Potato third'])clients.push(await post('join',{name,code:clients[0].code}));
    await post('start',{token:clients[0].token});
    await new Promise(resolve=>setTimeout(resolve,3100));
    const initial=(await snap(clients[0].token)).game;
    assert.equal(initial.passCd,1.5);assert.equal(initial.holderMultiplier,1.2);assert.equal(initial.speed,3.75);assert.equal(initial.cols,21);assert.equal(initial.rows,17);assert.equal(initial.map.pads.length,13);
    assert.ok(initial.players.every(p=>p.dashCharges===2));
    await Promise.all(clients.map(c=>post('input',{token:c.token,x:0,y:0,dash:true})));
    await new Promise(resolve=>setTimeout(resolve,150));
    const after=(await snap(clients[0].token)).game;
    assert.ok(after.players.every(p=>p.dashCharges===1),'all three clients spent one of their two charges');
    const guest=(await snap(clients[1].token)).game;
    assert.deepEqual(guest.players.map(p=>p.dashCharges),after.players.map(p=>p.dashCharges));
    // Only the randomly assigned holder may use a hatch. Approach its nearest
    // entrance through normal client inputs, without mutating server state.
    const carrier=clients.find(c=>c.id===initial.holder);
    const nearestHatch=player=>initial.map.tunnels.toSorted((a,b)=>Math.hypot(a.x+.5-player.x,a.y+.5-player.y)-Math.hypot(b.x+.5-player.x,b.y+.5-player.y))[0];
    const approach=async(client,hatch)=>{
      for(let i=0;i<45;i++){
        const current=(await snap(client.token)).game.players.find(p=>p.id===client.id);
        const dx=hatch.x+.5-current.x,dy=hatch.y+.5-current.y,d=Math.hypot(dx,dy);
        if(d<initial.tunnelRange-.15){await post('input',{token:client.token,x:0,y:0});return;}
        await post('input',{token:client.token,x:dx/d,y:dy/d});
        await new Promise(resolve=>setTimeout(resolve,50));
      }
      assert.fail('player did not reach the hatch');
    };
    const entrance=nearestHatch(after.players.find(p=>p.id===carrier.id)),exit=initial.map.tunnels.find(t=>t.id===entrance.to);
    await approach(carrier,entrance);
    await post('input',{token:carrier.token,x:0,y:0,interact:true});
    await new Promise(resolve=>setTimeout(resolve,100));
    const warped=(await snap(clients[1].token)).game,traveller=warped.players.find(p=>p.id===carrier.id);
    assert.equal(traveller.x,exit.x+.5);assert.equal(traveller.y,exit.y+.5);
    assert.ok(warped.tunnelLocks[entrance.pair]>warped.time+4.8);assert.equal(traveller.dashCharges,1);
    assert.equal(warped.tunnelLocks[initial.map.tunnels.find(t=>t.pair!==entrance.pair).pair],0);
    const ownerView=(await snap(carrier.token)).game;assert.deepEqual(ownerView.tunnelLocks,warped.tunnelLocks);
    assert.equal(warped.bombAt,initial.bombAt,'travelling preserves the live fuse');
    // A non-holder cannot use even an available route or start its cooldown.
    const pursuer=clients.find(c=>c.id!==carrier.id);
    const deniedHatch=nearestHatch(warped.players.find(p=>p.id===pursuer.id));
    await approach(pursuer,deniedHatch);
    await new Promise(resolve=>setTimeout(resolve,50));
    const beforeBlocked=(await snap(pursuer.token)).game.players.find(p=>p.id===pursuer.id);
    await post('input',{token:pursuer.token,x:0,y:0,interact:true});
    await new Promise(resolve=>setTimeout(resolve,100));
    const blocked=(await snap(clients[2].token)).game,blockedPlayer=blocked.players.find(p=>p.id===pursuer.id);
    assert.equal(blockedPlayer.x,beforeBlocked.x);assert.equal(blockedPlayer.y,beforeBlocked.y);
    assert.equal(blockedPlayer.teleportedAt,null);assert.deepEqual(blocked.tunnelLocks,warped.tunnelLocks);
    let exploded;
    for(let i=0;i<110;i++){
      await Promise.all(clients.map(c=>post('input',{token:c.token,x:0,y:0,dash:false})));
      await new Promise(resolve=>setTimeout(resolve,200));
      const game=(await snap(clients[0].token)).game;
      if(game.players.some(p=>!p.alive)){exploded=game;break;}
    }
    assert.ok(exploded,'first bomb exploded');
    assert.equal(exploded.players.filter(p=>p.alive).length,2);
    for(const p of exploded.players)assert.equal(p.dashCharges,p.alive?2:0);
    assert.ok(exploded.bombAt>exploded.time+19);
    let settled;
    for(let i=0;i<110;i++){
      await Promise.all(clients.map(c=>post('input',{token:c.token,x:0,y:0,dash:false})));
      await new Promise(resolve=>setTimeout(resolve,200));
      const game=(await snap(clients[0].token)).game;
      if(game.phase==='ended'){settled=game;break;}
    }
    assert.ok(settled,'the final bomb resolves the duel');
    const survivor=settled.players.filter(p=>p.alive);
    assert.equal(survivor.length,1);assert.deepEqual(settled.winners,[survivor[0].id]);
    assert.equal(survivor[0].score,10);assert.equal(settled.holder,null);
    for(const client of clients){
      const view=await snap(client.token);
      assert.deepEqual(view.game.winners,settled.winners,'all clients agree on the sole winner');
      assert.equal(view.players.find(p=>p.id===survivor[0].id).score,10,'room carries the winner score forward');
    }
  }finally{for(const c of clients)await post('leave',{token:c.token});}
});
