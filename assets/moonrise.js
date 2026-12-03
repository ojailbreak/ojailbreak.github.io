(() => {
'use strict';
const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d',{alpha:false});
if (!ctx) return;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const mix=(a,b,t)=>a+(b-a)*t;
function hash(x,y,seed=0){
  let n=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(seed+1,1597334677);
  n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;
}
function noise(x,y,k=0){
  const i=Math.floor(x),j=Math.floor(y);
  let u=x-i,v=y-j;u*=u*(3-2*u);v*=v*(3-2*v);
  return mix(mix(hash(i,j,k),hash(i+1,j,k),u),mix(hash(i,j+1,k),hash(i+1,j+1,k),u),v);
}
function terrainNoise(x,y,k){
  return noise(x,y,k)*.56+noise(x*2.13,y*2.13,k+1)*.27+
    noise(x*4.31,y*4.31,k+2)*.12+noise(x*9,y*9,k+3)*.05;
}
const ramps=[
  [[25,33,53],[134,134,158]],    // twilight and cloud
  [[126,76,79],[255,227,186]],  // lunar highlands
  [[62,64,88],[178,163,177]],   // distant rock
  [[51,53,76],[198,187,197]],   // alpine rock
  [[112,119,151],[254,233,223]],// snow
  [[23,39,49],[115,139,145]],   // trees
  [[30,41,60],[137,148,170]],   // lake
  [[100,74,85],[244,183,151]],  // reflected moon
  [[118,133,157],[239,231,223]] // stars
];
const chars=" .,:;i!l/\\|()1tfrxvcnuzXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$~_-=+^'";
const ci=s=>chars.indexOf(s);
const scaleChars=s=>Array.from(s,ci);
const rock=scaleChars(".,:;!/xtuvYOZm#W@");
const frost=scaleChars(":;i/txvYO0Qmw#M%@");
const lunar=scaleChars(":;!iloxuY0OQmw#&%@");
const vapor=scaleChars("  ..,::;;i!/");
const water=scaleChars("..,:'_-~=+");
const levels=24;
let grid, plate, atlas, spritesWide, sw, sh, cellWidth,cellHeight,W,H,shore,ratio,worldSpan;
let moonX,moonY,moonRadius,stars,waves;
function tile(ch,material,light){
  return (material*levels+Math.round(clamp(light)*(levels-1)))*chars.length+ch;
}
function put(x,y,g){
  if(x>=0&&x<W&&y>=0&&y<H) grid[y*W+x]=g;
}
function choose(ramp,light){
  return ramp[Math.min(ramp.length-1,Math.floor(clamp(light)*ramp.length))];
}
function makeAtlas(fontSize){
  // A glyph is rasterized once at device resolution, including on high-DPI displays.
  sw=Math.max(1,Math.round(fontSize*.59*ratio));sh=Math.max(2,Math.round(fontSize*ratio));
  spritesWide=256;
  atlas=document.createElement('canvas');atlas.width=spritesWide*sw;
  atlas.height=Math.ceil(ramps.length*levels*chars.length/spritesWide)*sh;
  const a=atlas.getContext('2d');
  a.textAlign='center';a.textBaseline='middle';
  a.font='600 '+Math.min(sh*.97,sw/.6)+'px Consolas,"Liberation Mono",Menlo,monospace';
  ramps.forEach(([low,high],m)=>{
    for(let l=0;l<levels;l++){
      a.fillStyle='rgb('+low.map((v,i)=>Math.round(mix(v,high[i],l/(levels-1)))).join(',')+')';
      for(let k=1;k<chars.length;k++){
        const t=(m*levels+l)*chars.length+k;
        a.fillText(chars[k],(t%spritesWide+.5)*sw,(Math.floor(t/spritesWide)+.51)*sh,sw);
      }
    }
  });
}
function stamp(context,t,x,y){
  if(t>0)context.drawImage(atlas,t%spritesWide*sw,Math.floor(t/spritesWide)*sh,sw,sh,x*sw,y*sh,sw,sh);
}
const basins=[
 [-.43,-.32,.34,.27],[-.06,-.47,.23,.21],[.24,-.34,.27,.24],[.46,-.13,.22,.17],
 [.04,-.09,.17,.15],[-.52,.07,.29,.32],[-.28,.25,.19,.17],[.67,-.38,.14,.12]
];
const craters=Array.from({length:64},(_,i)=>{
  const a=hash(i,4)*Math.PI*2,r=Math.sqrt(hash(i,6))*.96;
  return [r*Math.cos(a),r*Math.sin(a),.019+.097*Math.pow(hash(i,5),3)];
});
function moonlight(u,v,q){
  const z=Math.sqrt(Math.max(0,1-u*u-v*v)), latitude=Math.asin(v);
  const lon=Math.atan2(u,z), mx=lon*4,my=latitude*4;
  const texture=terrainNoise(mx*3,my*3,21);
  const warp=(noise(mx*1.9,my*1.9,52)-.5)*.14;
  let maria=0,relief=0;
  for(const [cx,cy,rx,ry] of basins){
    const d=Math.hypot((u-cx+warp)/rx,(v-cy-warp*.6)/ry);
    maria=Math.max(maria,clamp((1.18-d)*3));
  }
  for(const [cx,cy,r] of craters){
    if(Math.abs(u-cx)>r*1.5||Math.abs(v-cy)>r*1.5)continue;
    const dx=(u-cx)/r,dy=(v-cy)/r,d=Math.hypot(dx,dy);
    if(d<1.3)relief+=.23*Math.exp(-50*(d-.95)**2)-.17*clamp(1-d*d)+.17*(dx+.6*dy)*Math.exp(-9*(d-.76)**2);
  }
  const dx=u+.16,dy=v-.51;
  const ejecta=.09*Math.pow(.5+.5*Math.cos(23*Math.atan2(dy,dx)),14)*Math.exp(-2.7*Math.hypot(dx,dy));
  const sun=clamp(-.39*u-.34*v+.84*z);
  const light=clamp(.25+.65*Math.pow(sun,.62)-.31*maria+.63*(texture-.48)+relief+ejecta+.045*q);
  return tile(choose(lunar,light),1,light);
}
function sky(){
  stars=[];
  for(let y=0;y<=shore;y++){
    const v=y/H;
    for(let x=0;x<W;x++){
      const u=x/W,grain=hash(x,y,10);
      const mx=(x-moonX)*cellWidth/moonRadius,my=(y-moonY)*cellHeight/moonRadius;
      const r2=mx*mx+my*my;
      if(r2<1){put(x,y,moonlight(mx,my,grain));continue;}
      const n=terrainNoise(u*worldSpan*5,v*24,14);
      const cloud=clamp((n-.48)*2.3)*(.18+.62*Math.exp(-13*(v-.39)**2));
      const glow=.09*Math.exp(-1.4*Math.abs(Math.sqrt(r2)-1));
      const intensity=clamp((cloud+glow)*.76+grain*.07);
      if(intensity>.17)put(x,y,tile(choose(vapor,intensity),0,intensity*.77));
      if(grain>.989+cloud*.012 && v<.6){
        const bright=hash(x,y,65);
        stars.push({x,y,ch:ci(bright>.94?'+':bright>.72?'*':'.'),p:bright*10});
      }
    }
  }
}
// Mountains are height fields projected from the far side toward the lakeshore.
// Sampling neighboring heights supplies the local surface normal used for snow and light.
const summits=[
 [-.2,.45,.36,1.12],[.03,.31,.34,1.34],[.21,.44,.28,1.4],[.34,.38,.38,1.45],
 [.435,.48,.49,1.67],[.51,.52,.39,1.58],[.615,.38,.31,1.52],[.76,.48,.36,1.62],
 [.88,.39,.28,1.35],[1.08,.48,.395,1.42],[1.33,.43,.32,1.2]
];
function elevation(x,z){
  const warp=noise(x*7,z*5,38)-.5;
  const px=x+.041*warp,pz=z+.054*(noise(x*5,z*7,17)-.5);
  let base=0;
  for(const [cx,cz,h,slope] of summits){
    const dx=px-cx,dz=(pz-cz)*.63;
    let distance=Math.hypot(dx,dz);
    if(distance>.52)continue;
    const angle=Math.atan2(dz,dx);
    distance*=1+.13*Math.sin(angle*5+cx*25)+.075*Math.sin(angle*9+cz*40);
    base=Math.max(base,h-slope*distance);
  }
  const ridge=1-Math.abs(terrainNoise(x*24,z*18,23)*2-1);
  return base+.063*(ridge-.6)+.028*(noise(x*97,z*76,95)-.5)+.032*warp;
}
function ranges(){
  for(let x=0;x<W;x++){
    const wx=.5+(x/W-.5)*worldSpan;
    const profile=terrainNoise(wx*6,.76,69)*.17+Math.abs(Math.sin(wx*14))*.043;
    let top=Math.floor(H*(.45-profile));
    for(let y=top;y<=shore;y++){
      const light=clamp(.27+.25*noise(wx*68,y/H*45,5)+.21*(1-(y-top)/(shore-top)));
      put(x,y,tile(choose(rock,light*.68),2,light*.7));
    }
  }
  const slices=190,heights=new Float32Array((W+2)*(slices+1));
  for(let j=0;j<=slices;j++)for(let x=0;x<W+2;x++)
    heights[j*(W+2)+x]=elevation(.5+((x-1)/W-.5)*worldSpan,j/slices);
  for(let x=0;x<W;x++){
    // From near to far, draw only newly exposed strips above the previous ridge.
    let ceiling=shore+1;
    for(let j=slices-1;j>=1;j--){
      const index=j*(W+2)+x+1,h=heights[index], z=j/slices;
      const yTop=Math.max(0,Math.round(H*(.603+z*.119-h*.91)));
      if(yTop>=ceiling)continue;
      const nx=-(heights[index+1]-heights[index-1])*W/(2*worldSpan);
      const nz=-(heights[index+W+2]-heights[index-W-2])*slices*.5;
      const normal=Math.hypot(nx,1,nz);
      const dot=(.64*nx+.55-.53*nz)/normal;
      for(let y=yTop;y<ceiling;y++){
        const grit=hash(x,y,71)-.5;
        const snow=h>.205+.063*noise(x*.043,j*.048,20)+.061*Math.max(0,normal-1.8)-.032*dot;
        const light=clamp(.28+.63*dot+.17*grit+.1*(1-z),.045,1);
        const ch=choose(snow?frost:rock,light+.12*grit);
        put(x,y,tile(ch,snow?4:3,snow?.23+.77*light:light*.88));
      }
      ceiling=yTop;
    }
  }
}
function evergreen(cx,base,h,seed,near){
  const radius=h*.39*cellHeight/cellWidth;
  for(let row=0;row<h;row++){
    const u=(row+.6)/h;
    const tier=(u*7.6+hash(seed,7)*.5)%1;
    const width=Math.max(.3,radius*Math.pow(u,1.13)*(.44+.56*tier));
    for(let d=-Math.ceil(width);d<=width;d++){
      const branch=hash(d,row,seed);
      if(Math.abs(d)>width || (Math.abs(d)>width*.55 && branch<.23))continue;
      const light=clamp((near?.11:.31)+.28*(d/width+.7)+.29*branch);
      const ch=ci(d===0?'|':branch>.69?'i':d>0?'\\':'/');
      put(cx+d,base-h+row,tile(ch,5,light));
    }
  }
  put(cx,base-1,tile(ci('|'),5,.36));
}
function forest(){
  for(let layer=0;layer<2;layer++){
    for(let x=0;x<W;x++){
      const u=x/W, side=Math.pow(Math.abs(2*u-1),1.5);
      const bank=side*.85+.26*noise(u*13,8,49);
      const h=(.011+bank*(layer?.19:.105))*H*(.5+.75*hash(x,layer,98));
      const base=shore-Math.round((1-layer)*H*.042+2*noise(u*18,2));
      if(hash(x,layer,29)<(layer?.21:.49)*(.42+side))evergreen(x,base,Math.max(2,Math.round(h)),x+layer*W,!!layer);
      if(layer===1)for(let y=base;y<=shore;y++)
        put(x,y,tile(choose(rock,.3+.2*hash(x,y)),5,.24+.32*hash(x,y)));
    }
  }
}
function build(){
  ratio=Math.min(devicePixelRatio||1,2);
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(!width||!height)return;
  const px=Math.max(5.6,Math.min(13,Math.max(9,width/245),height/75));
  makeAtlas(px);
  canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
  W=Math.ceil(canvas.width/sw);H=Math.ceil(canvas.height/sh);
  cellWidth=sw/ratio;cellHeight=sh/ratio;
  shore=Math.floor(H*.684);worldSpan=clamp(width/height/1.65,.58,1.55);
  moonX=W*.61;moonY=H*.244;moonRadius=Math.min(height*.171,width*.254);
  grid=new Uint16Array(W*H);
  sky();ranges();forest();
  plate=document.createElement('canvas');plate.width=canvas.width;plate.height=(shore+1)*sh;
  const p=plate.getContext('2d',{alpha:false});
  const bg=p.createLinearGradient(0,0,0,plate.height);
  bg.addColorStop(0,'#080c17');bg.addColorStop(.75,'#1c1c2d');bg.addColorStop(1,'#131725');
  p.fillStyle=bg;p.fillRect(0,0,plate.width,plate.height);
  for(let y=0;y<=shore;y++)for(let x=0;x<W;x++)stamp(p,grid[y*W+x],x,y);
  stars=stars.filter(s=>!grid[s.y*W+s.x]);
  waves=[];
  for(let y=shore+1;y<H;y++){
    const d=(y-shore)/(H-shore),mirrorY=Math.max(0,Math.round(shore-(y-shore)*1.37));
    for(let x=0;x<W;x++) waves.push({x,y,d,mirrorY,grain:hash(x,y,31),phase:hash(0,y,12)*6.28});
  }
  draw(0);
}
function draw(t){
  if(!plate)return;
  ctx.drawImage(plate,0,0);
  ctx.fillStyle='#0c111e';ctx.fillRect(0,plate.height,canvas.width,canvas.height-plate.height);
  for(const s of stars)stamp(ctx,tile(s.ch,8,.49+.31*Math.sin(t*.59+s.p)),s.x,s.y);
  for(const {x,y,d,mirrorY,grain,phase} of waves){
    const a=Math.sin(x*.21/(.65+d)+t*.95+phase);
    const b=Math.sin(x*.076-y*.61-t*.71);
    const curl=.61*a+.39*b, displacement=Math.round((a+1.7*b)*(1+d*2.2));
    const rx=clamp(x+displacement,0,W-1);
    const reflected=grid[mirrorY*W+rx],band=Math.floor(reflected/chars.length);
    const material=Math.floor(band/levels),brightness=(band%levels)/(levels-1);
    const path=(x-moonX+displacement)/(W*(.016+d*.067));
    const gleam=Math.exp(-path*path)*(.65+.35*grain);
    const moon=material===1?.75:0;
    const glint=clamp((curl+.12)*1.45)*(gleam+moon);
    const light=clamp(.10+.20*grain+.29*curl+.21*brightness+glint*.51);
    if(light<.19)continue;
    const warm=glint>.28;
    stamp(ctx,tile(choose(water,light),warm?7:6,warm?Math.max(light,glint*.8):light*.85),x,y);
  }
}
let raf=0,last=0,elapsed=0;
function frame(t){
  if(!last || t-last>=65){
    if(last)elapsed+=Math.min(.15,(t-last)/1000);
    last=t;draw(elapsed);
  }
  raf=requestAnimationFrame(frame);
}
function schedule(){
  cancelAnimationFrame(raf);last=0;
  if(!document.hidden && !reduced.matches)raf=requestAnimationFrame(frame);
}
async function fullscreen(){
  try {
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen?.();
  } catch { /* Embedded viewers may reserve fullscreen for the browser. */ }
}
canvas.addEventListener('dblclick',fullscreen);
addEventListener('keydown',e=>{
  if(e.target instanceof HTMLElement && (e.target.matches('input, textarea, button, select') || e.target.isContentEditable))return;
  if(e.key.toLowerCase()==='f'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.repeat){e.preventDefault();fullscreen();}
});
let resizing=0;
addEventListener('resize',()=>{cancelAnimationFrame(resizing);resizing=requestAnimationFrame(build);});
document.addEventListener('visibilitychange',schedule);reduced.addEventListener('change',schedule);
const start = () => {
  build();
  schedule();
};
if ('requestIdleCallback' in window) {
  requestIdleCallback(start, { timeout: 1000 });
} else {
  requestAnimationFrame(() => setTimeout(start, 0));
}
})();
