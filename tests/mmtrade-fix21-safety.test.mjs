import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const blocks=file('public/miniapp/blocks.js');
const start=blocks.indexOf('function block(b,pr){');
const end=blocks.indexOf('function post(p,x){',start);
assert.ok(start>=0 && end>start,'Public block renderer must exist');
const el=(tag,className,text)=>({tag,className,text,children:[],append(...items){this.children.push(...items)}});
const compile=(win)=>new Function('window','el','link',blocks.slice(start,end)+'\nreturn block;')(win,el,a=>a);

test('HTML block only renders via the existing safe HTML sanitizer',()=>{
 const seen=[];
 const render=compile({TenxSafeHtml:{append(target,html){seen.push({target,html})}}});
 const item=render({type:'html',html:'<b>hello</b>'},{});
 assert.equal(item.tag,'section');
 assert.equal(item.className,'tenx-custom-html');
 assert.deepEqual(seen.map(x=>x.html),['<b>hello</b>']);
 assert.equal(seen[0].target,item);
});
test('HTML block fails closed when sanitizer is absent',()=>{
 const render=compile({});
 assert.equal(render({type:'html',html:'<script>alert(1)</script>'},{}),null);
});
test('Stage 1 HTML exposes all IDs consumed by the original stage1.js',()=>{
 const html=file('public/miniapp/p74/learning/stage1.html');
 const js=file('public/miniapp/p74/learning/stage1.js');
 const ids=[...js.matchAll(/\$\('([A-Za-z][A-Za-z0-9]*)'\)/g)].map(m=>m[1]);
 for(const id of new Set(ids))assert.match(html,new RegExp(`id="${id}"`),`Missing stage1 element: ${id}`);
 assert.match(html,/src="\.\/stage1\.js"/);
 assert.match(html,/telegram-web-app\.js/);
});
