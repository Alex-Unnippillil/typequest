import { drawKeyAttack } from './key-art.js';
import { createPlayer } from './player.js';
import { heroPlacement } from './heroes.js';
import { projectile, signature } from './techniques.js';
import { spellTrails } from './spell-trails.js';
import { splinters, wardSpan } from './ward-light.js';
import { summonTrack, drawSummon } from './summon.js';
import { halo } from './halo.js';
import { clashTrack, interception } from './clash-effects.js';
import { incoming, deflect } from './duel-impact.js';

function layer(id) {
  const canvas=document.createElement('canvas');
  canvas.id=id;
  canvas.setAttribute('aria-hidden','true');
  return canvas;
}

function bolt(c,shot,t,lift,r,light,full,echo=false) {
  const {hero,x,y,endX,endY}=shot;
  const dx=endX-x,dy=endY-y;
  c.save();
  c.translate(x+dx*t,y+(dy-lift*(1-t))*t);
  c.globalAlpha=.8;
  c.drawImage(light,-r*1.5,-r*1.5,r*3,r*3);
  c.globalAlpha=1;
  const angle=Math.atan2(dy+lift*(2*t-1),dx);
  if (shot.technique && !echo) drawKeyAttack(c,shot.technique,t,r,angle,full);
  else projectile(c,hero.id,hero.color,t,r,angle);
  c.restore();
}

