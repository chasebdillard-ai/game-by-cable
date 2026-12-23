import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, prune, getBounds, weld } from '@gltf-transform/functions';
import sharp from 'sharp';
import fs from 'fs';
const SRC='/workspace/work/so-dl/cars', OUT='/workspace/work/silent-oath/games/silent-oath/public/cars';
fs.mkdirSync(OUT,{recursive:true});
const LIST=process.argv.slice(2);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const meta={};
for (const src of LIST) {
  const doc=await io.read(`${SRC}/${src}.glb`);
  const root=doc.getRoot();
  await doc.transform(dedup(), weld());
  const body=root.listMaterials().find(m=>/body_pbr/.test(m.getName()));
  const base=body.getBaseColorTexture();
  const img=sharp(Buffer.from(base.getImage()));
  const {data,info}=await img.clone().resize(512,512,{fit:'fill'}).removeAlpha().raw().toBuffer({resolveWithObject:true});
  // histogram of quantised colours
  const H=new Map();
  for(let i=0;i<data.length;i+=3){const k=((data[i]>>4)<<8)|((data[i+1]>>4)<<4)|(data[i+2]>>4); H.set(k,(H.get(k)||0)+1);}
  const cols=[...H.entries()].sort((a,b)=>b[1]-a[1]).map(([k,n])=>({r:Math.min(255,((k>>8)&15)*16+8),g:Math.min(255,((k>>4)&15)*16+8),b:Math.min(255,(k&15)*16+8),n}));
  if (process.env.DBG) console.log(src, cols.slice(0,10).map(c=>`${c.r},${c.g},${c.b}:${c.n}`).join('  '));
  const sat=c=>{const mx=Math.max(c.r,c.g,c.b),mn=Math.min(c.r,c.g,c.b);return mx?(mx-mn)/mx:0}, lum=c=>(0.3*c.r+0.59*c.g+0.11*c.b);
  const prim=(process.env['P_'+src.replace(/-/g,'_')]? (()=>{const a=process.env['P_'+src.replace(/-/g,'_')].split(',').map(Number);return {r:a[0],g:a[1],b:a[2]}})() : cols.find(c=>sat(c)>0.2 && lum(c)>105));
  const sec=cols.find(c=>c!==prim && c.r>=c.b+12 && lum(c)>185 && sat(c)>0.06 && sat(c)<0.3 && Math.abs(c.r-prim.r)+Math.abs(c.g-prim.g)+Math.abs(c.b-prim.b)>80);
  // full-res mask (1024)
  const S=1024;
  const full=await img.clone().resize(S,S,{fit:'fill'}).removeAlpha().raw().toBuffer();
  const mask=Buffer.alloc(S*S*3);
  const d=(i,c)=>Math.hypot(full[i]-c.r,full[i+1]-c.g,full[i+2]-c.b);
  // primary hue match: allow shading variation by comparing chroma direction
  const pl=lum(prim);
  for(let p=0,i=0;p<S*S;p++,i+=3){
    const px={r:full[i],g:full[i+1],b:full[i+2]}; const l=lum(px)||1;
    const k=pl/l; const dn=Math.hypot(px.r*k-prim.r,px.g*k-prim.g,px.b*k-prim.b);
    if (dn<34 && l>pl*0.35) mask[i]=255;
    if (sec && d(i,sec)<30) mask[i+1]=255;
  }
  const maskPng=await sharp(mask,{raw:{width:S,height:S,channels:3}}).resize(512,512).webp({lossless:true}).toBuffer();
  fs.writeFileSync(`${OUT}/${src}_mask.webp`,maskPng);
  // textures: base 1024 webp, MR 512, drop flat normal maps
  for (const t of root.listTextures()) {
    const name=t.getName()||''; const buf=Buffer.from(t.getImage());
    const sz=t.getSize()||[0,0];
    const target=/normal/.test(name)?512:/metal|rough/.test(name)?512:1024;
    const w=Math.min(sz[0],target);
    const out=await sharp(buf).resize(w,w,{fit:'fill'}).webp({quality:/normal/.test(name)?90:86}).toBuffer();
    t.setImage(new Uint8Array(out)).setMimeType('image/webp');
  }
  for (const m of root.listMaterials()) if (/body_pbr/.test(m.getName())) m.setNormalTexture(null);
  doc.createExtension(EXTTextureWebP).setRequired(true);
  await doc.transform(prune());
  const wheels={};
  for (const n of root.listNodes()) { const nm=n.getName(); const w=nm.match(/wheel_(fl|fr|rl|rr)$/); if (w) { const b=getBounds(n); wheels[w[1]]={pos:n.getTranslation(),r:+((b.max[1]-b.min[1])/2).toFixed(3),w:+(b.max[0]-b.min[0]).toFixed(3)}; } }
  const b=getBounds(root.listScenes()[0]);
  meta[src]={bounds:[b.min,b.max].map(v=>v.map(x=>+x.toFixed(3))),wheels,prim:[prim.r,prim.g,prim.b],sec:sec?[sec.r,sec.g,sec.b]:null};
  await io.write(`${OUT}/${src}.glb`,doc);
  console.log(src, fs.statSync(`${OUT}/${src}.glb`).size, 'prim',prim,'sec',sec&&[sec.r,sec.g,sec.b]);
}
const mf=`${OUT}/meta.json`; const old=fs.existsSync(mf)?JSON.parse(fs.readFileSync(mf)):{};
fs.writeFileSync(mf,JSON.stringify({...old,...meta},null,1));
