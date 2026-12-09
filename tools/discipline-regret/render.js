// node render.js <outdir> [t1,t2,... stills only]
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
(async()=>{
  const out=process.argv[2]||'/tmp/dr/frames';fs.mkdirSync(out,{recursive:true});
  const stills=process.argv[3]?process.argv[3].split(',').map(Number):null;
  const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
  p.on('console',m=>console.log('page:',m.text()));p.on('pageerror',e=>console.log('ERR',e.message));
  await p.goto('file://'+path.join(__dirname,process.env.SCENE||'scene.html'));await p.waitForFunction('window.ready');
  console.log(JSON.stringify(await p.evaluate('window.info')));
  const ts=stills||Array.from({length:+(process.env.NF||302)},(_,i)=>i/30);
  for(let i=0;i<ts.length;i++){await p.evaluate(t=>window.draw(t),ts[i]);
    const buf=await p.screenshot({type:stills?'jpeg':'png',quality:stills?85:undefined});
    fs.writeFileSync(path.join(out,stills?`s_${ts[i].toFixed(2)}.jpg`:`f_${String(i).padStart(4,'0')}.png`),buf)}
  await b.close()})();
