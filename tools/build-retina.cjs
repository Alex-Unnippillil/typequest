// Optional offline artwork build. See docs/RETINA.md for the exact model
// and encoder versions. No model or image-processing dependency ships in play.
const {mkdtemp,copyFile,readFile,writeFile,unlink,rmdir,mkdir}=require('node:fs/promises');
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const {join,resolve,dirname}=require('node:path');
const {tmpdir}=require('node:os');
const sharp=require('sharp');

const root=resolve(__dirname,'..','assets');
const binary=process.argv[2] && resolve(process.argv[2]);
const output=process.argv[3] ? resolve(process.argv[3]) : root;
const actors=['vanguard','ranger','arcanist'].flatMap(name=>[name,name+'-arts',name+'-spirit']);
const pad=n=>String(n).padStart(2,'0');
const scenery=['01','02',...Array.from({length:31},(_,i)=>pad(3+i*2)+'-'+pad(4+i*2))];
const sheets=[...actors,'stride','heroes','cutins',...scenery];
const relative=id=>scenery.includes(id)?join('scenes',id):id;

async function encode(id,png) {
  const image=sharp(png);
  const {width,height,hasAlpha}=await image.metadata();
  const original=await sharp(join(root,relative(id)+'.webp')).metadata();
  if (width!==original.width*2 || height!==original.height*2 || hasAlpha!==original.hasAlpha)
    throw Error('Mismatched export for '+id);
  let plate;
  if (hasAlpha) {
    // Match the original loader's destination-in matte without a second
    // full-size canvas or a pixel readback on the player's device.
    const {data,info}=await image.raw().toBuffer({resolveWithObject:true});
    if (info.channels!==4) throw Error('Expected RGBA for '+id);
    for (let i=3;i<data.length;i+=4) data[i]=Math.round(data[i]*data[i]/255);
    plate=sharp(data,{raw:info});
  } else {
    // Restore local contrast after neural reconstruction of fine ink.
    plate=image.sharpen({sigma:.85,m1:.14,m2:.60,x1:2,y2:7,y3:7});
  }
  const webp=await plate.webp({quality:hasAlpha?94:91,alphaQuality:100,effort:5,smartSubsample:true}).toBuffer();
  const dest=join(output,relative(id)+'-2x.webp');
  const same=await readFile(dest).then(old=>old.equals(webp),err=>{
    if (err.code!=='ENOENT') throw err;
    return false;
  });
  if (!same) await writeFile(dest,webp);
  console.log(id,width,height,webp.length,same?'unchanged':'written');
}

async function main() {
  if (!binary) throw Error('Usage: node tools/build-retina.cjs <realcugan-ncnn-vulkan> [output folder]');
  const temp=await mkdtemp(join(tmpdir(),'typequest-atlas-'));
  const source=join(temp,'source'),raw=join(temp,'raw');
  await mkdir(source);
  await mkdir(raw);
  await mkdir(join(output,'scenes'),{recursive:true});
  for (const id of sheets) await copyFile(join(root,relative(id)+'.webp'),join(source,id+'.webp'));
  // Keep the 33 pairs and singles intact. The two paintings sharing a
  // sheet retain their six-source-pixel join guard at double resolution.
  const args=['-i',source,'-o',raw,'-f','png','-s','2','-n','-1','-m','models-pro',
    '-t','0','-c','3','-g',process.env.REALCUGAN_GPU || '0','-j','2:1:3'];
  await promisify(execFile)(binary,args,{cwd:dirname(binary),windowsHide:true});
  sharp.cache(false);
  sharp.concurrency(2);
  for (const id of sheets) {
    const png=join(raw,id+'.png');
    await encode(id,png);
    await unlink(png);
    await unlink(join(source,id+'.webp'));
  }
  await rmdir(source);
  await rmdir(raw);
  await rmdir(temp);
}

main().catch(error=>{console.error(error);process.exitCode=1;});
