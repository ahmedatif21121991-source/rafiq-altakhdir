// Cross-section dose consistency check: node tests/consistency.js (needs playwright)
const {chromium}=require('playwright');
const pts=[{age:45,sex:'m',ht:175,wt:70},{age:35,sex:'f',ht:160,wt:102.4},{age:82,sex:'f',ht:155,wt:55},{age:30,sex:'m',ht:180,wt:130}];
(async()=>{
 const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1100,height:900}});
 const errs=[];pg.on('pageerror',e=>errs.push(e.message));
 await pg.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());
 await pg.goto('file://'+require('path').resolve(__dirname,'../index.html'));
 let fail=0;
 for(const p of pts){
  await pg.evaluate(p=>{for(const k of ['age','ht','wt']){const e=document.getElementById(k);e.value=p[k];}document.getElementById('sex').value=p.sex;document.getElementById('wt').dispatchEvent(new Event('input'));},p);
  const r=await pg.evaluate(()=>{
   const P=window.__calc.P,txt=id=>document.getElementById(id).innerText;
   const nmb=txt('t-nmb'),cards=txt('cards'),aw=txt('aw-prep-list');
   const sel=document.getElementById('cs-sel');sel.value='cs-ga';sel.dispatchEvent(new Event('input'));const csga=txt('cs-body');
   sel.value='tbi';sel.dispatchEvent(new Event('input'));const tbi=txt('cs-body');
   return {P,nmb,cards,aw,csga,tbi,lip:txt('lipid'),smart:txt('smart')};
  });
  const P=r.P,ob=P.bmi>=30,f=x=>Math.round(x).toLocaleString('en-US');
  const roc=f(1.2*(ob?P.ibw:P.tbw)),sug=f(16*P.tbw),sux=f(1.5*P.tbw),dant=f(2.5*P.tbw);
  const checks=[['roc RSI in NMB table',r.nmb,roc],['roc in CICO card',r.cards,roc],['roc airway prep',r.aw,roc],['roc CS-GA',r.csga,roc],['roc TBI',r.tbi,roc],
   ['sugammadex 16 table',r.nmb,sug],['sugammadex airway',r.aw,sug],['sugammadex CS-GA',r.csga,sug],['sux table',r.nmb,sux],['sux CICO',r.cards,sux],['sux CS-GA',r.csga,sux],['dantrolene',r.cards,dant]];
  if(P.tbw<=70){checks.push(['lipid bolus LA',r.lip,f(1.5*P.tbw)+' mL'],['lipid bolus card',r.cards,f(1.5*P.tbw)+' mL']);}
  else{checks.push(['lipid LA 100',r.lip,'100 mL'],['lipid card 100',r.cards,'100 mL']);}
  for(const [n,hay,needle] of checks){if(!hay.includes(needle)){fail++;console.log('FAIL',JSON.stringify(p),n,'expected',needle);}}
  const mac=(1.8*Math.pow(10,-0.00269*(P.age-40))).toFixed(2);
  if(!r.smart.includes(mac)){fail++;console.log('FAIL MAC',mac);}
  console.log('patient',JSON.stringify(p),'BMI',P.bmi.toFixed(1),'roc',roc,'sug',sug,'sux',sux,'MAC sevo',mac);
 }
 // gas calc check: age 45, N2O 50%, sevo 1 MAC
 await pg.evaluate(()=>{document.getElementById('age').value=45;document.getElementById('wt').value=70;document.getElementById('wt').dispatchEvent(new Event('input'));location.hash='gas';});
 await pg.waitForTimeout(100);
 await pg.evaluate(()=>{const n=document.getElementById('gs-n2o');n.value=50;n.dispatchEvent(new Event('input',{bubbles:true}));});
 const g=await pg.evaluate(()=>({mac:document.getElementById('gs-mac').textContent,et:document.getElementById('gs-et').textContent,use:document.getElementById('gs-use').textContent}));
 const m=1.8*Math.pow(10,-0.00269*5),mn=104*Math.pow(10,-0.00269*5),et=(1-50/mn)*m;
 console.log('gas',g,'expected mac',m.toFixed(2),'et',et.toFixed(2),'use',(600*et/(1.52/200.05*24000)).toFixed(1));
 // search
 await pg.fill('#q','دانترولين');await pg.waitForTimeout(50);
 console.log('search dantrolene ->',await pg.evaluate(()=>document.getElementById('qres').innerText.slice(0,120)));
 await pg.fill('#q','rocuronium');console.log('search roc ->',await pg.evaluate(()=>document.getElementById('qres').innerText.replace(/\n/g,' | ').slice(0,200)));
 console.log('FAILS',fail,'ERRORS',errs);await b.close();
})();
