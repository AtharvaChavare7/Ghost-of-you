// The city at golden hour: sky, haze, sea, glass towers with rooms behind the windows, traffic, rooftops, rope.
import * as T from '../vendor/three/three.bundle.min.js';
import { LEN } from './rules.js';
export const SUN = new T.Vector3(-.27, .165, 1).normalize(), GROUND = -150;
const v3 = (x, y, z) => new T.Vector3(x, y, z), rnd = (s => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296))(77);
const NOISE = `float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`;
const SKYFN = `vec3 skyCol(vec3 d){float s=max(dot(d,SUN),0.),y=max(d.y,0.);
 vec3 c=mix(vec3(.98,.42,.2),vec3(.68,.33,.38),smoothstep(0.,.16,y));c=mix(c,vec3(.27,.33,.56),smoothstep(.1,.42,y));c=mix(c,vec3(.07,.13,.33),smoothstep(.35,.95,y));
 c=mix(c,vec3(.36,.33,.5)*(.7+.6*smoothstep(0.,.2,y)),(1.-s)*(1.-s)*.55*smoothstep(.5,0.,y));c+=vec3(1.1,.42,.12)*pow(s,9.)*.34+vec3(1.6,.8,.3)*pow(s,90.)*.5;return c;}`.replace(/SUN/g, `vec3(${SUN.toArray().map(x => x.toFixed(5))})`);

// Height fog that thickens toward the streets and glows toward the sun, replacing the engine's flat fog everywhere.
T.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif';
T.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogW=(inverse(viewMatrix)*mvPosition).xyz;\n#endif';
T.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nvarying vec3 vFogW;uniform vec3 fogColor;uniform float fogDensity;\n${SKYFN}\n#endif`;
T.ShaderChunk.fog_fragment = `#ifdef USE_FOG\n{vec3 r=vFogW-cameraPosition;float L=length(r);vec3 d=r/L;float b=.013;float k=abs(d.y)<1e-3?1e-3:d.y;
 float od=fogDensity*exp(-(cameraPosition.y+40.)*b)*(1.-exp(-L*k*b))/(k*b);float f=1.-exp(-max(od,0.));vec3 fc=skyCol(normalize(vec3(d.x,abs(d.y)*.25+.015,d.z)))*.58;gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,clamp(f,0.,.985));}\n#endif`;

function sky() {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader: `varying vec3 d;uniform float t;${NOISE}${SKYFN}void main(){vec3 n=normalize(d);vec3 c=skyCol(n);vec3 S=vec3(${SUN.toArray().map(x => x.toFixed(5))});float s=max(dot(n,S),0.);
    if(n.y>0.){vec2 p=n.xz/(n.y+.13);float a=fbm(p*vec2(.75,1.7)+vec2(t*.006,2.)),b=fbm(p*vec2(1.5,3.4)+7.-t*.008);float k=smoothstep(.47,.8,a*.72+b*.36)*smoothstep(.0,.13,n.y);float lit=clamp((a-fbm(p*vec2(.75,1.7)+S.xz*.16+vec2(t*.006,2.)))*4.+.45,0.,1.);
    vec3 cc=mix(vec3(.3,.2,.34),vec3(1.7,.74,.42),lit);cc=mix(cc,vec3(2.2,1.2,.6),pow(s,6.)*.7);c=mix(c,cc,k*.82);}
    c+=vec3(7.,3.8,1.6)*smoothstep(.9993,.99965,s);gl_FragColor=vec4(c,1.);}` });
  const o = new T.Mesh(new T.SphereGeometry(1500, 32, 20), m); o.frustumCulled = false; o.renderOrder = -1; return o;
}