// Keep the rival in the same right-facing coordinate system as the player.
// Mirror once on the shared effects canvas, just as CSS mirrors the actor.
export function createRival(motion,fullEffects=()=>true) {
  let actor,ground,player,light,visible=false,prepared=false,variant=0;
  let poseUntil=0;
  const shots=[];
  const spirits=summonTrack();
  const clashes=clashTrack();

  function clear() {
    poseUntil=0;
    clashes.reset();
    spirits.reset();
    shots.length=variant=0;
  }

  function equip(id) {
    if (!id && !visible) return;
    if (!player) {
      ground=layer('rival-ground');
      actor=layer('rival-actor');
      document.getElementById('arena').before(ground,actor);
      player=createPlayer(ground,actor,()=>visible && motion(),fullEffects);
    }
    if (visible && player.hero.id===id) return;
    visible=!!id;
    actor.hidden=ground.hidden=!visible;
    clear();
    if (!visible) {
      light=null;
      // A new Versus round clears the old seat and selects its opponent
      // synchronously. Keep the warmed cels through that handoff.
      queueMicrotask(()=>{ if (!visible) player.releaseSurfaces(); });
      return;
    }
    player.equip(id);
    prepared=motion();
    light=halo(player.hero.color);
  }

  function reset() {
    clear();
    if (!visible) return;
    // createPlayer resets its gesture and contacts on a still frame.
    visible=false;
    player.paint(0);
    visible=true;
  }

  function hit(miss,special,final,rhythm,event={},now=performance.now()) {
    if (!visible || !motion()) return;
    player.hit(miss,special,final,rhythm,event,now);
    const {technique,streak=0,previousStreak=streak-1,space,overdrive=false,ignition,phase=0,magic}=event;
    // A batched score may skip the exact key that summoned the companion.
    // Keep just the newest crossing and let ignition replace the active one.
    const threshold=5+20*Math.floor((streak-5)/20);
    if (fullEffects() && (miss || ignition || threshold>previousStreak)) {
      spirits.hit(player.hero,magic,threshold,ignition,false,overdrive,miss,now/1000);
    }
    if (miss) return;
    const power=final ? 3 : special || (streak>0 && streak%10===0) ? 2 : space ? 1 : 0;
    const cast=special || final;
    const shot={
      hero:player.hero, technique, start:now, duration:final ? 230 : technique?.flight ?? 400, power,
      hand:technique?.hand ?? (streak%2 ? 1 : -1), turn:technique?.turn ?? streak*1.97, hot:overdrive, overdrive, phase, magic,
      signature:cast ? final ? 460 : 790 : 0, variant:cast ? technique?.variant ?? variant++%3 : 0,
    };
    shots.push(shot);
    if (fullEffects()) clashes.fire('right',shot,now,shot.duration);
    if (shots.length>16) shots.shift();
  }

  // Visual-only neighbours of a coalesced strike. The newest strike
  // owns the gesture, clash, summons, recoil and special.
  function release(technique,start,magic) {
    if (!technique || !visible || !motion()) return;
    shots.push({hero:player.hero,technique,start,duration:technique.flight,hand:technique.hand,
      turn:technique.turn,power:0,hot:false,phase:0,signature:0,magic,companion:true});
    if (shots.length>16) shots.shift();
  }

  function reaction(now) {
    let contact;
    for (const shot of shots) if (!shot.companion) contact=incoming(contact,shot,now-shot.start-shot.duration);
    return contact;
  }

  function pose(miss,now) {
    if (!visible || !motion()) return;
    player.hit(miss,!miss,!miss,{energy:1},{defeat:miss},now);
    poseUntil=now+1750;
  }

  function paint(c,now,w,h,rich=true,contact) {
    if (!visible) return;
    if (!motion()) return reset();
    if (!prepared) {
      player.prepare();
      prepared=true;
    }
    if (now>=poseUntil) poseUntil=0;
    player.paint(now,contact);
    if (!shots.length && !spirits.active && !clashes.active && !contact) return;
    const rig=heroPlacement(w,h,player.hero.id);
    const size=rig.height;
    const unit=Math.min(1.45,size/190);
    const full=fullEffects();
    c.save();
    c.translate(w,0);
    c.scale(-1,1);
    if (!full) {
      spirits.reset();
      clashes.reset();
    }
    const spirit=spirits.advance(0,false,now/1000);
    if (spirit) {
      c.save();
      c.translate(0,h*.14);
      drawSummon(c,spirit,w,h*.74,light,false);
      c.restore();
    }
    for (let i=shots.length-1;i>=0;i--) {
      const shot=shots[i];
      const elapsed=Math.max(0,now-shot.start);
      const age=(elapsed-shot.duration)/1000;
      const life=wardSpan(shot);
      if (age>=life && elapsed>=shot.signature) {
        shots.splice(i,1);
        continue;
      }
      const {hand,power,hot}=shot;
      shot.x=rig.originX;
      shot.y=rig.originY;
      shot.endX=w-rig.x-size*.28;
      shot.endY=rig.y-size*(.58-(shot.technique?.target ?? -.045*hand));
      // Local bolts arc up. Incoming ones dip below them without reaching
      // the passage, even when both players choose the same hero.
      shot.lift=-Math.min(size*(shot.technique ? .36+.58*shot.technique.arc : .65+.17*hand),4*Math.max(0,h*.59-Math.max(shot.y,shot.endY)));
      if (shot.magic && elapsed<shot.signature) signature(c,shot,elapsed/shot.signature,w,h);
      const r=(15+power*4+(hot ? 3 : 0))*unit;
      if (age<0) {
        const t=elapsed/shot.duration;
        const path=!shot.intercept ? shot : now<shot.intercept.at ? interception(shot,now,w,h) : null;
        if (full && path) spellTrails(c,path,path.t ?? t,unit);
        if (hot && t<.8) bolt(c,shot,t/.8,.31*size,.68*r,light,false,true);
        if (path) bolt(c,path,path.t ?? t,path.lift,r,light,full && rich);
      } else if (!shot.intercept && age<life) {
        const d=r*(1+age/life)*1.65;
        c.globalAlpha=(1-age/life)**2;
        c.drawImage(light,shot.endX-d,shot.endY-d,d*2,d*2);
        if (full) splinters(c,shot,age,r,hot || power>0);
      }
    }
    c.restore();
    if (full) deflect(c,contact,player.hero,size,rich);
    clashes.paint(c,now,w,h,rich);
  }

  return {
    equip, hit, release, paint, reset, reaction, pose,
    get active() { return poseUntil>0 || shots.length>0 || spirits.active || clashes.active; },
    volley(shot,now) { if (visible && motion()) clashes.fire('left',shot,now,shot.duration*1000); },
    capture(side,id,slot,now,texture) { if (visible && motion()) clashes.capture(side,id,slot,now,texture); },
    charge(active) { if (visible) player.charge(active); },
    entrance(now) { if (visible) player.entrance(now); },
  };
}
