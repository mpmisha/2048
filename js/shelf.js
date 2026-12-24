import { drawBackdrop, gradient, oval, star, paper, ink } from './art.js';

export function plate(c,x,y,w,h,r,color) {
  c.beginPath();
  c.roundRect(x,y,w,h,r);
  c.fillStyle=color;
  c.fill();
}

// Keep stationary woodwork off the animation path.
export function shelf(scene,top,bottom,side) {
  const {canvas,ctx,boardX:x,boardY:y,dpr}=scene;
  const w=canvas.width/dpr, h=canvas.height/dpr;
  const key=[canvas.width,canvas.height,dpr,top,bottom,x,y,side].join('/');
  if (scene.shelfKey!==key) {
    const layer=document.createElement('canvas');
    layer.width=canvas.width;
    layer.height=canvas.height;
    const g=layer.getContext('2d');
    g.scale(dpr,dpr);
    drawBackdrop({canvas,ctx:g,cssW:w,cssH:h,geo:{originY:top,originX:0,r:20},shooterY:bottom-18.4});
    // A routed maple frame with a dark inner lip and brass pins.
    const r=side*.05;
    plate(g,x-10,y-6,side+20,side+21,r+9,'#09252290');
    plate(g,x-10,y-10,side+20,side+22,r+9,ink());
    plate(g,x-8,y-8,side+16,side+16,r+7,gradient(g,y-8,side+16,'#ffedbb','#dda15e','#fbd593','#bc7339'));
    plate(g,x-3,y-3,side+6,side+6,r+3,'#753e21');
    plate(g,x-1,y-1,side+2,side+2,r+1,gradient(g,y,side,'#103436','#245850'));
    for (const a of [x+6,x+side-6]) for (const b of [y-5.5,y+side+5.5]) {
      oval(g,a,b,2,2,'#8b4d22');
      oval(g,a,b-.6,1.3,1.3,'#ffe9a4');
    }
    // Chalk sparkles and small broken flourishes in the free margins.
    for (const [start,end] of [[top,y-12],[y+side+16,bottom]]) {
      if (end-start<48) continue;
      const cy=(start+end)/2;
      for (const sign of [-1,1]) {
        star(g,w/2+sign*29,cy+3,5,4,'#fff3bcaa');
        for (let i=0;i<7;i++) oval(g,w/2+sign*(43+9*i),cy+4-i*i*.17,3,1,'#fff6ce76',-sign*i*.05);
      }
      star(g,w/2,cy,13,5,'#ffdf8ad9',.53);
    }
    scene.shelfLayer=layer;
    scene.shelfKey=key;
  }
  ctx.drawImage(scene.shelfLayer,0,0,w,h);
}

export function socket(c,x,y,s) {
  plate(c,x,y+s*.02,s,s,s*.17,'#78b6a778');
  plate(c,x,y,s,s,s*.17,'#09292a');
  plate(c,x+s*.015,y+s*.048,s*.97,s*.94,s*.15,'#17413f');
}

// Unit-square painted toy. The optional image callback paints under the lacquer.
export function tile(c,x,y,s,color,label,image) {
  c.save();
  c.translate(x,y);
  c.scale(s/100,s/100);
  plate(c,0,2,100,99,17,'#061e20aa');
  plate(c,0,0,100,99,17,'#582e1a');
  plate(c,1.7,1.5,96.6,95,15,color);
  c.fillStyle='#58260e66';
  c.fill();
  plate(c,1.7,1.5,96.6,88,15,color);
  c.save();
  c.clip();
  image?.(c);
  c.fillStyle=gradient(c,0,90,'#fff7c956','#fff8ed04','#722d051a');
  c.fillRect(0,0,100,90);
  for(let i=0;i<17;i++) {
    const v=6+i*5;
    c.beginPath();
    c.moveTo(0,v);
    c.bezierCurveTo(30,v+Math.sin(i*.45)*8,60,v-6,105,v+3);
    c.strokeStyle=i%3?'#fff8db26':'#72351419';
    c.lineWidth=.85;
    c.stroke();
  }
  c.restore();
  c.strokeStyle='#fff2bd98';
  c.lineWidth=1.7;
  c.beginPath(); c.roundRect(4,4,92,83,13); c.stroke();
  oval(c,16,10,7,2.3,'#fff9dfae',-.25);
  if (label) {
    const n=String(label);
    c.font=`900 ${Math.min(54,126/n.length)}px ui-rounded, system-ui`;
    c.textAlign='center';
    c.textBaseline='middle';
    c.lineJoin='round';
    c.lineWidth=4;
    c.strokeStyle='#60341cc9';
    c.strokeText(n,50,48,84);
    c.fillStyle=paper();
    c.fillText(n,50,47,84);
  }
  c.restore();
}
