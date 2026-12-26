// Index by the printable character, independent of keyboard layout. The two
// banks line up on a US keyboard. Space has a single, two-handed release.
export const baseKeys="abcdefghijklmnopqrstuvwxyz0123456789"+String.fromCharCode(96)+"-=[]\\;',./ ";
export const shiftedKeys='ABCDEFGHIJKLMNOPQRSTUVWXYZ)!@#$%^&*(~_+{}|:"<>?';

// Cel paths on each hero’s existing 12-drawing combat sheet. Each path has
// its own anticipation, release, follow-through and landing. Times are
// percentages, movement is in hundredths of standing height.
const forms={
  vanguard:[
    [[0,0],[12,1,-4],[25,2,5],[42,3,15,2],[69,10,10],[91,11]], // rising cut
    [[0,9],[13,5,-3,4],[30,6,8,6],[48,7,17],[74,0,8],[94,8]], // dive
    [[0,8],[14,9,-3],[26,10,7],[45,2,16],[71,3,9],[92,11]], // thrust
    [[0,1],[15,4,-1,6],[32,5,5,11],[52,6,13,5],[72,7,10],[91,8,2]], // helm split
    [[0,10],[14,0,-3],[28,1,2],[48,2,11],[70,10,5],[92,11]], // sweep
    [[0,9],[15,2,4,3],[31,3,10,8],[48,6,15,6],[69,7,13],[91,11]] // cross
  ],
  arcanist:[
    [[0,0],[12,1,-2],[27,2,1,6],[43,3,5,12],[70,4,2,8],[93,11]], // star lift
    [[0,10],[14,5,-2,5],[29,6,5,8],[46,7,12,4],[72,8,6],[93,9]], // staff strike
    [[0,1],[11,9,-3,3],[25,3,1,9],[46,2,8,6],[74,10,4,2],[92,11]], // palm
    [[0,4],[14,5,1,8],[30,6,6,15],[52,7,10,9],[73,10,6,3],[94,9]], // comet
    [[0,9],[16,10,-4,4],[34,2,-2,7],[49,3,4,9],[75,9,6,4],[94,11]], // ward
    [[0,2],[15,3,-2,6],[32,4,2,11],[49,6,8,10],[68,7,10,5],[91,11]] // helix
  ],
  ranger:[
    [[0,0],[12,1,-2],[24,2,2],[41,3,6,2],[66,10,-4],[92,11]], // high draw
    [[0,9],[14,4,3,6],[29,5,1,10],[46,6,-6,7],[71,7,-11],[93,8]], // backstep
    [[0,8],[13,0,-3],[26,1,1],[44,2,9],[67,9,2],[92,10,-2]], // low shot
    [[0,1],[13,4,3,7],[29,5,6,13],[46,6,-3,10],[72,8,-9,2],[91,9,-4]], // hawk dive
    [[0,10],[15,9,-3],[27,8,-5],[45,9,2],[70,2,4],[92,11]], // slip
    [[0,1],[13,2,3],[27,3,7,4],[42,10,-4],[62,2,1],[86,9,-5],[96,11]] // double loose
  ]
};

// Tune letters to the weapon motif. The two rows of numbers following Z
// select forms for digits, punctuation and the word boundary respectively.
const paths={
  vanguard:'04125302131452032540145235'+'4132505123'+'240513451025',
  arcanist:'35214053102430142310525413'+'1053425014'+'452301203415',
  ranger:  '54230142003125235142013425'+'3502413210'+'423501152035'
};
const arcScale={vanguard:.72,arcanist:1.28,ranger:.33};
const banks=new Map();
// Each release can start in five guards and resolve to four stances.
// Cycle through opposing combinations first. Exclude a guard that would
// just hold the adjacent drawing. Both hands share the same cel sequence.
function choreography(id,path,ordinal) {
  const steps=forms[id][path].map(step=>step.slice());
  const guards=[steps[0][1],0,9,10,8,11,1];
  const rests=[steps.at(-1)[1],11,8,9,10,0];
  steps[0][1]=[...new Set(guards)].filter(c=>c!==steps[1][1])[ordinal%5];
  steps.at(-1)[1]=[...new Set(rests)].filter(c=>c!==steps.at(-2)[1])[ordinal%4];
  return steps;
}

function build(id,char,index,shift,hand,path,steps) {
  const base=baseKeys[index];
  // Different pitches in each register. Shift changes both the gesture
  // and its trajectory. Repeated letters alternate the trailing edge.
  const pitch=(index*17%48+.5)/48;
  const reach=.8+pitch*.31+(shift ? .09 : 0);
  const apex=shift ? 2.3 : .7;
  const cadence=(index*7%11-5)*.014;
  const track=steps.map(([beat,cel,dx=0,lift=0])=>{
    const step=Math.sin(Math.PI*beat/100);
    return [beat+cadence*step*40,cel,dx*reach+hand*step,lift*reach+apex*step];
  });
  return {
    id,char,index,base,hand,shift,track,variant:path%3,
    style:base===' ' ? 'draw' : ['rise','drive','draw'][path%3],
    angle:hand*(pitch-.5)*.66+(shift ? -.11 : 0),
    turn:(index+1)*2.4+(shift ? Math.PI : 0),
    arc:arcScale[id]*(.25+.33*pitch+(shift ? .13 : 0)),
    target:((index*13%48)/47-.5)*.21*hand,
    tempo:1+cadence+(shift ? .09 : 0),
    flight:350+Math.round(78*pitch)+(shift ? 34 : 0)
  };
}
for (const id of Object.keys(forms)) {
  const bank=new Map(), counts=Array(6).fill(0);
  for (const keys of [baseKeys,shiftedKeys]) {
    for (const [index,char] of [...keys].entries()) {
      const shift=keys===shiftedKeys;
      const path=(Number(paths[id][index])+(shift ? 3 : 0))%6;
      const steps=choreography(id,path,counts[path]++);
      bank.set(char,[-1,1].map(hand=>build(id,char,index,shift,hand,path,steps)));
    }
  }
  banks.set(id,bank);
}

// The same passage position is available on both screens. No new network
// payload, key logging, or per-stroke choreography allocation.
export function keyMove(id,char,beat=1) {
  return banks.get(id)?.get(char)?.[beat&1];
}
