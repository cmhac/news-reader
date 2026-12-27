const { chromium } = require('playwright');
const BASE='http://localhost:5173';
const NL=[['Money Stuff',2],['Platformer',1],['Today in Tabs',0],['The Upshot',0],['Stratechery',3],['Garbage Day',0],['Chartr',5],['Morning Brew',1],['Slow Boring',0],['The Marginalian',0],['Read Max',0],['Big Technology',2],['Volts',0],['Popular Information',1],['Hearing Things',0],['Vittles',0]];
const OUT=['Baltimore Banner','Boston Globe','CalMatters','Chicago Sun-Times','Chicago Tribune','Dallas Morning News','Houston Chronicle','Los Angeles Times','Miami Herald','Minnesota Star Tribune','NPR','Philadelphia Inquirer','ProPublica','Seattle Times','Tampa Bay Times','Texas Tribune','The City','The Markup','The Washington Post','WAMU'];
const CSS=`
.mk-review{display:flex;align-items:center;gap:var(--nr-space-3);width:100%;margin:var(--nr-space-3) 0 0;padding:var(--nr-space-3);border:0;background:var(--nr-color-ink);color:var(--nr-color-ground);text-align:start}
.mk-review i{display:flex;flex:none;align-items:center;justify-content:center;width:40px;height:40px;border:2px solid var(--nr-color-ground)}
.mk-review svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2}
.mk-review b{flex:1;font:700 var(--nr-text-body)/1.3 var(--nr-font-sans)}
.mk-review em{flex:none;padding:8px 12px;background:var(--nr-color-ground);color:var(--nr-color-ink);font:600 var(--nr-text-small)/1 var(--nr-font-sans);font-style:normal}

.mk-search{display:flex;gap:var(--nr-space-2);align-items:center;margin:var(--nr-space-3) 0}
.mk-search .nr-senders__search{flex:1;margin:0;min-width:0}
.mk-btn{flex:none;min-height:var(--nr-target);padding:0 var(--nr-space-3);border:var(--nr-border-width) solid var(--nr-color-ink);background:none;color:var(--nr-color-ink);font:600 var(--nr-text-small)/1 var(--nr-font-sans)}
.mk-tabs{display:flex;border-bottom:var(--nr-border-width) solid var(--nr-color-line)}
.mk-tab{flex:1;min-height:var(--nr-target);border:0;border-bottom:3px solid transparent;background:none;color:var(--nr-color-meta);font:600 var(--nr-text-small)/1 var(--nr-font-sans)}
.mk-tab[data-on]{color:var(--nr-color-ink);border-bottom-color:var(--nr-color-ink)}
.mk-fold{display:flex;align-items:center;gap:var(--nr-space-2);min-height:var(--nr-target);border-bottom:var(--nr-border-width) solid var(--nr-color-ink)}
.mk-fold h2{margin:0;flex:1}.mk-fold span{color:var(--nr-color-meta);font:400 var(--nr-text-label)/1 var(--nr-font-sans)}
.mk-chips{display:flex;gap:var(--nr-space-2);margin-bottom:var(--nr-space-2);overflow:auto}
.mk-chips .mk-btn{flex:1 0 auto;padding:0 8px;min-height:36px;border-color:var(--nr-color-line);white-space:nowrap}.mk-chips .mk-btn[data-on]{background:var(--nr-color-ink);border-color:var(--nr-color-ink);color:var(--nr-color-ground)}
.mk-letter{margin:var(--nr-space-3) 0 0;padding-bottom:2px;border-bottom:var(--nr-border-width) solid var(--nr-color-ink);color:var(--nr-color-meta);font:600 var(--nr-text-label)/1.3 var(--nr-font-sans)}
.mk-dense .nr-outlet__open{min-height:var(--nr-target);padding:4px 0}.mk-dense .nr-outlet__meta{display:none}
.mk-dense .mk-n{margin-inline-start:auto;font:600 var(--nr-text-label)/1 var(--nr-font-sans);white-space:nowrap}
.mk-h{margin:var(--nr-space-4) 0 0}
/* follow */
.mk-hit{flex:none;display:flex;align-items:center;min-height:var(--nr-target);min-width:var(--nr-target);justify-content:flex-end;border:0;padding:0;background:none;color:var(--nr-color-ink)}
.mk-f{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:30px;padding:0 10px;border:var(--nr-border-width) solid var(--nr-color-ink);font:600 var(--nr-text-label)/1 var(--nr-font-sans)}
.mk-f[data-on]{background:var(--nr-color-ink);color:var(--nr-color-ground)}
.mk-f2{border-radius:999px;border-color:var(--nr-color-line);padding:0 12px 0 10px}.mk-f2[data-on]{background:none;color:var(--nr-color-meta)}
.mk-f3{width:34px;height:34px;padding:0;font-size:18px}
.nr-outlet-preview__top{display:flex!important;justify-content:space-between;align-items:center}
.mk-fill{display:none!important}
`;
const HIDE=()=>{for(const t of ['newsletters to review','Keep Gmail in sync']){const e=[...document.querySelectorAll('.nr-feed__scroll *')].filter(x=>x.textContent.includes(t)&&x.querySelector('button')).pop();if(e)(e.closest('aside,section,[role=status],[role=region]')||e).classList.add('mk-fill')}document.querySelectorAll('.nr-feed__scroll img, .nr-feed-item__image').forEach(()=>{})};
function sources({kind,NL,OUT}){
 const page=document.querySelector('.nr-sources .nr-page');
 const wait=page.querySelector('#review');
 const rows=[...page.querySelectorAll('.nr-outlet')];
 const tplN=rows.find(r=>r.textContent.includes('Money')), tplO=rows.find(r=>r.textContent.includes('Tribune'));
 const row=(tpl,name,meta,unread,dense)=>{const r=tpl.cloneNode(true);r.querySelector('.nr-outlet__stop')?.remove();const n=r.querySelector('.nr-outlet__name');n.textContent=name;
  r.querySelector('.nr-outlet__meta')?.remove();const logo=r.querySelector('.nr-outlet__open').firstElementChild;const ini=name.replace(/^The /,'').split(/[ -]/).map(w=>w[0]).slice(0,2).join('').toUpperCase();
  const img=logo.tagName==='IMG'?logo:logo.querySelector('img');if(img||!logo.textContent.trim()){const t=tplN.querySelector('.nr-outlet__open').firstElementChild.cloneNode(true);t.textContent=ini;t.style.cssText+=';background:transparent;border:1px solid var(--nr-color-ink2);color:var(--nr-color-ink)';logo.replaceWith(t)}else logo.textContent=ini;
  if(meta){const m=document.createElement('span');m.className='nr-outlet__meta';m.textContent=meta;n.parentElement.appendChild(m);if(unread)m.style.color='var(--nr-color-newsletter, #b4432b)'}
  if(dense&&unread){const c=document.createElement('span');c.className='mk-n';c.textContent=unread+' unread';c.style.color='var(--nr-color-newsletter, #b4432b)';r.querySelector('.nr-outlet__text').after(c)}
  return r.outerHTML};
 const nl=(d)=>NL.map(([n,u])=>row(tplN,n,d?null:(u?u+' unread':'No unread'),u,d));
 const out=()=>OUT.map(n=>row(tplO,n,null,0));
 const icon='<svg aria-hidden="true" class="nr-senders__search-icon" viewBox="0 0 24 24" width="18" height="18"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg>';
 const search=(btn,v)=>'<div class="mk-search"><div class="nr-senders__search">'+icon+'<input class="nr-senders__search-input" type="search" placeholder="Search sources" value="'+(v||'')+'"></div>'+(btn?'<button class="mk-btn">+ Add</button>':'')+'</div>';
 const review='<button type="button" class="nr-row nr-linkrow" style="width:100%"><span class="nr-row__name">12 newsletters to review</span><span>›</span></button>';
 const head=(c,t,n)=>'<div class="nr-outlets-head mk-h"><h2 class="nr-label nr-label--'+c+'">'+t+'</h2>'+(n?'<span class="nr-outlets-count">'+n+'</span>':'')+'</div>';
 const fold=(c,t,n,open)=>'<div class="mk-fold mk-h"><h2 class="nr-label nr-label--'+c+'">'+t+'</h2><span>'+n+'</span><b aria-hidden="true">'+(open?'▾':'▸')+'</b></div>';
 const link=t=>'<button type="button" class="nr-row nr-linkrow" style="width:100%"><span class="nr-row__name">'+t+'</span><span>›</span></button>';
 const title='<h1 class="nr-page__title">Sources</h1>';
 let h='';
 if(kind==='now') h=title+(wait?wait.outerHTML:'')+head('newsletter','Your newsletters')+nl().join('')+head('news','News outlets',OUT.length+' outlets')+out().join('')+'<button class="nr-add-sources">+ Add new sources</button>';
 const tabs=i=>'<div class="mk-tabs"><button class="mk-tab"'+(i===0?' data-on':'')+'>Newsletters · '+NL.length+'</button><button class="mk-tab"'+(i===1?' data-on':'')+'>Outlets · '+OUT.length+'</button></div>';
 if(kind==='a') h=title+search(true)+review+tabs(0)+nl().join('')+link('Rejected senders · 1');
 if(kind==='a2') h=title+search(true)+review+tabs(1)+out().join('');
 if(kind==='b') h=title+search(true)+review+fold('newsletter','Your newsletters',NL.length,true)+nl().slice(0,4).join('')+link('Show all '+NL.length)+fold('news','News outlets',OUT.length,true)+out().slice(0,4).join('')+link('Show all '+OUT.length);
 if(kind==='b2') h=title+search(true)+review+fold('newsletter','Your newsletters',NL.length,false)+fold('news','News outlets',OUT.length,true)+out().join('');
 if(kind==='c'){const all=[...NL.map(([n,u])=>[n,row(tplN,n,null,u,true)]),...OUT.map(n=>[n,row(tplO,n,null,0)])].sort((a,b)=>a[0].replace(/^The /,'').localeCompare(b[0].replace(/^The /,'')));let L='',s='';for(const [n,r] of all){const l=n.replace(/^The /,'')[0];if(l!==L){L=l;s+='<p class="mk-letter">'+l+'</p>'}s+=r}
  h=title+'<button class="mk-review"><i><svg viewBox="0 0 24 24"><path d="M3 6h18v12H3z"/><path d="M3 7l9 7 9-7"/></svg></i><b>12 newsletters to review</b><em>Review</em></button>'+search(true)+'<div class="mk-chips"><button class="mk-btn" data-on>All · '+all.length+'</button><button class="mk-btn">Newsletters</button><button class="mk-btn">Outlets</button><button class="mk-btn">Unread</button></div>'+'<div class="mk-dense">'+s+'</div>'}
 if(kind==='find') {const q=[...NL.filter(x=>/the/i.test(x[0])).map(([n,u])=>row(tplN,n,u?u+' unread':'No unread',u))];
  h=title+search(true,'the')+head('newsletter','Your newsletters',q.length)+q.join('')+head('news','News outlets','2')+row(tplO,'The City')+row(tplO,'The Markup')+row(tplO,'The Washington Post')}
 if(kind==='find') h=h.replace('<span class="nr-outlets-count">2</span>','<span class="nr-outlets-count">3</span>');
 page.innerHTML=h;
}
function follow({v,on}){
 const ARROW='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 5l-7 7 7 7"/></svg>';
 const mk=()=>{const b=document.createElement('button');b.className='mk-hit';const s=document.createElement('span');s.className='mk-f mk-f'+v;if(on)s.dataset.on='';s.textContent=v===1?(on?'✓ Following':'+ Follow'):v===2?(on?'✓ Following':'+ Follow'):(on?'✓':'+');b.appendChild(s);return b};
 const row=document.querySelector('.nr-feed__header .nr-feed__row');
 if(row){row.querySelector('[data-nr-filter-toggle]')?.remove();row.querySelector('.nr-followtopic')?.remove();row.style.cssText='display:flex;justify-content:space-between;align-items:flex-start';const g=row.firstElementChild;g.style.cssText='display:flex;flex-wrap:nowrap;align-items:flex-start;gap:var(--nr-space-2);min-width:0;flex:1';if(!g.querySelector('.nr-feed__back')){const bb=document.createElement('button');bb.className='nr-feed__back';bb.innerHTML=ARROW;g.prepend(bb)}if(v)row.appendChild(mk())}
 const top=document.querySelector('.nr-outlet-preview__top');
 if(top&&v){document.querySelector('.nr-outlet-preview__bar')?.remove();top.appendChild(mk())}
}
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
const ph={viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true},dk={viewport:{width:1280,height:800},deviceScaleFactor:2};
const go=async(name,url,ctx,fn,arg,after)=>{const p=await b.newPage(ctx);await p.goto(BASE+url);await p.waitForTimeout(2200);await p.addStyleTag({content:CSS});await p.evaluate(HIDE);if(fn)await p.evaluate(fn,arg);if(after)await p.evaluate(after);await p.waitForTimeout(300);await p.screenshot({path:'/home/user/mock/v2/'+name+'.png'});await p.close()};
const pages={topic:'/feed?demo=1&topic=local-government',outlet:'/sources/discover/demo-outlet-1?demo=discover'};
const settings=()=>{const s=[...document.querySelectorAll('.nr-page h2')][0];const d=document.createElement('section');d.innerHTML='<h2 class="nr-label">Feed</h2><div class="nr-filter__hidden"><span class="nr-filter__hidden-text"><span class="nr-filter__hidden-name">Show hidden items</span><span class="nr-option__kind">Turns off when you reopen News reader</span></span><span aria-hidden="true" style="width:40px;height:22px;border:2px solid var(--nr-color-ink2);border-radius:999px;display:flex;align-items:center;padding:0 2px"><i style="width:14px;height:14px;border-radius:999px;background:var(--nr-color-ink2)"></i></span></div>';(s.closest('section')||s).before(d)};
for(const m of ['light','dark','eink']){const q=u=>u+'&mode='+m;
 await go(m+'-src',q('/sources?demo=reader'),ph,sources,{kind:'c',NL,OUT});
 const back=()=>{const svg='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 5l-7 7 7 7"/></svg>';document.querySelector('a.nr-back')?.remove();const p=document.querySelector('.nr-app__body .nr-page');const d=document.createElement('div');d.innerHTML='<button class="nr-feed__back">'+svg+'</button>';p.prepend(d)};
 await go(m+'-request',q('/sources/request?demo=reader'),ph,back);
 await go(m+'-review',q('/sources/senders?demo=reader'),ph,back);
 await go(m+'-find',q('/sources?demo=reader'),ph,sources,{kind:'find',NL,OUT});
 await go(m+'-topic',q(pages.topic),ph,follow,{v:1,on:false});
 await go(m+'-topicon',q(pages.topic),ph,follow,{v:1,on:true});
 await go(m+'-outlet',q(pages.outlet),ph,follow,{v:1,on:false});
 await go(m+'-settings',q('/settings?demo=reader'),ph,settings);
 await go(m+'-desksrc',q('/sources?demo=reader'),dk,sources,{kind:'c',NL,OUT});
 await go(m+'-desktopic',q(pages.topic),dk,follow,{v:1,on:false});}
await b.close()})();
