import test from 'node:test';
import assert from 'node:assert/strict';
import {pathTo} from '../public/coinMap.js';
const base=process.env.DEMO_TEST_URL;
test('coin online: two clients collect and bank race to 80 with an airdrop, share scores, then ready into another round',{skip:!base,timeout:340000},async()=>{
  const clients=[];
  const post=async(action,data={})=>{
    const response=await fetch(base+'/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    assert.equal(response.status,200);return response.json();
  };
  const snap=async token=>{
    const controller=new AbortController();
    try{
      const response=await fetch(base+'/events?token='+token,{signal:controller.signal}),reader=response.body.getReader();let data='';
      while(!data.includes('\n\n')){const {value,done}=await reader.read();assert.equal(done,false);data+=new TextDecoder().decode(value);}
      return JSON.parse(data.split('\n\n')[0].slice(6));
    }finally{controller.abort();}
  };
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  try{
    for(const asset of ['/coin.js','/coinRenderer.js','/coinMap.js','/coinSprite.js','/coinFeedback.js','/coinEvents.js','/coinAudio.js']){
      const response=await fetch(base+asset);assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/javascript/);
    }
    const sheet=await fetch(base+'/coin-spin.png');assert.equal(sheet.status,200);assert.match(sheet.headers.get('content-type'),/image\/png/);assert.ok((await sheet.arrayBuffer()).byteLength>1000);
    const pickup=await fetch(base+'/coin-pickup.wav');assert.equal(pickup.status,200);assert.match(pickup.headers.get('content-type'),/audio\/wav/);assert.equal(Buffer.from(await pickup.arrayBuffer()).toString('ascii',0,4),'RIFF');
    // Two scheduled rounds exercise the unchanged party READY/score carryover.
    clients.push(await post('create',{name:'Coin host',games:['coin','coin'],intros:true,hat:17,color:4}));
    clients.push(await post('join',{name:'Coin guest',code:clients[0].code,color:1}));
    const [host,guest]=clients;await post('start',{token:host.token});
    const held=await snap(host.token);assert.equal(held.gameId,'coin');assert.equal(held.game.phase,'countdown');assert.ok(held.holdLeft>4500);
    assert.equal(held.game.duration,300);assert.equal(held.game.targetBank,80);assert.equal(held.game.dropInterval,30);assert.equal(held.game.spawnInterval,6.5);assert.equal(held.game.bankDuration,1.5);
    for(const p of held.game.players)assert.equal(held.game.map.surfaces[Math.floor(p.y)][Math.floor(p.x)],'depot');
    await wait(200);assert.equal((await snap(guest.token)).game.time,-3,'intro holds the authoritative countdown');
    await wait(held.holdLeft+50);for(const c of clients)await post('intro-ready',{token:c.token,roundId:held.roundId});
    let ended,usedDash=false,intercepted=false,interrupted=false,holdingSeen=false,returning=false,warningSeen=false,cardSeen=false,route=[],routeKey=null,coinTarget=null;
    const deadline=Date.now()+325000;
    while(Date.now()<deadline){
      const current=await snap(host.token),g=current.game,p=g.players.find(p=>p.id===host.id);
      assert.equal(current.gameId,'coin');assert.ok(g.coins.length<=g.looseCap+g.players.length*g.carryCap);assert.ok(g.players.every(p=>p.alive));
      const floor=g.coins.filter(c=>c.kind!=='mint');assert.equal(new Set(floor.map(c=>Math.floor(c.y)*g.cols+Math.floor(c.x))).size,floor.length);
      if(g.phase==='ended'){ended=current;break;}
      if(p.carried===0)returning=false;else if(p.carried>=10||p.bankProgress>0||g.time>g.duration-25)returning=true;
      const banking=returning;
      if(g.notice?.kind==='airdrop'&&!warningSeen){const peer=await snap(guest.token);assert.equal(peer.game.notice.serial,g.notice.serial);assert.deepEqual(peer.game.airdrops,g.airdrops);warningSeen=true;}
      if(p.lastCard){cardSeen=true;assert.ok(g.airdrops.some(d=>d.openedBy===host.id&&d.card===p.lastCard));}
      if(p.bankProgress>0&&p.bankProgress<1.49){holdingSeen=true;assert.ok(p.carried>0);}
      if(p.hitWasBanking){interrupted=true;assert.ok(p.hitLost>0);}
      coinTarget=coinTarget&&g.coins.find(c=>c.id===coinTarget.id);
      if(!coinTarget)coinTarget=g.coins.filter(c=>c.pickupAt<=g.time).toSorted((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
      const drop=!cardSeen&&!banking?g.airdrops.find(d=>!d.openedBy):null;
      const target=drop|| (banking?g.bank:(coinTarget||g.bank)),key=drop?'drop'+drop.id:banking?'bank':coinTarget?'coin'+coinTarget.id:'bank';
      if(key!==routeKey||!route.length){route=pathTo(g,p,target.x,target.y);routeKey=key;}
      while(route.length&&Math.hypot(p.x-(route[0]%g.cols+.5),p.y-(Math.floor(route[0]/g.cols)+.5))<.2)route.shift();
      const waypoint=route.length?{x:route[0]%g.cols+.5,y:Math.floor(route[0]/g.cols)+.5}:target;
      const dx=waypoint.x-p.x,dy=waypoint.y-p.y,distance=Math.hypot(dx,dy),dash=!usedDash&&g.phase==='playing';
      const q=g.players.find(p=>p.id===guest.id),qx=p.x-q.x,qy=p.y-q.y,qd=Math.hypot(qx,qy);
      const intercept=!intercepted&&p.bankProgress>.15&&qd<2.8;
      if(intercept)intercepted=true;
      await Promise.all([
        post('input',{token:host.token,x:distance>.12?dx/distance:0,y:distance>.12?dy/distance:0,dash}),
        post('input',{token:guest.token,x:intercept?qx/qd:0,y:intercept?qy/qd:0,dash:intercept})
      ]);
      if(dash&&!usedDash){await wait(60);const burst=(await snap(guest.token)).game.players.find(p=>p.id===host.id);assert.ok(burst.dashReadyAt>g.time+1.2);usedDash=true;}
      await wait(100);
    }
    assert.ok(ended,'five-minute / 80-coin round reaches the server result');assert.ok(warningSeen,'both clients receive the peripheral warning');assert.ok(cardSeen,'a full 3s open automatically activates the single card');assert.ok(usedDash);assert.ok(holdingSeen,'bank progress is authoritative and visible');assert.ok(intercepted);assert.ok(interrupted,'guest dash interrupts the host deposit');
    const winner=ended.game.players.find(p=>p.id===host.id);assert.ok(winner.banked>0);assert.ok(winner.pickupSerial>0);
    assert.equal(ended.game.discardedCoins+ended.game.coins.length+ended.game.players.reduce((sum,p)=>sum+p.banked+p.carried,0),ended.game.mintedTotal+ended.game.bonusTotal,'all minted gold is carried, banked, on the floor, in flight or deliberately discarded');
    assert.ok(ended.game.time<=300);assert.equal(ended.game.endReason,'target');assert.ok(winner.banked>=80);assert.equal(ended.partyDone,false);assert.deepEqual(ended.game.winners,[host.id]);
    assert.equal(winner.score,10);assert.equal(ended.players.find(p=>p.id===host.id).score,10);assert.equal(winner.hat,17);assert.equal(winner.color,4);
    const guestView=await snap(guest.token);assert.deepEqual(guestView.game.players.map(p=>[p.banked,p.score]),ended.game.players.map(p=>[p.banked,p.score]));
    await post('ready',{token:host.token});assert.equal((await snap(guest.token)).game.phase,'ended');
    await post('ready',{token:guest.token});const next=await snap(host.token);
    assert.equal(next.queueIndex,1);assert.equal(next.game.phase,'countdown');assert.ok(next.holdLeft>4500);
    assert.ok(next.game.players.every(p=>p.banked===0&&p.carried===0&&p.openProgress===0&&!p.doubleBank&&p.wipeCharges===0&&p.frozenUntil===0));assert.equal(next.game.players.find(p=>p.id===host.id).score,10);
  }finally{for(const client of clients)await fetch(base+'/api/leave',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:client.token})});}
});
