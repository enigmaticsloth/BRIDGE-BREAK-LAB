"use strict";
globalThis.BridgeSunlight=(()=>{
  // Warm cloud pigment sampled from the clear portion of the painted sky.
  // This low-frequency opacity map projects soft shadows without reading a file:// canvas.
  const cols=64,rows=14;
  const cover=Uint8Array.from(atob("////////////////5KaGqo9wnX15gq7//////wAAAAAAHwAAAAAADQQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////b//////8BwgryPTGeClJTF//////8AAAAAVZhiHwAAEi0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////9LF5P////+dNobXoTotgryu4P//////GwAABNf/+6Y/DS1MAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////KqqsD/////jw1527xIBIvt0vv//////zoAAFn/////mExDUQAAAAAAAAAAKFkfAAAAAAAAAAAAAAAAMf///+SqfZ3A6f///30ASKGmVQCd/+3///////9rCQCG//////uhUS0AAAAAAAAAAF63nYtIFh8AAAAAAAAAEn3//9dwVUyLxfb///9ZAAAxUUwSpv//////////xZ1Vof//////+14AAAAAAAAxAABrzu3/xZiPEgAAAAAAAFnF///ODQQNXqby///FGwAAAAAoNqr/////////////ydL///////99AAAAAAAxcDESYrf/////6TYAAAAAAFm3/////wAAABZVvP//lAAAAAAADWez7fv/////////////////////oTEbAAAAOmdZYoau//////ZDAAAAACTF//////8WAAAAAFGzzmsAAAAAAACd0u3//////////////////////65iWQAAADZRa7fJzv////+3Px8EAABw////////PwAAAAAAH0w2AAAAAAAEzv////////////////////////+YeX0kACRRWXDg9vL////pXj99cExexf///////z8AAAAAAAAAAAAAAAAAFvv////////////////////////2eY+LP0NnnZR51/b2////vB8/yeTX5P//////yYsJAAAAAAAAAAASAAAAAB//////////////////////////5IvJoVGGs/vgi7PJ1////7MoWe3//////////0MJAAAAAAAAAAAAWVESAAAJ2//////////////////////////X/7xr0vb//5SLi677//+8Yov7//////////8AAAAAAAAAAAAAAJizdAAAAKH////////////////////////////Shv////+UcGKU////xaHA//////////8="),v=>v.charCodeAt(0));
  const width=590,height=150,left=-55,top=30;
  function density(x,y){
    // Project from a light source high on the right. Successive valley depths see
    // different cloud rows. Mirror the sampled margins outside the open sky.
    const u=(x+36+(y-65)*.24-117)/256;
    const mirrored=1-Math.abs(((u%2+2)%2)-1);
    const cx=mirrored*(cols-1),cy=Math.max(0,Math.min(rows-1,(176-y)*.084));
    const i=Math.floor(cx),j=Math.floor(cy),fx=cx-i,fy=cy-j;
    const a=cover[j*cols+i]*(1-fx)+cover[j*cols+Math.min(cols-1,i+1)]*fx;
    const b=cover[Math.min(rows-1,j+1)*cols+i]*(1-fx)+cover[Math.min(rows-1,j+1)*cols+Math.min(cols-1,i+1)]*fx;
    return (a*(1-fy)+b*fy)/255;
  }
  const shadow=document.createElement("canvas");shadow.width=width;shadow.height=height;
  const ctx=shadow.getContext("2d"),pixels=ctx.createImageData(width,height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4,coverage=density(left+x,top+y);
    pixels.data[i]=61;pixels.data[i+1]=66;pixels.data[i+2]=112;
    pixels.data[i+3]=Math.round(coverage*84*Math.min(1,y/37));
  }
  ctx.putImageData(pixels,0,0);
  function lightAt(t){
    const u=t/61%1,v=(u+.5)%1;
    const pass=p=>({dx:(p-.5)*52,weight:(1-Math.cos(Math.PI*2*p))*.5});
    return [pass(u),pass(v)];
  }
  function shadowAt(x,y,light){
    let sum=0;
    for(const l of light)sum+=density(x-l.dx*1.32,y)*l.weight;
    return sum;
  }
  function paint(c,light){
    c.clearRect(0,0,480,180);
    for(const l of light){
      c.globalAlpha=l.weight;c.drawImage(shadow,left+l.dx*1.32,top,width,height);
    }
    c.globalAlpha=1;
  }
  return {lightAt,shadowAt,paint};
})();
