/** Capture the actual in-game opening. No pre-rendered video is used in play. */
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { inChrome } from './chrome.mjs'

const python=process.platform==='win32'?'.venv/Scripts/python.exe':'.venv/bin/python'
const ffmpeg=process.env.FFMPEG??execFileSync(python,['-c','import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())'],{encoding:'utf8',windowsHide:true}).trim()
const master=existsSync('.work/intro.wav')?'.work/intro.wav':'public/audio/intro.ogg'
const draft=process.argv.includes('--draft')
const stills=process.argv.includes('--stills')
const output=draft?'.work/opening.mp4':'release/Cold Start - Hook 4K.mp4'
const width=draft?1280:1920,height=draft?720:1080,scale=draft?1:2
const subframes=draft?3:6
const frames=300
await mkdir('release',{recursive:true})
const color=['-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart']
function encode(args){
  const child=spawn(ffmpeg,['-hide_banner','-loglevel','error','-y',...args],{stdio:['pipe','ignore','inherit'],windowsHide:true})
  const done=once(child,'close').then(([code])=>{
    if(code!==0)throw Error('FFmpeg exited with code '+code)
  })
  // Pipe errors can also signal a rejected input. Surface the process status.
  let failure
  child.stdin.on('error',e=>failure=e)
  done.catch(e=>failure=e)
  return {
    async frame(bytes){
      if(failure)throw failure
      if(!child.stdin.write(bytes))await Promise.race([once(child.stdin,'drain'),done])
    },
    finish(){child.stdin.end();return done}
  }
}
async function downscale(){
  const job=encode(['-i',output,'-vf','scale=1920:1080:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt709',
    '-c:v','libx264','-preset','slow','-crf','14','-threads','6',...color,'-c:a','copy','release/Cold Start - Hook 1080p.mp4'])
  await job.finish()
}

await inChrome(async page=>{
  await page.evaluate(async scale=>{
    const { Exposure }=await import('/src/exposure.ts')
    window.exposure=new Exposure(game,scale)
  },scale)
  const encoder=stills?null:encode(['-f','image2pipe','-c:v',draft?'mjpeg':'png','-framerate','60','-i','pipe:0',
    '-i',master,'-map','0:v','-map','1:a','-t','5','-vf','scale=out_color_matrix=bt709:out_range=tv',
    '-c:v','libx264','-threads','6','-preset',draft?'veryfast':'slow','-crf',draft?'16':'14',
    ...color,'-c:a','aac','-b:a','288k','-ar','48000',
    '-metadata','title=ASTRA • Cold Start','-metadata','comment=Flight deck 07 • In-engine opening',output])
  const start=Date.now()
  try{
    const indices=stills?[20,36,89,118,182,239,253,254,265,280,299]:Array.from({length:frames},(_,i)=>i)
    for(const i of indices){
      const encoded=await page.evaluate(([i,n,fast])=>{
        const canvas=exposure.film(i,n)
        const gl=game.stage.renderer.getContext()
        if(gl.getError()!==0)throw Error('WebGL error at frame '+i)
        const data=canvas.toDataURL(fast?'image/jpeg':'image/png',.96)
        return data.slice(data.indexOf(',')+1)
      },[i,subframes,draft])
      const bytes=Buffer.from(encoded,'base64')
      if(stills||[36,89,182,253,265,299].includes(i))await writeFile('.work/hook-'+i+'.'+(draft?'jpg':'png'),bytes)
      if(encoder)await encoder.frame(bytes)
      if(i%30===29||stills)console.log('Frame',i+1,Math.round((Date.now()-start)/100)/10,'s')
    }
  }finally{if(encoder)await encoder.finish()}
},{width,height,mode:'capture'})
if(!draft&&!stills)await downscale()
if(!stills)console.log('Opening clip ready',output)
