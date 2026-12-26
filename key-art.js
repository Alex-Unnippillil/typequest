import { drawBlade } from './key-blades.js';
import { drawArcana } from './key-arcana.js';
import { drawArrow } from './key-arrows.js';

const weapons={vanguard:drawBlade,arcanist:drawArcana,ranger:drawArrow};

// Called in the projectile's local frame, including on the mirrored rival.
export function drawKeyAttack(c,move,t,r,angle,full) {
  c.save();
  c.rotate(angle);
  const scale=r/20;
  c.scale(scale,scale);
  c.lineCap='round';
  c.lineJoin='round';
  weapons[move.id](c,move,t,full);
  c.restore();
}
