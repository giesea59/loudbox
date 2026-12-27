// m1.js : the keys and menus of the race, before (PORT=43860) and after (43850). Faults 1, 2, 3, 4, 10, 11, 12 and the call at the finish
const port=+process.env.PORT||43850,OUT=(process.env.OUT||'.');
(async()=>{const K=await require('./race-kit.js').open({port,lv:0,sky:'dry',out:OUT,W:+(process.env.WW||1280),H:+(process.env.HH||760),store:{'loudbox-race-challenge':'easy'}});const p=K.p;try{
 const raw=(type,key,code,vk,mod=0,o={})=>p.send('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:vk,modifiers:mod,...(type==='keyDown'&&key.length===1?{text:key}:{}),...o});
 const st=()=>p.js(`const S=gx.g.T.S,m=document.querySelector('.race .mn');return JSON.stringify({ph:S.phase,kind:S.kind,t:+S.t.toFixed(2),hand:S.cams.map(q=>q.c.in.hand),boost:S.cams.map(q=>q.c.in.boost),menu:!m.hidden,head:m.hidden?'':m.querySelector('h2')?.textContent,on:document.documentElement.classList.contains('gx')})`);
 const song=()=>p.js('return +act().currentTime.toFixed(2)'),rep=(k,code,vk,text)=>p.send('Input.dispatchKeyEvent',{type:text?'keyDown':'rawKeyDown',key:k,code,windowsVirtualKeyCode:vk,text,autoRepeat:true});
 const btn=()=>p.js(`return [...document.querySelectorAll('.race .mn button')].filter(b=>b.offsetWidth).map(b=>b.dataset.do+'='+b.innerText.replace(/\\n/g,' / ')).join(' | ')`);
 const part=process.argv[2]||'two';
 if(part==='two'){
 await p.click('[data-do=two]');await K.sleep(150);await K.run(.5);await K.draw(1);await K.shot('two-hint');
 console.log('10 hint:',await p.js(`const e=document.querySelector('.race .pmkeys'),r=e.getBoundingClientRect();return (e.hidden?'hidden ':'')+e.innerText.replace(/\\n/g,' ')+' '+[r.x,r.y,r.right,r.bottom].map(Math.round)`));
 await K.run(5);await raw('rawKeyDown','w','KeyW',87);await raw('rawKeyDown','ArrowUp','ArrowUp',38);await K.run(2);
 await raw('rawKeyDown','Shift','ShiftLeft',16,8);await raw('keyDown','?','Slash',191,8);await K.sleep(120);await K.run(.3);console.log('1  shift + slash   ',await st());await raw('keyUp','?','Slash',191,8);await raw('keyUp','Shift','ShiftLeft',16);if(/How to/.test(await st()))await p.key('Escape');await K.run(.3);console.log('1  all let go      ',await st());
 await raw('keyDown','/','Slash',191);await K.run(.2);await raw('rawKeyDown','Shift','ShiftLeft',16,8);await raw('keyUp','?','Slash',191,8);await raw('keyUp','Shift','ShiftLeft',16);await K.run(2);console.log('1b slash, shift, slash let go, shift let go, 2 s later',await st());await raw('keyDown','/','Slash',191);await raw('keyUp','/','Slash',191);
 await raw('keyDown','h','KeyH',72);await K.sleep(80);console.log('H',await st());await raw('keyUp','h','KeyH',72);await p.key('Escape');await K.sleep(80);
 await raw('keyUp','w','KeyW',87);await raw('keyUp','ArrowUp','ArrowUp',38);
 // the finish with a held key, two players: the ordinary menu
 for(const [k,code,vk,text] of [['Enter','Enter',13,'\r'],[' ','Space',32,' ']]){await p.down(k);await K.run(.2);await K.T(`for(const q of S.cams)q.c.far=D.L*2+20`);let s='';for(let i=0;i<45;i++){await rep(k,code,vk,text);await K.run(.1);s=await st();if(/"grid"/.test(s))break}console.log('3  held',JSON.stringify(k),s);await p.up(k);await K.sleep(150);s=await st();console.log('3  let go',s);if(/over/.test(s)){await p.key('Enter');await K.sleep(150);console.log('3  pressed anew',await st())}await K.run(6)}
 }else{
 await p.js('act().currentTime=70');console.log('11 front:',await btn());await p.click('.pmbig[data-do=go]');await K.run(8);
 // 4
 await p.click('.pa [data-do=menu]');await K.sleep(150);await p.click('[data-do=opts]');await K.sleep(150);await K.draw(1);await K.shot('opts-run');console.log('4  options:',(await btn()).split('|').slice(-3).join('|'));const a=await st(),t=await p.js(`const r=document.querySelector('.race .pmfoot .go').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]`);await p.click(t);await K.run(.1);console.log('4 ',a,'->',await st());await K.run(6);
 // 2
 await p.down('ArrowLeft');await K.run(.3);const b=await song();console.log('2  before',await st(),'song',b);await p.key('Escape');console.log('2  Escape',await st());for(let i=0;i<4;i++){await rep('ArrowLeft','ArrowLeft',37);await K.sleep(35)}console.log('2  four repeats later, song',await song());await p.key('Escape').catch(()=>{});await K.run(.2).catch(()=>{});console.log('2  Escape again',await st());
 await p.click('.pa [data-do=stop]').catch(e=>console.log(e.message));const c=await song();for(let i=0;i<4;i++){await rep('ArrowLeft','ArrowLeft',37);await K.sleep(35)}console.log('2  closed with Done, arrow still held: song',c,'->',await song());await p.up('ArrowLeft');await p.key('ArrowLeft');await K.sleep(60);console.log('2  arrow pressed anew: song',await song());await p.js('act().currentTime=70');
 await p.js(`gxOpen('race')`,true);await K.sleep(700);await p.click('.pmbig[data-do=go]');await K.run(6);
 // the call and the place
 await K.T(`c.tally.t=0;`);await p.js(`const S=gx.g.T.S,c=S.cams[0].c,h=[...document.querySelectorAll('.race .rc')][0];h.textContent='Clean corner';h.classList.add('on');c.far=gx.g.T.D.L*2+20`);await K.run(.1);console.log('call at the finish:',await p.js(`return [...document.querySelectorAll('.race .rc')].map(e=>e.className+' '+e.textContent)[0]+' | '+document.querySelector('.race .rg').textContent`));
 await K.run(.5);await p.key('Escape');await K.sleep(150);console.log('Escape after the finish',await st());
 }
 console.log(p.errors.slice(0,5),K.sec());
}catch(e){console.log('FAILED',K.sec(),e.message)}finally{await K.close();process.exit(0)}})()
