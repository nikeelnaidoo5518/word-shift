import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {serve} from './static-server.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright'),engine=require('../game-engine.js');
const server=await serve(new URL('../dist',import.meta.url).pathname);
const base=process.env.CATEGORY_TEST_URL || `http://127.0.0.1:${server.address().port}/word-shift/`,live=Boolean(process.env.CATEGORY_TEST_URL);
const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE || undefined,headless:true,args:['--no-sandbox',...(!live?['--no-proxy-server']:[])]});
let tv,code;const phones=[],errors=[];
async function page(viewport){const context=await browser.newContext({viewport});const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));return page;}
async function finishRound(){
  let current=await tv.evaluate(()=>state);
  const byId=new Map(await Promise.all(phones.map(async p=>[await p.evaluate(()=>state.you.id),p])));
  for(const word of engine.shortestPath(current.current,current.target).slice(1)){
    current=await byId.get(current.activePlayerId).evaluate(async({word,version})=>{
      const response=await WordShiftOnline.request(`/api/rooms/${room}/move`,{method:'POST',body:JSON.stringify({word,version})});
      if(!response.ok)throw Error(await response.text());return response.json();
    },{word,version:current.version});
  }
  await tv.waitForFunction(()=>['roundResults','complete'].includes(state.phase));
}
async function choose(page,category,pack){
  await page.evaluate(()=>openMatchMenu());
  await page.getByRole('button',{name:'Category & difficulty',exact:true}).click();
  await page.locator('#voteCategory').selectOption(category);await page.locator('#votePack').selectOption(pack);
  await page.locator('#applyPuzzleButton').click();
  await page.waitForFunction(({category,pack})=>!requestBusy && state.nextPuzzle?.category===category && state.nextPuzzle?.pack===pack,{category,pack});
}
try{
  tv=await page({width:1280,height:720});await tv.goto(base+'?tv=1');
  assert.equal(await tv.evaluate(()=>WORD_SHIFT_FIREBASE.projectId),live?'sa-trivia-showdown-5518-f09c4':'demo-word-shift');
  await tv.evaluate(()=>chooseMode('Classic Multiplayer'));await tv.locator('#matchFormat').selectOption('quick');
  await tv.getByRole('button',{name:'Create game →',exact:true}).click();await tv.waitForFunction(()=>state?.code);code=await tv.evaluate(()=>state.code);
  // The remote can now edit category after the room exists, before any phone joins.
  await tv.getByRole('button',{name:'Category & difficulty',exact:true}).click();
  await tv.evaluate(()=>{document.getElementById('voteCategory').focus();wordShiftRemote('ArrowRight');});
  assert.equal(await tv.locator('#voteCategory').inputValue(),'animals');
  await tv.locator('#votePack').selectOption('beginner');await tv.locator('#applyPuzzleButton').click();
  await tv.waitForFunction(()=>!requestBusy && state.category==='animals' && state.nextPuzzle?.category==='animals');
  await tv.reload();await tv.locator('#lobby.active').waitFor();assert.equal(await tv.evaluate(()=>state.nextPuzzle.pack),'beginner');
  for(const name of ['Category Captain','Category Guest']){
    const p=await page({width:390,height:844});phones.push(p);await p.goto(base+'?join='+code);
    await p.locator('#joinName').fill(name);await p.getByRole('button',{name:'Join →',exact:true}).click();
    await p.getByRole('button',{name:'Tap when ready',exact:true}).click();
  }
  await tv.waitForFunction(()=>!document.getElementById('lobbyAction').disabled);await tv.locator('#lobbyAction').click();await tv.locator('#tv.active').waitFor();
  for(const phone of phones)await phone.waitForFunction(()=>state.phase==='playing');
  assert.equal(await tv.evaluate(()=>state.category),'animals');assert.equal(await tv.evaluate(()=>state.current.length),3);
  const snapshot=await tv.evaluate(()=>({current:state.current,target:state.target,deadline:state.turnDeadline,round:state.round}));
  await choose(phones[0],'food','intermediate');
  await tv.waitForFunction(()=>state.nextPuzzle?.category==='food');
  assert.deepEqual(await tv.evaluate(()=>({current:state.current,target:state.target,deadline:state.turnDeadline,round:state.round})),snapshot,'Changing the next category must not restart the current ladder or clock');
  await phones[1].evaluate(()=>showVoting());assert.equal(await phones[1].locator('#applyPuzzleButton').isVisible(),false);assert.equal(await phones[1].locator('#voteCategory').isDisabled(),true);
  const denied=await phones[1].evaluate(()=>WordShiftOnline.request(`/api/rooms/${room}/configure`,{method:'POST',body:JSON.stringify({category:'sport',pack:'expert',version:state.version})}).then(r=>r.status));assert.equal(denied,403);
  await tv.reload();await tv.locator('#tv.active').waitFor();assert.equal(await tv.evaluate(()=>state.nextPuzzle.category),'food');
  await finishRound();await tv.locator('#nextButton').click();await tv.waitForFunction(()=>state.round===2);
  assert.equal(await tv.evaluate(()=>state.category),'food');assert.equal(await tv.evaluate(()=>state.current.length),4);
  await finishRound();await choose(tv,'nature','expert');await tv.evaluate(()=>show('results'));await tv.locator('#nextButton').click();await tv.waitForFunction(()=>state.round===3);
  assert.equal(await tv.evaluate(()=>state.category),'nature');assert.equal(await tv.evaluate(()=>state.current.length),5);
  await finishRound();await tv.locator('#victory.active').waitFor();
  await choose(tv,'sport','beginner');await tv.evaluate(()=>playAgain());await tv.locator('#tv.active').waitFor();
  assert.equal(await tv.evaluate(()=>state.category),'sport');assert.equal(await tv.evaluate(()=>state.current.length),3);assert.equal(await tv.evaluate(()=>state.variedPuzzles),false);
  assert.deepEqual(errors,[]);
  console.log('PASS: TV remote category editing after creation, captain changes during play, private control permissions, queued settings/reload, next-round difficulty and rematch selection.');
}catch(error){
  for(const page of [tv,...phones].filter(Boolean))console.log('Category diagnostic',await page.evaluate(()=>({screen:document.querySelector('.screen.active')?.id,phase:state?.phase,category:state?.category,nextPuzzle:state?.nextPuzzle,canControl:state?.you?.canControl,message:document.getElementById('voteMessage').textContent,connection:document.getElementById('connectionText').textContent})).catch(()=>null));
  throw error;
}finally{
  if(tv && code)await tv.evaluate(code=>WordShiftOnline.closeOwnedRoom(code),code).catch(()=>{});
  await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
}
