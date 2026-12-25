// A score is a loop of left/right beats and three authored body positions:
// guard, feint and contact (x,y in the 200-unit rig). A negative final y
// gives a rising strike, a positive one a dive. Blows follow the reverse of
// that line when the opponent recoils. Every movement is sampled by time.
function score(name,seconds,step,beats,guard,feint,contact,reaction,exit) {
  return {name,seconds,step,beats,guard,feint,contact,reaction,exit};
}

export const guardianScores = [
  // Rome to Sun Tzu. A military cadence, a mountain path, a turning spindle.
  score('Legion March',2.32,march,4,[5,5],[0,-4],[-9,1],'brace','kneel'),
  score('Mountain Switchback',4.56,weave,3,[7,4],[-5,-2],[-8,-9],'slip','mist'),
  score('Spindle Turn',3.84,orbit,2,[3,-4],[8,4],[-4,1],'brace','root'),
  score('Breakwater Surge',2.72,swell,2,[6,5],[4,-8],[-9,-3],'reel','rise'),
  score('Galvanic Pulse',2.18,spark,3,[7,-7],[-2,6],[-8,-5],'jolt','spark'),
  score('Prism Orbit',3.92,orbit,1,[5,6],[1,-8],[-7,5],'roll','eclipse'),
  score('Willow Riposte',3.38,sway,2,[6,2],[3,8],[-5,-4],'slip','kneel'),
  score('False Retreat',2.86,swerve,2,[0,-4],[-9,4],[-10,-2],'slip','mist'),

  // A sunrise, temple bells, a lifting veil, a lotus opening on still water.
  score('Sunrise Fan',3.6,bloom,2,[4,6],[5,2],[-6,-9],'brace','rise'),
  score('Temple Peal',3.14,bell,2,[5,-5],[8,3],[-6,0],'roll','kneel'),
  score('Parting the Veil',3.44,sway,2,[2,5],[-3,-7],[-7,-4],'slip','eclipse'),
  score('Lotus Opening',4.88,bloom,1,[4,7],[6,2],[-5,-6],'brace','root'),
  score('Snowbound Canter',3.28,march,3,[6,6],[3,-2],[-5,5],'reel','kneel'),
  score('Water Alphabet',3.82,weave,5,[3,-5],[7,5],[-6,3],'slip','mist'),
  score('Triangular Descent',3.02,step,3,[3,4],[2,-7],[-8,4],'jolt','eclipse'),
  score('Whirling Reed',4.26,orbit,3,[6,-6],[7,7],[-5,0],'roll','spiral'),

  // Seal and scales, a low-gravity leap, a lantern held high, a level beam.
  score('Royal Seal',2.92,step,2,[7,4],[0,-9],[-6,7],'brace','kneel'),
  score('Lunar Bound',4.68,swell,1,[4,6],[0,-10],[-9,5],'roll','drift'),
  score('Harbour Torch',3.96,sway,1,[3,5],[6,-4],[-5,-8],'slip','rise'),
  score('Level Balance',3.74,bell,2,[7,0],[0,5],[-8,0],'roll','drift'),
  score('Chariot Charge',2.48,march,3,[6,4],[4,-6],[-10,2],'brace','root'),
  score('Prairie Thunder',3.58,swell,3,[7,6],[2,-2],[-6,5],'reel','mist'),
  score('Two Faces',2.68,swerve,2,[5,0],[-6,-6],[-10,6],'slip','eclipse'),
  score('Call and Answer',2.94,bell,2,[4,3],[-4,-5],[-9,-3],'reel','rise'),

  // The globe, a three-beat address, an overflowing cup, an opening fan.
  score('World Meridian',4.2,orbit,1,[9,2],[2,9],[-8,-2],'roll','spiral'),
  score('Threefold Salute',2.82,march,3,[5,3],[1,-7],[-7,0],'brace','kneel'),
  score('Overflowing Chalice',3.9,swell,2,[4,3],[0,-9],[-6,6],'roll','drift'),
  score('Folding Fan',2.88,bloom,3,[6,-2],[2,6],[-8,-5],'slip','root'),
  score('Honeycomb Flight',2.98,step,6,[6,4],[0,-5],[-7,2],'brace','eclipse'),
  score('Branching Tide',4.36,weave,3,[8,5],[-1,-7],[-8,4],'slip','spiral'),
  score('Radio Echo',2.56,spark,3,[5,-4],[-3,6],[-9,1],'jolt','spark'),
  score('Regency Minuet',3.16,sway,3,[5,6],[-5,-2],[-7,3],'roll','kneel'),

  // A protective arc, tree growth, a flickering lantern, measured chords.
  score('Sheltering Arc',3.8,bloom,1,[4,7],[2,-9],[-9,3],'brace','kneel'),
  score('Maple Ascent',4.6,step,4,[5,7],[4,4],[-4,-3],'reel','root'),
  score('Lantern Shadow',2.84,swerve,3,[6,-6],[-6,5],[-7,-2],'slip','mist'),
  score('Harmonic Roar',3.52,bell,3,[7,4],[0,-6],[-7,0],'brace','rise'),
  score('Curtain Feint',3.2,swerve,5,[4,6],[-4,3],[-9,-6],'slip','kneel'),
  score('Radium Cascade',2.42,spark,4,[6,4],[1,-7],[-6,7],'jolt','spark'),
  score('Loom Shuttle',2.78,weave,4,[7,3],[-7,-3],[-8,1],'jolt','root'),
  score('Condor Dive',3.72,swell,1,[3,0],[2,-8],[-10,7],'reel','rise'),

  // Stone judgments, falling sand, four lions, a mirrored river.
  score('Basalt Gavel',3.26,step,2,[7,6],[4,-9],[-5,9],'brace','root'),
  score('Falling Sand',4.06,swerve,2,[6,-5],[-1,0],[-6,8],'roll','drift'),
  score('Fourfold Roar',3.18,march,4,[6,5],[-1,-6],[-8,-2],'brace','rise'),
  score('Reflected Current',4.28,sway,2,[7,-6],[0,0],[-7,6],'roll','mist'),
  score('Compass Cut',3.34,step,3,[7,4],[1,-7],[-7,4],'brace','spiral'),
  score('Turning Heavens',4.84,orbit,2,[6,-4],[3,7],[-5,-4],'roll','eclipse'),
  score('Falling Dew',3.88,bell,3,[4,1],[3,-3],[-3,8],'reel','drift'),
  score('Cedar Longbow',3.02,swell,2,[8,4],[6,2],[-6,1],'jolt','root'),

  // Silk and moonlight, circling steam, two tides, a flight to freedom.
  score('Moonlit Silk',4.32,sway,1,[6,-3],[-4,5],[-7,-6],'slip','eclipse'),
  score('Tea Steam Spiral',4.78,orbit,2,[6,7],[0,4],[-4,-9],'roll','mist'),
  score('Couplet Sweep',3.48,bell,2,[6,6],[-4,-4],[-8,4],'reel','spiral'),
  score('Breaking Free',2.52,step,3,[3,6],[6,7],[-8,-9],'jolt','rise'),
  score('Butterfly Dream',3.66,weave,2,[5,-6],[-3,6],[-9,-3],'slip','drift'),
  score('Growth Pulse',3.24,spark,3,[4,8],[4,2],[-4,-2],'jolt','root'),
  score('Caravan Crossing',3.76,march,4,[8,7],[2,-5],[-8,3],'reel','mist'),
  score('Twin Heartbeat',2.3,bell,2,[4,7],[-1,-6],[-7,2],'jolt','eclipse'),

  // Citadel gates, a crucible, a constellation and a camellia in bloom.
  score('Citadel Breaker',2.42,march,2,[7,6],[4,-5],[-10,3],'brace','spark'),
  score('Crucible Flame',3.08,spark,3,[4,4],[-3,2],[-5,-7],'jolt','spiral'),
  score('Southern Cross',3.86,step,4,[6,-6],[0,7],[-7,-3],'roll','spark'),
  score('Camellia Bloom',4.08,bloom,3,[6,5],[1,3],[-7,-6],'slip','rise'),
  score('Homeward Swell',4.12,swell,2,[6,8],[1,-8],[-9,5],'reel','drift'),
  score('Relative Time',3.46,swerve,4,[7,-5],[-5,6],[-10,0],'jolt','spiral'),
  score('Tranquility Landing',4.46,step,3,[6,-6],[3,-3],[-6,8],'brace','drift'),
  score('Protea Rising',4.24,bloom,4,[5,7],[7,3],[-6,-8],'reel','rise'),
];

