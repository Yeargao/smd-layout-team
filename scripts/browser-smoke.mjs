import { chromium } from '../.browser-test/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
const url='http://127.0.0.1:4173';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173','--strictPort'],{stdio:'inherit'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}if(i===99)throw Error('Preview failed');await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);
 const fixture='fixtures/pretty/nested-orthogonal';
 await page.locator('input[aria-label="Import Pretty Pair"]').setInputFiles([fixture+'.smd.json',fixture+'.layout.json']);
 await page.locator('[data-node-id="move"]').waitFor();
 assert.equal(await page.locator('[data-edge-id]').count(),10);
 const original=await page.locator('[data-node-id="move"] rect').getAttribute('x');
 const shape=page.locator('[data-node-id="move"] rect').first();const box=await shape.boundingBox();assert.ok(box);
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2+9,box.y+box.height/2+3,{steps:5});await page.mouse.up();
 assert.notEqual(await shape.getAttribute('x'),original);
 const header=page.locator('[data-region-id="operating"] > text').first();
 await header.click({button:'right'});
 await page.getByRole('menuitem',{name:'Collapse Region'}).click();
 await page.locator('[data-node-id="operating"]').waitFor();
 assert.equal(await page.locator('[data-node-id="move"]').count(),0);
 await page.locator('[data-node-id="operating"] circle').click({button:'right'});
 await page.getByRole('menuitem',{name:'Expand Region'}).click();
 await page.locator('[data-node-id="move"]').waitFor();
 const changed=await shape.getAttribute('x');
 const downloaded=page.waitForEvent('download');await page.getByRole('button',{name:'Save JSON',exact:true}).click();
 const download=await downloaded;const path=await download.path();const data=JSON.parse(await readFile(path,'utf8'));assert.equal(data.layoutApplied,true);
 await page.locator('input[aria-label="Load Saved JSON"]').setInputFiles({name:'saved.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await page.getByRole('status').filter({hasText:'載入儲存檔完成'}).waitFor();
 assert.equal(await shape.getAttribute('x'),changed);
 await page.locator('input[aria-label="Import External JSON"]').setInputFiles('fixtures/pretty/submachine-internal.smd.json');
 await page.locator('[data-node-id="entry"]').waitFor();assert.equal(await page.locator('[data-node-id="exit"]').count(),1);
 await page.getByText(/UML diagnostics/).click();
 await mkdir('browser-evidence',{recursive:true});
 for(const width of [320,360,390,768,1024,1280,1440]){
  await page.setViewportSize({width,height:900});await page.getByRole('button',{name:'符合畫面'}).click();
  const dims=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth,canvas:document.querySelector('.diagram-canvas').getBoundingClientRect().width}));
  assert.ok(dims.document<=dims.viewport+1,`horizontal overflow at ${width}: ${JSON.stringify(dims)}`);assert.ok(dims.canvas>100);
  await page.screenshot({path:`browser-evidence/smd-${width}.png`,fullPage:true});
  console.log('Responsive viewport passed: '+width);
 }
 await page.setViewportSize({width:1440,height:900});
 const stateEntry=await page.locator('[data-node-id="entry"] circle').getAttribute('cx');
 await page.getByRole('button',{name:'Activity',exact:true}).click();
 let pane=page.locator('.workspace-pane:not([hidden])');
 await pane.locator('[data-activity-node="login"]').waitFor();
 assert.equal(await pane.locator('[data-activity-node]').count(),6);
 const activityNode=pane.locator('[data-activity-node="login"] rect').first();const activityBefore=await activityNode.getAttribute('y');const ab=await activityNode.boundingBox();assert.ok(ab);await page.mouse.move(ab.x+ab.width/2,ab.y+ab.height/2);await page.mouse.down();await page.mouse.move(ab.x+ab.width/2,ab.y+ab.height/2+16,{steps:5});await page.mouse.up();const activityAfter=await activityNode.getAttribute('y');assert.notEqual(activityBefore,activityAfter);
 const adl=page.waitForEvent('download');await pane.getByRole('button',{name:'Save JSON',exact:true}).click();const ad=await adl;const adata=JSON.parse(await readFile(await ad.path(),'utf8'));
 await pane.locator('input[aria-label="Load Saved JSON"]').setInputFiles({name:'activity.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(adata))});await pane.getByRole('status').filter({hasText:'Activity restored'}).waitFor();assert.equal(await activityNode.getAttribute('y'),activityAfter);
 await page.getByRole('button',{name:'Sequence',exact:true}).click();pane=page.locator('.workspace-pane:not([hidden])');await pane.locator('.dsd-lifeline').first().waitFor();assert.equal(await pane.locator('.dsd-lifeline').count(),6);assert.equal(await pane.locator('.dsd-message').count(),6);
 const line=pane.locator('.dsd-lifeline-box').first();const beforeX=await line.getAttribute('x');const lb=await line.boundingBox();assert.ok(lb);await page.mouse.move(lb.x+lb.width/2,lb.y+lb.height/2);await page.mouse.down();await page.mouse.move(lb.x+lb.width/2+18,lb.y+lb.height/2,{steps:5});await page.mouse.up();const afterX=await line.getAttribute('x');assert.notEqual(afterX,beforeX);
 const sdl=page.waitForEvent('download');await pane.getByRole('button',{name:'Save JSON',exact:true}).click();const sd=await sdl;const sdata=JSON.parse(await readFile(await sd.path(),'utf8'));await pane.locator('input[aria-label="Load Saved JSON"]').setInputFiles({name:'sequence.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(sdata))});await pane.getByRole('status').filter({hasText:'Sequence loaded'}).waitFor();assert.equal(await line.getAttribute('x'),afterX);
 for(const diagram of ['Activity','Sequence']){await page.getByRole('button',{name:diagram,exact:true}).click();pane=page.locator('.workspace-pane:not([hidden])');for(const width of [320,360,390,768,1024,1280,1440]){await page.setViewportSize({width,height:900});await pane.getByRole('button',{name:'符合畫面'}).click();const dim=await page.evaluate(()=>({width:innerWidth,doc:document.documentElement.scrollWidth}));assert.ok(dim.doc<=dim.width+1,diagram+' overflow at '+width);await page.screenshot({path:'browser-evidence/'+diagram.toLowerCase()+'-'+width+'.png',fullPage:true});}console.log(diagram+' 7 viewport widths passed');}
 await page.getByRole('button',{name:'Activity',exact:true}).click();assert.equal(await page.locator('.workspace-pane:not([hidden]) [data-activity-node="login"] rect').first().getAttribute('y'),activityAfter);
 await page.getByRole('button',{name:'State Machine',exact:true}).click();assert.equal(await page.locator('[data-node-id="entry"] circle').getAttribute('cx'),stateEntry);
 console.log('Shared workspace passed: real Activity and Sequence render, drag, save/load and tab persistence');
 assert.deepEqual(errors,[]);console.log('Browser flow passed: import, drag, collapse/expand, save/load, diagnostics, 7 viewport widths');
}finally{if(browser)await browser.close();server.kill();}