function facade() {
  const m = new T.MeshStandardMaterial({ roughness: .8 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSeed;flat varying vec4 vSeed;varying vec3 vW,vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;vNw=normal;vSeed=aSeed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nflat varying vec4 vSeed;varying vec3 vW,vNw;${NOISE}\nfloat fWin,fFrame;vec3 fGlow;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {vec3 N=vNw;fWin=0.;fGlow=vec3(0.);float style=vSeed.y;vec3 wall=mix(mix(vec3(.30,.27,.27),vec3(.52,.40,.33),step(.35,style)),vec3(.10,.13,.17),step(.6,style));wall*=.75+.5*vSeed.z;
      if(abs(N.y)<.5){vec3 Tn=abs(N.x)>.5?vec3(0,0,-sign(N.x)):vec3(sign(N.z),0,0);vec2 p=vec2(dot(vW,Tn),vW.y);vec2 cs=style>.6?vec2(1.9,3.5):vec2(2.9+vSeed.z,3.6);vec2 g=p/cs,id=floor(g),f=fract(g);vec2 aa=fwidth(g);
       vec2 e=style>.6?vec2(.045,.1):vec2(.2,.22);vec2 w=smoothstep(e-aa,e+aa,f)*smoothstep(e-aa,e+aa,1.-f);float far=clamp(max(aa.x,aa.y)*1.6-.25,0.,1.);fWin=mix(w.x*w.y,(1.-2.*e.x)*(1.-2.*e.y),far);
       float h=h21(id+vSeed.x*91.),lit=step(1.-vSeed.w,h);vec3 V=normalize(vW-cameraPosition);vec3 d=vec3(dot(V,Tn),V.y,max(-dot(V,N),.03));
       vec2 q=f*cs;vec3 inv=1./(abs(d)+1e-4);float tx=(d.x>0.?cs.x-q.x:q.x)*inv.x,ty=(d.y>0.?cs.y-q.y:q.y)*inv.y,tz=4.2*inv.z,t=min(tx,min(ty,tz));vec3 hp=vec3(q,0.)+d*t; // trace a ray into a virtual room
       float sh=t==tz?.62+.3*step(.5,fract(hp.x*.8+h*7.))*step(hp.y,1.9):(t==ty?(d.y>0.?1.25:.35):.5);sh*=1.-hp.z*.1;vec3 warm=mix(vec3(1.,.55,.22),vec3(1.,.78,.5),fract(h*17.));warm=mix(warm,vec3(.55,.78,1.),step(.86,fract(h*31.)));
       float blind=step(1.-fract(h*53.)*.6,f.y);fGlow=warm*lit*mix(sh,.62,max(far,blind*.8))*fWin*1.9;
       wall*=.86+.14*vn(p*vec2(.6,.09)+vSeed.x*9.);wall*=mix(1.,.72,smoothstep(.06,0.,abs(f.y-.5)-.44)*(1.-far));diffuseColor.rgb=mix(wall,vec3(.035,.05,.07),fWin);}
      else diffuseColor.rgb=vec3(.13,.12,.12)*(.7+.6*vn(vW.xz*.4));}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.82,.07,fWin);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(0.,.35,fWin);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=fGlow;');
  }; return m;
}
function towers() {
  const B = [], add = (x, z, w, d, top) => { const s = [rnd(), rnd(), rnd(), .14 + rnd() * .34]; B.push([x, z, w, d, top, s]); if (rnd() < .55 && top - GROUND > 60) { B.push([x + (rnd() - .5) * w * .2, z + (rnd() - .5) * d * .2, w * .68, d * .68, top + 8 + rnd() * 22, s]); if (rnd() < .4) B.push([x, z, w * .3, d * .3, top + 30 + rnd() * 26, s]); } };
  // the two towers the rope joins
  B.push([0, -13, 15, 26, -1, [.3, .72, .5, .34]]); B.push([0, LEN + 13, 15, 26, -1, [.6, .8, .5, .3]]);
  for (let i = -8; i <= 8; i++) for (let j = -4; j <= 10; j++) { const x = i * 46 + (rnd() - .5) * 8, z = j * 52 - 6 + (rnd() - .5) * 8; if (Math.abs(i) < 1 && j < 2) continue; if (i === 0 && j < 4) continue;
    const near = Math.hypot(x, z - 20), ahead = z > 60 && Math.abs(x + z * .55) < 70; let top = GROUND + 45 + rnd() * rnd() * 150; if (Math.abs(i) >= 2 && rnd() < .2) top += 60; if (ahead) top = Math.min(top, -48 + rnd() * 20); if (near < 95) top = Math.min(top, -14 + rnd() * 24 - (Math.abs(i) === 1 ? 14 : 0)); if (z > 60) top = Math.min(top, 24); add(x, z, 22 + rnd() * 12, 24 + rnd() * 14, top); }
  const g = new T.BoxGeometry(1, 1, 1), m = new T.InstancedMesh(g, facade(), B.length), o = new T.Object3D(), seed = new Float32Array(B.length * 4);
  B.forEach(([x, z, w, d, top, s], i) => { o.position.set(x, (top + GROUND) / 2, z); o.scale.set(w, top - GROUND, d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); seed.set(s, i * 4); });
  g.setAttribute('aSeed', new T.InstancedBufferAttribute(seed, 4)); m.frustumCulled = false; m.receiveShadow = true; return [m, B];
}
function rooftopJunk(B) { // tanks, vents and masts across the skyline, drawn as instances
  const grp = new T.Group(), o = new T.Object3D(), metal = new T.MeshStandardMaterial({ color: '#8b8f96', roughness: .45, metalness: .7 }), wood = new T.MeshStandardMaterial({ color: '#6b4632', roughness: .85 });
  const L = { ac: [], tank: [], cone: [], mast: [], lamp: [] };
  for (const [x, z, w, d, top] of B.slice(2)) { for (let k = 0; k < 3; k++) L.ac.push([x + (rnd() - .5) * w * .7, top + 1, z + (rnd() - .5) * d * .7, 2 + rnd() * 3, 2, 2 + rnd() * 2]); if (rnd() < .4) { const a = x + (rnd() - .5) * w * .5, b = z + (rnd() - .5) * d * .5; L.tank.push([a, top + 4.6, b, 2, 4, 2]); L.cone.push([a, top + 7.4, b, 2.2, 1.6, 2.2]); } if (rnd() < .35) { const h = 8 + rnd() * 16; L.mast.push([x, top + h / 2, z, .18, h, .18]); L.lamp.push([x, top + h, z, .5, .5, .5]); } }
  const lamp = new T.MeshBasicMaterial({ color: new T.Color(9, .5, .3) });
  for (const [k, g, m] of [['ac', new T.BoxGeometry(1, 1, 1), metal], ['tank', new T.CylinderGeometry(1, 1, 1, 14), wood], ['cone', new T.ConeGeometry(1, 1, 14), wood], ['mast', new T.CylinderGeometry(1, 1, 1, 5), metal], ['lamp', new T.SphereGeometry(1, 8, 6), lamp]]) { const i = new T.InstancedMesh(g, m, L[k].length); L[k].forEach(([x, y, z, a, b, c], n) => { o.position.set(x, y, z); o.scale.set(a, b, c); o.updateMatrix(); i.setMatrixAt(n, o.matrix); }); i.frustumCulled = false; grp.add(i); }
  return grp;
}
function ground(time) {
  const g = new T.Group(), sea = new T.MeshStandardMaterial({ color: '#0c1b2c', roughness: .16, metalness: .1 });
  sea.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform float uT;${NOISE}`).replace('#include <normal_fragment_maps>', `{vec2 p=vW.xz*.11;float e=.35;float a=fbm(p+uT*.12),b=fbm(p+vec2(e,0)+uT*.12),c=fbm(p+vec2(0,e)+uT*.12);float k=.5*clamp(260./length(vW-cameraPosition),.12,1.);normal=normalize((viewMatrix*vec4(normalize(vec3((a-b)*k,1.,(a-c)*k)),0.)).xyz);}`); };
  const S = new T.Mesh(new T.PlaneGeometry(4000, 3000), sea); S.rotation.x = -Math.PI / 2; S.position.set(0, GROUND, 580 + 1500); g.add(S);
  const land = new T.MeshStandardMaterial({ color: '#1b1c22', roughness: .5 });
  land.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform float uT;${NOISE}
    vec3 road(float a,float c,float id){float w=6.5;float r=smoothstep(w+.4,w,abs(c));vec3 o=vec3(0.);for(float s=-1.;s<2.;s+=2.){float l=c*s;if(l>0.&&l<w){float ln=floor(l/3.2);float v=a*s/9.+uT*(1.1+ln*.5)*1.4;float k=floor(v),h=h21(vec2(k,id*7.+ln+s*3.));float u=fract(v)-.5,x=abs(fract(l/3.2)-.5);float on=step(.42,h);o+=on*(s>0.?vec3(1.,.85,.6)*3.:vec3(2.4,.12,.06))*exp(-u*u*160.)*smoothstep(.36,.2,x)*smoothstep(.02,.16,x);o+=on*(s>0.?vec3(.5,.4,.26):vec3(.26,.02,.01))*exp(-u*u*9.)*.7;}}return o*r;}`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{vec2 q=vW.xz;float cx=mod(q.x+23.,46.)-23.;float ax=mod(q.x,46.)-23.;float az=mod(q.y+32.,52.)-26.;totalEmissiveRadiance+=road(q.y,ax,floor(q.x/46.))+road(q.x,az,floor((q.y+32.)/52.)+50.);totalEmissiveRadiance+=vec3(1.,.5,.2)*.12*vn(q*.12);}'); };
  const Ld = new T.Mesh(new T.PlaneGeometry(1600, 1180), land); Ld.rotation.x = -Math.PI / 2; Ld.position.set(0, GROUND + .3, -10); g.add(Ld); return g;
}
function roofs(time) {
  const g = new T.Group(), wet = new T.MeshPhysicalMaterial({ color: '#4a4744', roughness: .8 });
  wet.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;${NOISE}\nfloat pud;`).replace('#include <color_fragment>', '#include <color_fragment>\npud=smoothstep(.5,.6,fbm(vW.xz*.42+3.));diffuseColor.rgb*=(.7+.5*fbm(vW.xz*3.))*mix(1.,.45,pud);{vec2 t=abs(fract(vW.xz/2.)-.5);diffuseColor.rgb*=1.-.4*smoothstep(.485,.497,max(t.x,t.y));}')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.6+.3*vn(vW.xz*9.),.03,pud);').replace('#include <normal_fragment_maps>', '{float e=.03;vec2 p=vW.xz*7.;float a=fbm(p),b=fbm(p+vec2(e*7.,0)),c=fbm(p+vec2(0,e*7.));normal=normalize((viewMatrix*vec4(normalize(vec3((a-b)*(1.-pud)*.8,1.,(a-c)*(1.-pud)*.8)),0.)).xyz);}'); };
  const M = o => new T.MeshPhysicalMaterial(o), con = M({ color: '#9a8d82', roughness: .85 }), met = M({ color: '#aab0b8', roughness: .28, metalness: .95 }), dark = M({ color: '#262a31', roughness: .5, metalness: .4 }), red = M({ color: '#d9402b', roughness: .35, clearcoat: .8 });
  const put = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, sh = true) => { const e = new T.Mesh(geo, m); e.position.set(x, y, z); e.rotation.set(rx, ry, rz); e.castShadow = e.receiveShadow = sh; g.add(e); return e; };
  const bx = (w, h, d) => new T.BoxGeometry(w, h, d), cy = (r, h, n = 20, r2 = r) => new T.CylinderGeometry(r2, r, h, n);
  for (const [z0, s] of [[0, -1], [LEN, 1]]) { const zc = z0 + s * 13;
    const f = put(new T.PlaneGeometry(15, 26), wet, 0, -.98, zc, -Math.PI / 2); f.castShadow = false;
    for (const x of [-7.3, 7.3]) put(bx(.4, 1.1, 26), con, x, -.45, zc); for (const x of [-4.55, 4.55]) put(bx(5.7, .9, .35), con, x, -.55, z0 + s * .18); put(bx(15, 1.1, .4), con, 0, -.45, z0 + s * 25.8);
    // launch platform and rope anchor
    put(bx(2.6, .12, 2.8), M({ color: '#8d5f3c', roughness: .7 }), 0, -.09, z0 + s * 1.35); for (const x of [-1.15, 1.15]) for (const z of [.2, 2.5]) put(cy(.06, .9), met, x, -.55, z0 + s * z);
    for (const x of [-1.25, 1.25]) { put(cy(.035, 1.15), met, x, .5, z0 + s * .25); put(cy(.035, 1.15), met, x, .5, z0 + s * 2.6); put(cy(.03, 2.4), red, x, 1.05, z0 + s * 1.42, Math.PI / 2); }
    put(cy(.09, .3), met, 0, -.05, z0 + s * .15, 0, 0, Math.PI / 2);
    // air units with fans
    for (const [x, z] of [[-5.4, 7], [5.2, 11], [-5.3, 16]]) { put(bx(3, 1.7, 2.4), M({ color: '#b9b6ae', roughness: .55, metalness: .4 }), x, -.13, z0 + s * z); put(cy(.85, .14, 28), dark, x, .76, z0 + s * z); const fan = put(bx(1.5, .04, .22), met, x, .85, z0 + s * z); fan.userData.fan = 9; const f2 = put(bx(.22, .04, 1.5), met, x, .85, z0 + s * z); f2.userData.fan = 9; for (let i = 0; i < 6; i++) put(bx(2.7, .05, .05), dark, x, -.75 + i * .22, z0 + s * z - 1.22, 0, 0, 0, false); }
    put(cy(.32, 2.4), met, 6, .2, z0 + s * 5.5); put(new T.TorusGeometry(.42, .32, 12, 18, Math.PI / 2), met, 6.42, 1.4, z0 + s * 5.5, 0, 0, Math.PI / 2);
    // string lights
    for (const x of [-3.6, 3.6]) { for (const z of [.6, 9.5]) put(cy(.05, 4.2), dark, x, 1.1, z0 + s * z); const bulbs = new T.InstancedMesh(new T.SphereGeometry(.07, 10, 8), new T.MeshBasicMaterial({ color: new T.Color(7, 3.7, 1.3) }), 15), o = new T.Object3D(), pts = []; for (let i = 0; i < 15; i++) { const u = i / 14, y = 3.1 - Math.sin(u * Math.PI) * .8; o.position.set(x, y - .08, z0 + s * (.6 + 8.9 * u)); o.updateMatrix(); bulbs.setMatrixAt(i, o.matrix); pts.push(v3(x, y, o.position.z)); } g.add(bulbs, new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 30, .012, 5), dark)); }
  }
  // the far roof: a sign to walk toward and a water tank
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const q = c.getContext('2d'); q.font = 'italic 800 230px BC,Impact,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineWidth = 10; q.strokeStyle = '#fff'; q.shadowColor = '#fff'; q.shadowBlur = 14; q.strokeText('WOBBLE', 512, 138); 
  const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; const sign = new T.Mesh(new T.PlaneGeometry(11, 2.75), new T.MeshBasicMaterial({ map: tx, transparent: true, color: new T.Color(5, .5, .62), fog: false, depthWrite: false })); sign.rotation.y = Math.PI; sign.position.set(0, 6.4, LEN + 20.8); g.add(sign); g.userData.sign = sign;
  put(bx(11.4, 3.3, .12), M({ color: '#14161d', roughness: .35 }), 0, 6.4, LEN + 21); for (const x of [-5.5, 0, 5.5]) { put(cy(.08, 9), dark, x, 3.5, LEN + 21); put(cy(.05, 6), dark, x, 2, LEN + 22.6, -.55); } for (const y of [4.7, 8.1]) put(cy(.06, 11.4), dark, 0, y, LEN + 21, 0, 0, Math.PI / 2);
  put(cy(2, 3.6, 26), M({ color: '#7a4c33', roughness: .8 }), -5, 3.4, LEN + 17); put(new T.ConeGeometry(2.25, 1.5, 26), dark, -5, 5.95, LEN + 17); for (const y of [2.2, 3.4, 4.6]) put(new T.TorusGeometry(2.02, .04, 6, 40), met, -5, y, LEN + 17, Math.PI / 2); for (const [x, z] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) put(cy(.1, 2.8), dark, -5 + x, .3, LEN + 17 + z);
  return g;
}
export class Rope {
  constructor() {
    this.N = 130; this.R = 10; const r = .04, c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#c9a878'; g.fillRect(0, 0, 64, 64); for (let i = -64; i < 128; i += 21.33) { const k = g.createLinearGradient(i, 0, i + 21, 0); k.addColorStop(0, '#5a4129'); k.addColorStop(.5, '#e8cfa3'); k.addColorStop(1, '#5a4129'); g.fillStyle = k; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 21.3, 0); g.lineTo(i + 85.3, 64); g.lineTo(i + 64, 64); g.fill(); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1, 260); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    this.mesh = new T.Mesh(new T.PlaneGeometry(1, 1, this.R, this.N), new T.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2, roughness: .9 })); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.r = r; this.d = 0; this.shake = 0; this.load = 1; this.update(0, 0);
    const n = this.mesh.geometry.attributes.normal; for (let i = 0; i <= this.N; i++) for (let j = 0; j <= this.R; j++) { const a = j / this.R * Math.PI * 2; n.setXYZ(i * (this.R + 1) + j, Math.cos(a), Math.sin(a), 0); }
  }
  y(z, t) { const u = T.MathUtils.clamp(z / LEN, 0, 1), dip = z < this.d ? z / Math.max(this.d, .5) : (LEN - z) / Math.max(LEN - this.d, .5); return -.55 * 4 * u * (1 - u) - .22 * dip * this.load * Math.min(1, 4 * u * (1 - u) + .1) + Math.sin(u * Math.PI * 3 - t * 9) * .16 * this.shake * Math.sin(u * Math.PI); }
  x(z, t) { const u = z / LEN; return Math.sin(u * Math.PI * 2 + t * 7) * .1 * this.shake * Math.sin(u * Math.PI); }
  update(t) { const p = this.mesh.geometry.attributes.position; for (let i = 0; i <= this.N; i++) { const z = i / this.N * LEN, y = this.y(z, t) - this.r, x = this.x(z, t); for (let j = 0; j <= this.R; j++) { const a = j / this.R * Math.PI * 2; p.setXYZ(i * (this.R + 1) + j, x + Math.cos(a) * this.r, y + Math.sin(a) * this.r, z); } } p.needsUpdate = true; }
}
export function wisps() { // low cloud drifting between the towers
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); for (let i = 0; i < 26; i++) { const x = 64 + (Math.random() - .5) * 66, y = 64 + (Math.random() - .5) * 26, r = 12 + Math.random() * 24, k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, 'rgba(255,255,255,.16)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 128, 128); }
  const t = new T.CanvasTexture(c), G = new T.Group(); for (let i = 0; i < 14; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: t, color: new T.Color(1.5, .86, .66), opacity: .5, transparent: true, depthWrite: false, fog: false })); s.scale.set(70 + rnd() * 60, 22 + rnd() * 16, 1); s.position.set((rnd() - .5) * 260, -55 - rnd() * 50, rnd() * 260); s.userData.v = .8 + rnd(); G.add(s); } return G;
}
export function buildCity(scene) {
  const time = { value: 0 }, s = sky(), [tw, B] = towers(), rf = roofs(time), w = wisps(); scene.fog = new T.FogExp2('#ffffff', .00125);
  scene.add(s, tw, rooftopJunk(B), ground(time), rf, w); const fans = rf.children.filter(c => c.userData.fan);
  return { sky: s, wisps: w, update(t, dt, cam) { time.value = t; s.material.uniforms.t.value = t; s.position.copy(cam); fans.forEach(f => f.rotation.y += dt * f.userData.fan); rf.userData.sign.material.color.setRGB(5, .5, .62).multiplyScalar(.94 + .06 * Math.sin(t * 31) * Math.sin(t * 2.3)); for (const c of w.children) { c.position.x += c.userData.v * dt; if (c.position.x > 150) c.position.x = -150; } } };
}
