// Toy Shelf
const paints = ['#ab75de','#39b887','#fa5b3c','#37abe3','#f7649d','#ffb623'];
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const paint = i => paints[i];
export const ink = () => '#63381f';
export const paper = () => '#fff0ce';
const tau = Math.PI * 2;
let backdrop;

export function oval(c,x,y,a,b,color,angle=0) {
  c.beginPath();
  c.ellipse(x,y,a,b,angle,0,tau);
  c.fillStyle = color;
  c.fill();
}
export function ring(c,x,y,r,color,width) {
  c.beginPath();
  c.arc(x,y,r,0,tau);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
export function gradient(c,y,h,...colors) {
  const g = c.createLinearGradient(0,y,0,y+h);
  colors.forEach((color,i) => g.addColorStop(i/(colors.length-1),color));
  return g;
}
export function star(c,x,y,r,n,color,inner=.45) {
  c.beginPath();
  for (let i=0; i<2*n; i++) {
    const a = i*Math.PI/n, d = i%2 ? r*inner : r;
    c.lineTo(x+Math.sin(a)*d,y-Math.cos(a)*d);
  }
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

function wood(c,w,h,top,base,r) {
  c.fillStyle = gradient(c,0,h,'#e0a064','#ffdda5','#f9cd92','#e5a967');
  c.fillRect(0,0,w,h);
  // Bent fibres around knots, with broken highlights along the growth lines.
  for (let i=0; i<h/3; i++) {
    const y=i*3+Math.sin(i*43)*2;
    const start=w*Math.sin(i*27)*.72;
    c.beginPath();
    for (let x=start; x<w && x<start+w*.94; x+=4) {
      const dy=y-h*.56, dx=x-w*.19;
      const warp=dy*1.6*Math.exp(-dx*dx/2400-dy*dy/340);
      c.lineTo(x,y+warp+3*Math.sin(x/68+y/39)+Math.cos(x/33+i*.1));
    }
    c.strokeStyle=i%3 ? '#a5572320' : '#fff6cf52';
    c.lineWidth=.55+Math.cos(i*12)**2;
    c.stroke();
  }
  for (let i=1;i<5;i++) {
    c.beginPath();
    c.ellipse(w*.19,h*.56+2,i*5,i*1.65,-.04,0,tau);
    c.strokeStyle='#ae642728';
    c.stroke();
  }
  const edge=Math.min(9,w*.018);
  const shelf=base+r*.92;
  c.fillStyle='#61351f';
  c.beginPath(); c.roundRect(edge-3,top-5,w-2*edge+6,shelf-top+10,12); c.fill();
  c.fillStyle=gradient(c,top,shelf-top,'#123d3e','#256661','#478e83');
  c.beginPath(); c.roundRect(edge,top-2,w-2*edge,shelf-top+5,9); c.fill();
  for(let x=edge+w*.165;x<w-edge;x+=w*.165) {
    c.fillStyle='#ffffff17'; c.fillRect(x,top,1,shelf-top);
    c.fillStyle='#162e342b'; c.fillRect(x+1,top,1,shelf-top);
  }
  for(let i=0;i<h*.65;i++) {
    const x=edge+(.5+.5*Math.sin(i*147))*(w-2*edge);
    c.fillStyle=i%3?'#ffffde12':'#122b2e19';
    c.fillRect(x,top+Math.abs(Math.sin(i*17))*(shelf-top),Math.min(w-edge-x,4+i%49),1+i%2);
  }
  c.fillStyle = gradient(c,shelf,25,'#ffedb6','#df9654','#a35a2b','#7b401f52','#75361900');
  c.fillRect(0,shelf,w,25);
  c.fillStyle='#82441e66';
  c.fillRect(0,shelf+2,w,1);
  for (const x of [16,w-16]) {
    oval(c,x,shelf+6,3,3,'#9a562a');
    oval(c,x,shelf+5,2,2,'#ffda8a');
  }
  // Faint chalk stars.
  for (const [x,y,s] of [[.09,.43,.54],[.84,.54,.8],[.91,.51,.32],[.13,.75,.7],[.21,.78,.33]]) {
    star(c,x*w,y*h,r*s*.58,4,'#fff0b770',.28);
  }
}

export function drawBackdrop(scene) {
  const {canvas,ctx,cssW:w,cssH:h,geo,shooterY} = scene;
  if (!w || !h) return;
  const key=[w,h,canvas.width,canvas.height,geo.originY,shooterY].join(':');
  if (backdrop?.key !== key) {
    backdrop=document.createElement('canvas');
    backdrop.key=key;
    backdrop.width=canvas.width;
    backdrop.height=canvas.height;
    const c=backdrop.getContext('2d');
    c.scale(canvas.width/w,canvas.height/h);
    wood(c,w,h,geo.originY,shooterY,geo.r);
    if (geo.originX>7) {
      for(const x of [geo.originX,w-geo.originX]) {
        c.fillStyle='#fff9e970';
        c.fillRect(x-2,geo.originY,4,h);
      }
    }
  }
  ctx.drawImage(backdrop,0,0,w,h);
}
