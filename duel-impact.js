// Contacts are samples of the live projectiles, measured in milliseconds
// relative to landing. No queue, delayed damage, or separate animation clock.
const {sin,cos,PI}=Math;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>t*t*(3-2*t);
const ivory='#fffbe9', brass='#ffd88a';

export function incoming(current,shot,age) {
  if (!shot.hero || shot.echo || shot.intercept || shot.assist) return current;
  const heavy=shot.power>=2;
  const lead=heavy ? 119 : 76, life=heavy ? 384 : 214;
  if (age < -lead || age>=life) return current;
  // Let the biggest contact plant before the next jab. During rapid typing,
  // a newer landing wins over a retreat, which wins over anticipation.
  const weight=age<0 ? age : (heavy && age<172 ? 1100 : 500)-age;
  if (current && current.weight>=weight) return current;
  const t=Math.max(0,age/life);
  const wind=clamp(1+age/lead);
  const kick=ease(clamp(t*6))*(1-ease(clamp((t-.17)/.61)));
  const recoil=kick-.19*sin(PI*clamp((t-.60)/.40));
  return {shot,weight,heavy,age,t,wind,recoil};
}

// Apply the impulse about the foot of the active animation. A typist
// can keep attacking through an incoming spell without losing their pose.
export function lean(c,rig,id,state,contact) {
  if (!contact || contact.age<=0) return false;
  const {heavy,recoil,shot}=contact;
  const body=state.body;
  const force=recoil*(heavy ? 1 : shot.hot ? .61 : .39)*(state.action==='guard' ? .44 : 1);
  const h=rig.height, x=rig.x+h*body.dx, y=rig.y-h*body.lift;
  const slide=id==='ranger' ? .075 : id==='vanguard' ? .032 : .045;
  const rise=id==='arcanist' ? .044 : id==='ranger' ? .017 : .002;
  c.save();
  c.translate(x-h*slide*force,y-h*rise*Math.max(0,force));
  c.rotate(-force*(id==='vanguard' ? .058 : .037));
  c.translate(-x,-y);
  return true;
}

function spark(c,x,y,r,fill) {
  c.fillStyle=fill;
  c.beginPath();
  c.moveTo(x-r,y);
  c.lineTo(x-r*.16,y-r*.14);
  c.lineTo(x,y-r*1.35);
  c.lineTo(x+r*.16,y-r*.14);
  c.lineTo(x+r,y);
  c.lineTo(x+r*.16,y+r*.14);
  c.lineTo(x,y+r*1.35);
  c.lineTo(x-r*.16,y+r*.14);
  c.fill();
}

function ribbon(c,x,y,reach,width,bend,color) {
  c.fillStyle=color;
  c.beginPath();
  c.moveTo(x,y);
  c.quadraticCurveTo(x+reach*.4,y+bend-width,x+reach,y);
  c.quadraticCurveTo(x+reach*.4,y+bend+width,x,y);
  c.fill();
}

function starfall(c,hero,sweep,rich) {
  c.rotate(-.41);
  for (let ring=0;ring<(rich ? 2 : 1);ring++) {
    const r=(.45+.36*sweep)*(ring ? .71 : 1);
    c.rotate(ring*1.14);
    c.lineWidth=ring ? .016 : .026;
    c.strokeStyle=ring ? ivory : hero.color;
    c.beginPath();
    c.ellipse(0,0,r,r*.45,0,0,2*PI);
    c.stroke();
    for (let i=0;i<3;i++) {
      const a=sweep*2.75+i*PI*2/3;
      spark(c,r*cos(a),r*.45*sin(a),.09,ivory);
    }
  }
}

function cleave(c,hero,sweep,rich) {
  for (const sign of [-1,1]) {
    c.save();
    c.rotate(.51+sign*.87);
    const x=-.77+sweep*.29, reach=1+sweep*.73;
    ribbon(c,x,0,reach,.142,-.33,hero.deep);
    ribbon(c,x,0,reach,.081,-.35,ivory);
    if (rich) ribbon(c,x+.08,0,reach,.028,-.55,hero.color);
    c.restore();
  }
}

function gale(c,hero,sweep,rich) {
  // A crown of green fletchings springs back along the arrow's path.
  for (let i=-1;i<=1;i++) {
    c.save();
    c.rotate(.56*i);
    const length=1.14*sweep*(i===0 ? 1 : .81);
    ribbon(c,0,0,length,.071,i*.15,hero.color);
    ribbon(c,0,0,length,.022,i*.15,ivory);
    if (rich) for (const side of [-1,1]) {
      c.fillStyle=side===1 ? ivory : hero.color;
      c.beginPath();
      c.moveTo(length-.18,0);
      c.lineTo(length-.026,.093*side);
      c.lineTo(length+.13,.081*side);
      c.lineTo(length,0);
      c.fill();
    }
    c.restore();
  }
}

const release={vanguard:cleave,arcanist:starfall,ranger:gale};

// All attacks use the same front-facing arc in the *shooter's* coordinates.
// Flip once at contact, so each shield faces the incoming weapon. The color
// of the rim belongs to the defender and the burst belongs to the attacker.
export function deflect(c,contact,defender,height,rich) {
  if (!contact) return;
  const {shot,heavy,age,wind,t}=contact;
  const open=ease(wind), sweep=1-(1-t)**3;
  const fade=open*(1-ease(t));
  const radius=(heavy ? .34 : .219)*height;
  c.save();
  c.translate(shot.endX,shot.endY);
  c.scale(-radius,radius);
  const span=.26+.53*open+.27*sweep;
  const x=(1-open)*-.22-sweep*.06;
  c.globalAlpha=fade*(heavy ? .95 : .74);
  // A forged rim with twin pointed tips, followed by its ivory glint.
  for (const sign of [1,-1]) {
    c.save();
    c.scale(1,sign);
    c.beginPath();
    c.moveTo(x+.044,0);
    c.quadraticCurveTo(x+.05,span*.55,x-.37,span);
    c.quadraticCurveTo(x-.049,span*.48,x-.036,0);
    c.fillStyle=defender.color;
    c.fill();
    c.beginPath();
    c.moveTo(x+.013,0);
    c.quadraticCurveTo(x+.024,span*.55,x-.37,span);
    c.strokeStyle=ivory;
    c.lineWidth=.017;
    c.stroke();
    if (rich) spark(c,x-.37,span,.042,brass);
    c.restore();
  }
  if (age>=0) {
    c.globalAlpha=fade;
    if (heavy) release[shot.hero.id](c,shot.hero,sweep,rich);
    else if (rich) {
      c.rotate(-shot.hand*.68);
      ribbon(c,0,0,.39+sweep*.52,.054,.025,shot.hero.color);
    }
    spark(c,0,0,(heavy ? .42 : .34)*(1-t),ivory);
  }
  c.restore();
}
