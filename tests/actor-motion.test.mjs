import test from 'node:test';
import assert from 'node:assert/strict';
import { heroes } from '../heroes.js';
import { partners } from '../team.js';
import { combatMotion, comboDuration } from '../combat.js';
import { keyMove } from '../key-motion.js';
import { assistPose } from '../assist-action.js';
import { actionCels } from '../flourish.js';
import { GuardianTimeline } from '../guardian-stage.js';
import { plant } from '../mantle.js';
import { strikeMs } from '../boss-combat.js';

test('all six leads share their guest clock and the weapon meets the spell on its first frame',()=>{
  const moves=new Set(), guests=new Set();
  for (const lead of heroes) for (const link of partners(lead)) {
    const id=link.ally.id, m=combatMotion();
    m.hit(lead.id,0,false,true,false,{},{link});
    const poseAt=t=>m.sample(lead.id,t*1120,{link,t});
    const states=Array.from({length:101},(_,i)=>poseAt(i/100));
    moves.add(states.map(s=>s.cel).join(','));
    assert.ok(states.every(s=>s.action==='link' && actionCels[lead.id][s.cel]));
    for (const [w,h] of [[320,220],[568,140],[1366,413],[3840,1030]]) {
      const pose=t=>assistPose(id,t,w,h,lead.id);
      const {x,y,height,cel}=pose(.4);
      const [,,,bottom,pivot,tx,ty]=actionCels[id][cel];
      const s=height/(id==='arcanist' ? 319 : 316);
      assert.ok(Math.abs(x+(tx-pivot)*s-.415*w)<1e-6);
      assert.ok(Math.abs(y+(ty-bottom)*s-.415*h)<1e-6);
      const seen=[];
      let prev=pose(0);
      for (let i=0;i<=240;i++) {
        const p=pose(i/240);
        assert.ok(actionCels[id][p.cel]);
        assert.ok(p.y<h*.637 && p.x>.24*w && p.x<.415*w);
        assert.ok(Math.hypot(p.x-prev.x,p.y-prev.y)<.03*height);
        if (p.cel!==seen.at(-1)) seen.push(p.cel);
        prev=p;
      }
      assert.ok(seen.length>=8);
      assert.equal(prev.opacity,0);
      guests.add(seen.join(','));
    }
    // Same scene after a paused cut-in, despite a later key arriving.
    m.hit(lead.id,1480,false,false,false,{},{technique:keyMove(lead.id,'g')});
    const resumed=m.sample(lead.id,1560,{link,t:.4});
    assert.equal(resumed.cel,states[40].cel);
    assert.equal(resumed.body.dx,states[40].body.dx);
    assert.equal(resumed.body.lift,states[40].body.lift);
    assert.equal(resumed.body.celAge,states[40].body.celAge);
    assert.equal(m.contacts[1].technique.char,'g');
  }
  assert.equal(moves.size,6);
  assert.equal(guests.size,6);
});

test('solo finishers take priority without swallowing rapid weapon contacts or leaving a queue',()=>{
  const plans=new Set();
  for (const {id} of heroes) {
    for (const hz of [30,60,120,144,240]) {
      const m=combatMotion();
      m.hit(id,100,false,true,false,{},{overdrive:true});
      m.hit(id,210,false,false,false,{},{combo:{finisher:'active'}});
      const sequence=[];
      for (let age=0;age<comboDuration;age+=1000/hz) {
        const state=m.sample(id,210+age);
        assert.equal(state.action,'combo');
        if (sequence.at(-1)!==state.cel) sequence.push(state.cel);
        const foot=384-state.body.lift*192;
        plant({transform(a,b,c,d,x,y){
          assert.ok(Math.abs(c*foot+x)<1e-6);
          assert.ok(Math.abs(d*foot+y-foot)<1e-6);
        }},{height:192,y:384},id,state);
      }
      plans.add(sequence.join(','));
      for (let n=1;n<=9;n++) {
        const now=210+n*75;
        m.hit(id,now,false,false,false,{},{technique:keyMove(id,'e',n)});
        assert.equal(m.sample(id,now).action,'combo');
        assert.ok(m.contacts.some(c=>c.start===now && c.technique.char==='e'));
      }
      assert.equal(m.contacts.length,4);
      assert.equal(m.sample(id,210+comboDuration).pose,'idle');
    }
  }
  assert.equal(plans.size,3);
});

test('a post-verdict defeat holds a class-specific kneel, a regular guard recovers',()=>{
  const seen=new Set();
  for (const {id} of heroes) {
    const m=combatMotion();
    m.hit(id,0,true,false,false,{},{defeat:true});
    assert.equal(m.sample(id,230).action,'guard');
    const loss=m.sample(id,strikeMs+215);
    assert.equal(loss.pose,'defeat');
    seen.add(loss.cel);
    assert.equal(m.sample(id,strikeMs+1200).pose,'idle');
    m.hit(id,2400,true,false,false,{},{});
    assert.equal(m.sample(id,2400+strikeMs).pose,'idle');
  }
  assert.equal(seen.size,3);
});

test('word recoil promotes a dart, a finisher holds only the local guardian reaction',()=>{
  const track=new GuardianTimeline();
  track.reset(4);
  track.hit(1);
  const small=track.force;
  track.hit(1.02,false,true);
  assert.ok(track.force>small);
  track.hit(1.03,true,false,true);
  const peak=track.damage+.235*(track.span-track.hold);
  track.sample(peak+.001);
  assert.ok(Math.abs(track.t-.235)<1e-6);
  track.hit(peak+.012);
  track.sample(peak+track.hold-.001);
  assert.equal(track.damage,1.03);
  assert.ok(Math.abs(track.t-.235)<1e-6);
  track.sample(peak+track.hold+.04);
  assert.ok(track.t>.235);
  track.sample(1.65);
  assert.equal(track.state,'idle');
});
