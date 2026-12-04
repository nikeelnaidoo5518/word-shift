// Creates only one temporary WORD SHIFT room and deletes that same owned room.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {serve} from './static-server.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const server=await serve(new URL('../dist',import.meta.url).pathname);
const base=process.env.WORDSHIFT_LIVE_URL || `http://127.0.0.1:${server.address().port}/word-shift/`;
const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE || undefined,headless:true,args:['--no-sandbox']});
const errors=[];let tv,code;
async function page(viewport){
  const context=await browser.newContext({viewport});const page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));return page;
}
try{
  tv=await page({width:1280,height:720});await tv.goto(base+'?tv=1');
  assert.equal(await tv.evaluate(()=>WORD_SHIFT_FIREBASE.projectId),'sa-trivia-showdown-5518-f09c4');
  await tv.evaluate(()=>chooseMode('Classic Multiplayer'));
  await tv.getByRole('button',{name:'Create game →',exact:true}).click();
  await tv.waitForFunction(()=>state?.code,undefined,{timeout:30000}).catch(async error=>{console.log('Room setup:',await tv.locator('#roomError').textContent());throw error;});
  code=await tv.evaluate(()=>state.code);
  assert.match(await tv.locator('#joinLink').textContent(),new RegExp(`/word-shift/\\?join=${code}$`));
  const phones=[];
  for(const name of ['Release Alpha','Release Bravo']){
    const phone=await page({width:390,height:844});phones.push(phone);
    await phone.goto(base+'?join='+code);await phone.locator('#joinName').fill(name);
    await phone.getByRole('button',{name:'Join →',exact:true}).click();
    await phone.getByRole('button',{name:'Tap when ready',exact:true}).click();
  }
  await tv.waitForFunction(()=>!document.getElementById('lobbyAction').disabled);
  await tv.locator('#lobbyAction').click();await tv.locator('#tv.active').waitFor();
  const [a,b]=phones;
  await a.getByRole('button',{name:'Select letter 3, G',exact:true}).click();
  await a.locator('#keyboard').getByRole('button',{name:'T',exact:true}).click();
  await a.locator('#submitShift').click();await tv.waitForFunction(()=>state.current==='dots');
  await tv.evaluate(()=>pauseOrResume());await tv.locator('#paused.active').waitFor();
  await tv.reload();await tv.locator('#paused.active').waitFor();
  assert.equal(await tv.evaluate(()=>state.current),'dots');
  await tv.locator('#resumeButton').click();
  await b.locator('#phoneTurn').waitFor({state:'visible'});
  await b.locator('#answer').fill('cots');await b.locator('#submitShift').click();
  await a.waitForFunction(()=>state.current==='cots' && state.you.isActive);
  await a.locator('#answer').fill('cats');await a.locator('#submitShift').click();
  for(const page of [tv,a,b])await page.locator('#results.active').waitFor();
  assert.equal(await tv.evaluate(()=>state.totalMoves),3);
  assert.equal(await tv.evaluate(()=>state.players.some(p=>p.id===state.hostId)),false);
  await tv.evaluate(()=>endMatch());for(const page of [tv,a,b])await page.locator('#ended.active').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS: live display-only TV, two phone controllers, QR link, legal alternating shifts, pause/TV reload/resume, results and end game.');
}finally{
  if(tv && code)await tv.evaluate(code=>WordShiftOnline.closeOwnedRoom(code),code).catch(()=>{});
  await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
}
