import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {serve} from './static-server.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const engine=require('../game-engine.js'),{createRules}=require('../room-rules.js');
const rules=createRules(engine,{isConnected:()=>true});
function fixture(mode='classic',count=2){
  const room=rules.makeRoom({code:'ABCDE',mode,hostId:'tv',displayOnly:true});
  for(let i=0;i<count;i++)room.players.push({id:'p'+i,name:'Phone '+i,avatar:'🦊',score:0,ready:true,roundWins:0});
  return room;
}
const server=await serve(new URL('../dist',import.meta.url).pathname);
const base=`http://127.0.0.1:${server.address().port}/word-shift/`;
const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE || undefined,headless:true,args:['--no-sandbox','--no-proxy-server']});
let context,page;const errors=[];
async function fresh(query=''){
  if(context)await context.close();
  context=await browser.newContext({viewport:{width:1280,height:720}});
  page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base+query);
  // Deterministic transport responses exercise ordering without contacting Firebase.
  await page.evaluate(()=>{
    WordShiftOnline.events=()=>Object.assign(new EventTarget(),{close(){},readyState:1});
  });
}
try{
  for(const joining of [false,true]){
    await fresh(joining?'?join=ABCDE':'?tv=1');
    const room=fixture(),state=rules.publicState(room,joining?room.players[0]:room.display);
    await page.evaluate(({joining,state})=>{
      globalThis.calls=0;
      WordShiftOnline.request=()=>{calls++;return new Promise(resolve=>{globalThis.release=()=>resolve(new Response(JSON.stringify({state,token:'test'}),{status:201}));});};
      if(joining){document.getElementById('joinName').value='Phone';document.getElementById('joinCode').value='ABCDE';}
      else chooseMode('Classic Multiplayer');
      globalThis.pending=Promise.all(joining?[joinRoom(),joinRoom()]:[createRoom(),createRoom()]);
    },{joining,state});
    assert.equal(await page.evaluate(()=>calls),1,'Repeated taps make one request');
    await page.evaluate(async()=>{release();await pending;});
    assert.equal(await page.evaluate(()=>state.code),'ABCDE');
    await page.evaluate(async()=>{WordShiftOnline.request=async()=>new Response('{}',{status:200});await returnToStart();chooseMode('Classic Multiplayer');});
    assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('join-only')),false);
    if(joining)assert.equal(await page.locator('#hostName').isVisible(),true,'QR guests can create another game');
  }

  await fresh();
  const daily=fixture('daily',1);rules.action(daily,daily.display,'start');
  const before=rules.publicState(daily,daily.players[0]);
  const nextWord=engine.shortestPath(daily.current,daily.puzzle.target)[1];
  rules.action(daily,daily.players[0],'move',{word:nextWord,version:daily.version});
  const after=rules.publicState(daily,daily.players[0]);
  assert.equal(after.phase,'playing');
  await page.evaluate(async({before,after,nextWord})=>{
    updateState(before);show('phone');document.getElementById('answer').value=nextWord;
    WordShiftOnline.request=async()=>{updateState(after);return new Response(JSON.stringify(after));};
    await submitWord();
  },{before,after,nextWord});
  assert.equal(await page.locator('#answer').inputValue(),after.current,'An event before the response must not erase the next draft');
  assert.equal(await page.locator('#submitShift').isDisabled(),true);
  const word2=engine.shortestPath(after.current,after.target)[1];
  const index=[...word2].findIndex((letter,i)=>letter!==after.current[i]);
  await page.evaluate(({word2,index})=>{selectLetter(index);typeKey(word2[index]);},{word2,index});
  assert.equal(await page.locator('#submitShift').isEnabled(),true);
  rules.action(daily,daily.display,'pause');const paused=rules.publicState(daily,daily.players[0]);
  rules.action(daily,daily.display,'resume');const resumed=rules.publicState(daily,daily.players[0]);
  await page.evaluate(({paused,resumed})=>{updateState(paused);updateState(resumed);},{paused,resumed});
  assert.equal(await page.locator('#answer').inputValue(),word2,'Pause/resume preserves the planned one-letter shift');
  rules.applyTimeout(daily);const timedOut=rules.publicState(daily,daily.players[0]);
  await page.evaluate(next=>updateState(next),timedOut);
  assert.equal(await page.locator('#answer').inputValue(),timedOut.current,'Solo timeout starts a new draft even when player and word stay the same');
  await page.evaluate(()=>show('lobby'));
  assert.equal(await page.locator('#phone.active').count(),1,'An old lobby link returns to the current game');

  // Failed and untracked daily runs may keep points, but never become a daily best.
  const complete={...timedOut,phase:'complete',matchId:'failed',unresolved:true,replay:{winnerId:null,elapsedMs:1000},summary:[{...after.summary[0],valid:1,fastestTargetMs:null}],championIds:['p0']};
  await page.evaluate(next=>{updateState(next);show('tv');},complete);
  assert.equal(await page.locator('#victory.active').count(),1);
  assert.equal(await page.evaluate(()=>Object.values(WordShiftFun.readRecords().entries)[0].dailyBest),undefined);
  complete.matchId='legacy';complete.unresolved=false;complete.replay.winnerId='p0';complete.replay.elapsedMs=null;
  await page.evaluate(next=>WordShiftFun.saveRecords(next),complete);
  assert.equal(await page.evaluate(()=>Object.values(WordShiftFun.readRecords().entries)[0].dailyBest),undefined);
  complete.matchId='completed';complete.summary[0].fastestTargetMs=1200;
  await page.evaluate(next=>WordShiftFun.saveRecords(next),complete);
  assert.equal(await page.evaluate(()=>Object.values(WordShiftFun.readRecords().entries)[0].dailyBest.ms),1200);
  await page.evaluate(async()=>{state.you.canControl=false;renderVictory();await playAgain();});
  assert.equal(await page.locator('#playAgainButton').isDisabled(),true);
  assert.equal(await page.locator('#victory.active').count(),1,'Guests wait for the captain rather than abandoning their seat');
  // Neither a success nor an error from an old reconnect may restore a departed room.
  for(const status of [200,409]){
    await page.evaluate(async({next,status})=>{
      updateState(next);token='test';
      WordShiftOnline.request=async(url,options)=>options?.method==='POST'?new Response('{}'):new Promise(resolve=>{globalThis.finishReconnect=()=>resolve(new Response(JSON.stringify(status===200?next:{error:'Old session',state:next}),{status}));});
      globalThis.pendingReconnect=reconnectRoom();
      await returnToStart();finishReconnect();await pendingReconnect;
    },{next:timedOut,status});
    assert.equal(await page.evaluate(()=>state),null);
    assert.equal(await page.locator('#home.active').count(),1);
  }

  await fresh();
  const team=fixture('teams',4);team.teamDiscussion=true;rules.action(team,team.display,'start');
  const timed=rules.publicState(team,team.display);
  // Simulate a phone clock several minutes ahead of the Node server.
  timed.serverNow=1_000_000;timed.turnBeginsAt=1_010_000;timed.turnDeadline=1_050_000;
  await page.evaluate(next=>{delete globalThis.WordShiftOnline;updateState(next);paintClock();},timed);
  assert.equal(await page.locator('#clock').textContent(),'10');
  assert.ok(await page.evaluate(()=>Math.abs(localDeadline-Date.now()-50000)<500));

  await fresh();
  await page.evaluate(()=>{
    globalThis.audioGains=[];const createGain=AudioContext.prototype.createGain;
    AudioContext.prototype.createGain=function(){const gain=createGain.call(this);audioGains.push(gain);return gain;};
    openMatchMenu();
  });
  await page.locator('#matchMenu [data-music-toggle]').click();
  assert.equal(await page.evaluate(()=>WordShiftMusic.enabled),false);
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  assert.equal(await page.evaluate(()=>audioGains[0].gain.value),0,'Returning to a muted tab cannot restore the music gain');

  await fresh('?tv=1');
  await page.evaluate(()=>{chooseMode('Team Battle');document.getElementById('teamDiscussion').focus();wordShiftRemote('Enter');});
  assert.equal(await page.locator('#teamDiscussion').isChecked(),true,'TV OK toggles a checkbox instead of opening the keyboard');
  await page.keyboard.press('Enter');assert.equal(await page.locator('#teamDiscussion').isChecked(),false);
  assert.deepEqual(errors,[]);
  console.log('PASS: duplicate taps, response/event ordering, QR return, phase navigation, daily record validity, guest rematch, server clock skew and TV checkboxes.');
}finally{
  await context?.close();await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
}
