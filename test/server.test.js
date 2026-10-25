import test from 'node:test';
import assert from 'node:assert/strict';
import {courseFrames} from '../testSupport/waitingCourse.js';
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
    let initial;
    // Wait for the actual authoritative phase; fixed sleeps race slow CI/CPU.
    for(let i=0;i<100;i++){
      initial=(await snap(clients[0].token)).game;
      if(initial.phase==='playing'&&initial.holder)break;
      await new Promise(resolve=>setTimeout(resolve,50));
    }
    assert.equal(initial.phase,'playing');assert.ok(initial.holder);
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

test('waiting room: guests move and jump together, arrivals preserve positions, and only the host opens the gate',{skip:!base,timeout:15000},async()=>{
  const clients=[];
  const post=async(action,data={})=>{const r=await fetch(base+'/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});return {status:r.status,data:await r.json()};};
  const snap=async token=>{
    const ctrl=new AbortController();try{
      const res=await fetch(base+'/events?token='+token,{signal:ctrl.signal}),reader=res.body.getReader();let text='';
      while(!text.includes('\n\n')){const {value,done}=await reader.read();assert.equal(done,false);text+=new TextDecoder().decode(value);}
      return JSON.parse(text.split('\n\n')[0].slice(6));
    }finally{ctrl.abort();}
  };
  try{
    const host=(await post('create',{name:'Terminal host',games:['potato'],color:4,hat:17})).data;clients.push(host);
    assert.equal(host.game,null);assert.equal(host.lobby.phase,'waiting');assert.equal(host.lobby.players[0].hat,17);
    assert.equal((await post('start',{token:host.token})).status,400);
    await post('input',{token:host.token,x:1,y:0,jump:true});
    await new Promise(r=>setTimeout(r,140));
    const moved=(await snap(host.token)).lobby.players[0];assert.ok(moved.x>5);assert.ok(moved.jump>0);
    await post('input',{token:host.token,x:0,y:0});
    const guest=(await post('join',{code:host.code,name:'Terminal guest'})).data;clients.push(guest);
    const joined=await snap(guest.token);
    assert.equal(joined.game,null);assert.equal(joined.lobby.players.length,2);
    assert.ok(Math.abs(joined.lobby.players[0].x-moved.x)<.2,'a new arrival does not reset existing positions');
    assert.equal((await post('start',{token:guest.token})).status,403);
    await post('input',{token:guest.token,x:1,y:0});await new Promise(r=>setTimeout(r,150));
    const a=await snap(host.token),b=await snap(guest.token);
    assert.ok(a.lobby.players.find(p=>p.id===guest.id).x>7);
    assert.ok(Math.abs(a.lobby.players[1].x-b.lobby.players[1].x)<.3,'both clients see the same moving guest');
    await new Promise(r=>setTimeout(r,550));const stopped=(await snap(host.token)).lobby.players[1].x;
    await new Promise(r=>setTimeout(r,150));assert.equal((await snap(host.token)).lobby.players[1].x,stopped,'stale input stops moving');
    await post('leave',{token:host.token});clients.splice(0,1);
    const transferred=await snap(guest.token);assert.equal(transferred.host,guest.id);assert.equal(transferred.lobby.players.length,1);
    const newcomer=(await post('join',{code:host.code,name:'Next friend'})).data;clients.push(newcomer);
    assert.equal((await post('start',{token:guest.token})).status,200);
    const started=await snap(guest.token);assert.equal(started.lobby,null);assert.equal(started.gameId,'potato');assert.equal(started.game.phase,'countdown');
    assert.ok(started.game.players.every(p=>p.score===0&&p.alive));
  }finally{for(const c of clients)await post('leave',{token:c.token});}
});

test('waiting room: sequenced input batches acknowledge simulated frames once and stay out of mini-games',{skip:!base,timeout:15000},async()=>{
  const clients=[];
  const post=async(action,data={})=>{const r=await fetch(base+'/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});assert.equal(r.status,200);return r.json();};
  const snap=async token=>{
    const ctrl=new AbortController();try{
      const r=await fetch(base+'/events?token='+token,{signal:ctrl.signal}),reader=r.body.getReader();let text='';
      while(!text.includes('\n\n')){const {value,done}=await reader.read();assert.equal(done,false);text+=new TextDecoder().decode(value);}
      return JSON.parse(text.split('\n\n')[0].slice(6));
    }finally{ctrl.abort();}
  };
  try{
    const a=await post('create',{name:'Predicted host',games:['colorrush']}),b=await post('join',{name:'Predicted guest',code:a.code});clients.push(a,b);
    const frames=Array.from({length:3},(_,i)=>({seq:i+1,x:1,y:0,jump:i===0}));
    assert.equal((await post('input',{token:a.token,frames})).queuedSeq,3);
    let first;
    for(let i=0;i<20;i++){
      first=(await snap(b.token)).lobby.players.find(p=>p.id===a.id);
      if(first.ackSeq===3)break;await new Promise(r=>setTimeout(r,20));
    }
    assert.equal(first.ackSeq,3);assert.ok(Math.abs(first.x-5.2)<1e-8);assert.ok(first.jump>0);
    assert.equal((await post('input',{token:a.token,frames})).queuedSeq,3);
    await new Promise(r=>setTimeout(r,80));
    const repeated=(await snap(a.token)).lobby.players.find(p=>p.id===a.id);assert.equal(repeated.ackSeq,3);assert.equal(repeated.x,first.x);
    await post('start',{token:a.token});const started=await snap(b.token);
    assert.equal(started.lobby,null);assert.equal(started.game.phase,'countdown');assert.equal(started.gameId,'colorrush');
    assert.ok(started.game.players.every(p=>p.ackSeq===0&&p.score===0),'round prediction starts a new sequence, independent of the lobby');
    await post('input',{token:a.token,frames});await new Promise(r=>setTimeout(r,60));
    const clean=await snap(b.token);
    assert.ok(clean.game.players.every(p=>p.ackSeq===0),'old lobby frames without this round ID cannot enter the mini-game');
  }finally{for(const c of clients)await post('leave',{token:c.token});}
});

test('rainbow reward: a real course run awards one skin, preserves hats, and carries it into all three games',{skip:!base,timeout:45000},async()=>{
  const clients=[];
  const post=async(action,data={})=>{const r=await fetch(base+'/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});assert.equal(r.status,200);return r.json();};
  const snap=async token=>{
    const ctrl=new AbortController();try{
      const r=await fetch(base+'/events?token='+token,{signal:ctrl.signal}),reader=r.body.getReader();let text='';
      while(!text.includes('\n\n')){const {value,done}=await reader.read();assert.equal(done,false);text+=new TextDecoder().decode(value);}
      return JSON.parse(text.split('\n\n')[0].slice(6));
    }finally{ctrl.abort();}
  };
  try{
    const a=await post('create',{name:'Rainbow runner',games:['colorrush'],color:4,hat:17,skin:'rainbow'});clients.push(a);
    const b=await post('join',{name:'Other runner',code:a.code,color:2,hat:3,skin:'rainbow'});clients.push(b);
    assert.ok(b.players.every(p=>p.skin===null),'clients cannot request this reward in create/join');
    await post('input',{token:b.token,skin:'rainbow',checkpoint:5,laps:999,x:0,y:0});
    const frames=courseFrames({id:a.id,name:'Rainbow runner',color:4,hat:17,skin:null,score:0});
    for(let i=0;i<frames.length;i+=12){await post('input',{token:a.token,frames:frames.slice(i,i+12)});await new Promise(r=>setTimeout(r,200));}
    let earned;
    for(let i=0;i<20;i++){earned=await snap(b.token);if(earned.lobby.rainbowWinner)break;await new Promise(r=>setTimeout(r,50));}
    assert.equal(earned.lobby.rainbowWinner,a.id);assert.equal(earned.lobby.rainbowWinnerName,'Rainbow runner');
    assert.equal(earned.players.filter(p=>p.skin==='rainbow').length,1);
    const owner=earned.players.find(p=>p.id===a.id);assert.equal(owner.skin,'rainbow');assert.equal(owner.hat,17);assert.equal(owner.color,4);assert.equal(owner.score,0);
    assert.equal(earned.lobby.players.find(p=>p.id===a.id).skin,'rainbow');
    assert.equal((await snap(a.token)).players.find(p=>p.id===b.id).skin,null);
    for(const gameId of ['colorrush','skywalker','potato']){
      await post('start',{token:a.token,games:[gameId]});const started=await snap(b.token);
      assert.equal(started.gameId,gameId);assert.equal(started.game.players.find(p=>p.id===a.id).skin,'rainbow');
      assert.equal(started.game.players.find(p=>p.id===a.id).hat,17);assert.equal(started.game.players.find(p=>p.id===a.id).color,4);
      assert.equal(started.game.players.find(p=>p.id===b.id).skin,null);
      if(gameId==='potato')break;
      let ended=false;
      for(let i=0;i<80;i++){
        await Promise.all(clients.map(c=>post('input',{token:c.token,x:0,y:0})));
        await new Promise(r=>setTimeout(r,180));if((await snap(a.token)).game.phase==='ended'){ended=true;break;}
      }
      assert.equal(ended,true,'the round settles so the same room can start another game');
    }
  }finally{for(const c of clients)await post('leave',{token:c.token});}
});
