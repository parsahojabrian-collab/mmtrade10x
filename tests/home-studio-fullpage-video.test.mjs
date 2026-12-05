import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../'+p,import.meta.url),'utf8');
const admin=read('apps/api/public/admin.html');
const studio=read('public/miniapp/p74/studio/studio.js');
const home=read('public/miniapp/p74/home.js');

test('Object Studio bookmarks open the unified Visual Studio, not an obsolete modal',()=>{
 assert.match(admin,/if\(id==='objectStudio'\)\{selectedStudioPage='index';return show\('visualStudio',true\);\}/);
 assert.match(admin,/async visualStudio\(\)/);
 assert.match(admin,/src:'\/miniapp\/p74\/studio\/index\.html\?embedded=1/);
});
test('unified editor retains workspace guards against leaving with unsaved changes',()=>{
 assert.match(admin,/MMAdminWorkspace\?\.register\('visualStudio'/);
 assert.match(admin,/MMVSWorkspace\?\.isDirty\(\)/);
 assert.match(admin,/MMVSWorkspace\?\.isBusy\(\)/);
 assert.match(studio,/window\.addEventListener\('beforeunload'/);
});
test('home media upload is optimized before sending bytes to the authenticated API',()=>{
 const begin=studio.indexOf('const optimized=await window.MMTradeImageOptimizer.optimize(');
 const upload=studio.indexOf("const initial=await api('/home-studio/media/begin'");
 assert.ok(begin>=0 && upload>begin);
 assert.match(studio,/authorization:'Bearer '\+token/);
 assert.match(studio,/upload:\(file,role,progress\)=>uploadImage\(file,progress,role\)/);
});
test('video poster and percentage geometry are retained by the public renderer',()=>{
 for(const key of ['videoPoster','videoFrameWidth','videoFrameHeight','videoFrameTop'])assert.match(home,new RegExp(key));
 assert.match(home,/window\.MMTradeObjectModel\.assetUrl\(raw\.videoPoster\)/);
 assert.match(home,/\['videoFrameWidth',60,100\]/);
 assert.match(home,/\['videoFrameHeight',8,32\]/);
 assert.match(home,/\['videoFrameTop',4,42\]/);
});
test('video poster is local and never replaces the playback URL',()=>{
 assert.match(home,/video\.poster=window\.MMTradeObjectModel\.assetUrl\(posterUrl\)/);
 assert.match(home,/video\.src=url/);
 assert.match(home,/showModal\(cfg\.videoUrl,cfg\.videoPoster\)/);
 assert.match(home,/hero\.style\.backgroundImage/);
});
test('Home config saves through the shared content draft, revision and publish workflow',()=>{
 assert.match(studio,/const marker='#p74-home-config'/);
 assert.match(studio,/window\.MMVSHomeUnified\?\.connect\(/);
 assert.match(studio,/expectedRevision:editor\.revision/);
 assert.match(studio,/spatialExpectedRevision:expectedSpatial/);
 assert.match(home,/P77_PAGE_ELEMENT_EDITOR_R1/);
});