const {sin,cos,PI,max,min}=Math;
const tau=2*PI;
function ease(n) {
  n=max(0,min(1,n));
  return n*n*(3-2*n);
}
const windowed=(t,a,b,c)=>ease((t-a)/(b-a))-ease((t-b)/(c-b));
const pulse=a=>((1-cos(a))*.5)**3;

// The three outputs drive horizontal weight, vertical weight and a leading
// limb. Only integer harmonics so the last frame loops into the first.
function march(a,b){return [sin(a),pulse(b),sin(b)];}
function weave(a,b){return [sin(b),sin(a),cos(b)];}
function orbit(a,b){return [sin(a),-cos(a),sin(b-.7)];}
function spark(a,b){return [cos(a)*.8,sin(a)-pulse(b)*.58,pulse(b+.45)*2-1];}
function bell(a,b){return [sin(a)*cos(b),cos(a)*.42+pulse(b),sin(a+b)];}
function swerve(a,b){return [sin(a+.78*sin(b)),.8*cos(a),sin(b+.8*cos(a))];}
function step(a,b){return [sin(a),cos(a)+.19*sin(b),ease(sin(b)+.5)*2-1];}
function bloom(a,b){return [sin(a)*.32,-cos(a),sin(a)*.7+sin(b)*.3];}
function swell(a,b){return [sin(a),cos(a)-.25*pulse(b),cos(a-.65)];}
function sway(a,b){return [sin(a)*.92,cos(a)*sin(b),sin(a-.52)];}

