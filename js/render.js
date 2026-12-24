import { tile, socket } from './shelf.js';
import { paint, star } from './art.js';

export { socket as drawEmptyCell };

export function drawTile(c,x,y,s,value,scale=1,squash=0) {
  const step=Math.log2(value)-1;
  const color=paint([5,2,4,0,3,1][step%6]);
  c.save();
  c.translate(x+s/2,y+s/2);
  c.scale(scale*(1+squash),scale*(1-squash));
  tile(c,-s/2,-s/2,s,color,value);
  if (value>=128) star(c,0,-s*.34,s*.065,5,'#fff1ba');
  c.restore();
}
