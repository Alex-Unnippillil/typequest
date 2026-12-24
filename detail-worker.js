// Recover local contrast before the browser magnifies a painting. This
// runs on a native-sized crop once, never on animated or UI pixels. A
// luminance-only correction avoids red or blue halos around thin linework.
export function boostEdges(data,width,height,scale) {
  const pitch=width*4;
  const luma=new Uint8Array(width*height);
  const gain=Math.min(.36,Math.max(0,(scale-1)*.38));
  for(let i=0,j=0;i<luma.length;i++,j+=4) {
    luma[i]=(data[j]*54+data[j+1]*183+data[j+2]*19+128)>>8;
  }
  for(let y=1;y<height-1;y++) {
    const stop=(y+1)*width-1;
    for(let i=y*width+1,j=y*pitch+4;i<stop;i++,j+=4) {
      const v=luma[i],n=luma[i-width],s=luma[i+width],w=luma[i-1],e=luma[i+1];
      const high=4*v-n-s-w-e;
      if(Math.abs(high)<6) continue;
      // Limit bright outlines against deep shadows, and suppress
      // amplification of low-amplitude codec noise in the sky.
      const delta=Math.round(Math.max(-21,Math.min(21,high*gain)));
      data[j]+=delta;
      data[j+1]+=delta;
      data[j+2]+=delta;
    }
  }
}

if(typeof WorkerGlobalScope!=='undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage=({data:{crop,scale}})=>{
    try {
      const {width,height}=crop;
      const canvas=new OffscreenCanvas(width,height);
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(crop,0,0);
      const frame=ctx.getImageData(0,0,width,height);
      boostEdges(frame.data,width,height,scale);
      ctx.putImageData(frame,0,0);
      const result=canvas.transferToImageBitmap();
      self.postMessage(result,[result]);
    } catch {
      self.postMessage(null);
    } finally { crop.close(); }
  };
}