export function sampleMotion(index,state,t) {
  const s=guardianScores[index];
  const {guard:g,feint:f,contact:d}=s;
  // Freeze all cycles on exactly the first sample at the loop boundary.
  if (t===1 && state==='idle') t=0;
  const a=t*tau, b=a*s.beats;
  const [sway,breath,lead]=s.step(a,b);
  const idle=state==='idle';
  const dying=state==='defeat', hit=state==='damage';
  const fury=state==='fury';
  let x=0,y=0,turn=0,alpha=1,scale=1;
  let neck=0,wing=0,fold=0,limb=0,tail=0,blink=0;
  let wind=0,thrust=0,recover=0,wave=0;
  if (idle) {
    x=sway*g[0]*.5;
    y=breath*(3+g[1]*.28)+.5*f[1]*lead;
    turn=.056*sway+.035*lead;
    neck=.128*lead-.08*breath;
    limb=.43*lead;
    wing=.24*lead+.07*breath;
    tail=.28*breath-.15*lead;
    wave=.74*sway+.26*lead;
    wind=.16*(1+breath);
    thrust=.08*(1+lead);
    blink=windowed(t,.65,.68,.713);
  } else if (hit || dying) {
    const j=windowed(t,0,.235,.64);
    const bounce=windowed(t,.34,.56,.94);
    const {reaction}=s;
    // A braced beast absorbs a hit through its knees. A slip tucks its
    // wings and ducks it. Others roll, jolt twice or reel onto a back paw.
    const shake=reaction==='jolt'?sin(b*1.8)*j:0;
    const tilt=reaction==='roll'?-.36:reaction==='slip'?.25:reaction==='brace'?-.05:-.22;
    const lift=reaction==='slip'?7:reaction==='brace'?5:-5;
    x=(3-d[0])*(j-.4*bounce)+3*shake;
    y=(lift-d[1]*.63)*j+f[1]*.52*bounce;
    turn=tilt*(j-.34*bounce)+shake*.074;
    neck=(lift>0?-.27:.27)*j+.12*bounce;
    blink=windowed(t,.04,.2,.46);
    limb=-.55*j+.27*bounce;
    wave=(.55*sway-.5)*j;
    wing=.43*j-.24*bounce;
    tail=-.37*j+.28*bounce;
    wind=(reaction==='brace'?.94:.54)*j;
    recover=.71*bounce;
    if (dying) {
      // Each defeat first loses balance, then folds at the joints. The
      // final trajectory follows its motif as the armour loses its light.
      fold=ease((t-.22)/.52);
      const end=ease((t-.46)/.54);
      const drop=windowed(t,.18,.58,1);
      switch(s.exit) {
        case 'kneel': y+=15*fold; turn-=.29*fold; limb-=.64*fold; break;
        case 'root': y+=10*fold; tail+=.45*fold; wing-=.52*drop; break;
        case 'rise': y+=9*drop-33*end; wing-=.93*drop; turn+=.33*end; break;
        case 'spiral': x+=14*fold*sway; y-=14*end; turn+=2.1*end; break;
        case 'drift': y+=20*end; x-=14*fold; turn+=.36*fold; break;
        case 'spark': wing-=.85*drop; y+=12*fold; turn+=.18*sin(b)*drop; break;
        case 'eclipse': x-=8*fold; y-=8*fold; turn-=.82*fold; break;
        case 'mist': x+=16*end; y-=18*end; turn-=.36*fold; break;
      }
      blink=max(blink,fold);
      neck-=.44*fold;
      wind+=.36*fold;
      scale-=.15*fold+.48*end;
      alpha=1-ease((t-.56)/.44);
    }
  } else {
    const power=fury?1:.81;
    const draw=windowed(t,.01,.26,.46);
    const feint=windowed(t,.26,.43,.62);
    const impact=windowed(t,.43,.62,.95);
    const recoil=windowed(t,.62,.81,1);
    wind=draw+feint*.44;
    thrust=power*impact;
    recover=recoil;
    wave=(.45*lead+.55*breath)*sin(PI*t);
    x=power*(g[0]*draw+f[0]*feint+d[0]*impact+recoil*3);
    y=power*(g[1]*draw+f[1]*feint+d[1]*impact-recoil*2);
    turn=(f[1]*.024-d[1]*.016)*feint-d[1]*.018*thrust;
    neck=.14*lead*draw-.024*d[1]*impact;
    wing=-.29*draw+.27*thrust+.13*wave;
    limb=.28*wave-.22*wind+.24*thrust;
    tail=.24*wave+.28*draw-.32*thrust;
    blink=windowed(t,.16,.2,.24);
  }
  return {x,y,turn,scale,alpha,neck,limb,wing,tail,fold,blink,wind,thrust,recover,wave,t};
}
