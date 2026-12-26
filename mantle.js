import { headwear } from './armaments.js';
import { actionCels } from './flourish.js';
import { poses } from './poses.js';
import { impactAt } from './boss-combat.js';

const {sin,cos,PI,max,min}=Math;
const clamp=x=>max(0,min(1,x));
const pulse=(t,center,width)=>.5+.5*cos(PI*clamp(Math.abs(t-center)/width));

// The supporting foot remains invariant under this transform. Lean into
// the wind-up, give the release its shoulder lead and compress on landing.
// Local weapon mounts and the body's lit silhouette use the same matrix.
export function plant(c,rig,id,state) {
  const {pose,action,t,stride,body,tier=0}=state;
  const mage=id==='arcanist';
  let pitch=0,compression=0;
  if (pose==='idle' && !action) {
    const breath=stride*2*PI;
    compression=.007*cos(breath);
    pitch=(mage ? .011 : .007)*sin(breath-.8);
  } else if (pose==='land') {
    const landing=clamp((t-.69)/.26);
    compression=.052*pulse(landing,.28,.41)-.009*pulse(landing,.76,.22);
    pitch=.036*pulse(landing,.31,.44);
  } else if (action==='guard') {
    const contact=pulse(t,impactAt+.044,.112);
    compression=.037*contact;
    pitch=.024*pulse(t,impactAt-.116,.17)-.045*contact;
  } else if (action==='defeat') {
    pitch=.072*t;
    compression=.047*t;
  } else if (action || pose==='attack' || pose==='special') {
    const air=body.lift>.02;
    const release=action==='link' ? .4 : action==='combo' ? .32 : .36;
    const settle=action==='combo' ? .67 : .64;
    const force=1+tier*.043;
    pitch=force*(.034*pulse(t,release+.04,.22)-.021*pulse(t,release-.17,.19));
    compression=air ? 0 : .02*pulse(t,release-.16,.13)+.035*pulse(t,settle,.153);
    if (mage) compression*=.47;
    if (id==='ranger') pitch-=.043*pulse(t,release+.115,.115);
  }
  const foot=rig.y-rig.height*body.lift;
  c.transform(1,0,-pitch,1-compression,pitch*foot,compression*foot);
}

// Each ribbon has a different hem and attachment. The pin coordinates
// are measured on the original artwork, so a change of pose or density
// moves every strand along with the head. Draw behind the silhouette.
const cloth={
  vanguard:{dark:'#46111e',mid:'#ae2335',rim:'#fc735c',length:117,rise:-24,width:9},
  arcanist:{dark:'#543662',mid:'#ad87bb',rim:'#f5dbf1',length:125,rise:56,width:10},
  ranger:{dark:'#081d22',mid:'#0a5651',rim:'#e4af54',length:145,rise:35,width:16},
};
export function mantle(c,id,rig,state,arts,now) {
  const {cel,body}=state;
  const index=arts ? cel : body.frame;
  const pin=headwear[id][index+(arts ? 12 : 0)];
  if (!pin) return;
  const [left,top,,bottom,pivot,ref]=(arts ? actionCels : poses)[id][index];
  const s=rig.height/(arts ? id==='arcanist' ? 319 : 316 : ref);
  const {dark,mid,rim,length,rise,width}=cloth[id];
  const x=rig.x+body.dx*rig.height+(pin[0]-pivot-(arts ? 0 : left))*s;
  const y=rig.y-body.lift*rig.height+(pin[1]+rise-bottom-(arts ? 0 : top))*s;
  const wind=clamp(body.lift*3.1+Math.abs(body.dx)*1.9+(state.action ? .2 : 0));
  const wave=now*.0047;
  const cape=id==='ranger';
  c.save();
  c.translate(x,y);
  c.scale(s,s);
  c.lineJoin='round';
  for (let n=0;n<2;n++) {
    const phase=wave-n*.78;
    const reach=length*(1+.17*wind-n*.19+.036*sin(phase));
    const drop=(cape ? 95 : 44)*(1-wind)-12*wind+16*sin(phase-1.52)+n*9;
    const curl=8+19*cos(phase)-wind*8;
    const depth=width*(1-.27*n);
    c.beginPath();
    c.moveTo(0,0);
    c.bezierCurveTo(-reach*.56,curl*1.6,-reach*.72,drop+curl,-reach,drop);
    if (cape) c.lineTo(-reach+13,drop+depth*.53);
    c.bezierCurveTo(-reach*.73,drop+curl+depth*1.8,-reach*.46,curl+depth*.76,0,depth);
    c.closePath();
    c.fillStyle=mid;
    c.fill();
    c.strokeStyle=dark;
    c.lineWidth=2;
    c.stroke();
    c.beginPath();
    c.moveTo(-2,1.2);
    c.bezierCurveTo(-reach*.56,curl*1.6+1,-reach*.72,drop+curl+2,-reach+7,drop+2);
    c.strokeStyle=rim;
    c.lineWidth=1.45;
    c.stroke();
  }
  c.restore();
}
