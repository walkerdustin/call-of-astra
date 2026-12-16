import { K, H, TAU, PI, mat, paint, cast, emit, rubber, shade, steel, zinc, orange, yellow, gap, black, white, dice } from './lib.mjs'

const rand = dice(408)
const tire=rubber(0x1d2121)
const brass=mat(0xe4ac52,.35,.64)
export const red=paint(0xbf3520)
export const ivory=paint(0xbbbeb9)
export const blue=paint(0x3e5e6f)
export const iron=paint(0x39464e)
export const graphite=paint(0x252f35)
export const mint=emit(0xc9f7ff,4.6), amb=emit(0xff5115,5)
export const frost=mat(0xe6eced,.9,0,K.concrete,.24)

export function pipe(b,base,len,r,metal=steel,rot,segments=12) {
  b.at(base,rot,()=>{
    b.tube(metal,[0,0,0],r,len,undefined,segments)
    const n=Math.max(Math.floor(len/3),1)
    for(let i=0;i<=n;i++) {
      const y=(i/n-.5)*(len-.1)
      b.tube(black,[0,y,0],r*1.16,.104,undefined,segments)
      b.tube(zinc,[0,y,0],r*1.19,.067,undefined,segments)
    }
  })
}
export function bumper(b,x,z,h=.96) {
  b.tube(iron,[x,.036,z],.18,.072,undefined,8)
  b.tube(yellow,[x,h/2,z],.09,h,undefined,12)
  for(const p of [.05,.54,.79])b.tube(black,[x,h*p,z],.093,.125,undefined,12)
  b.tube(white,[x,h-.056,z],.092,.036,undefined,12)
  b.tube(black,[x,h+.01,z],.087,.025,undefined,12,.072)
}
export function rail(b,x,y,z,width,color=yellow,height=1.12,parts=Math.ceil(width/1.6)) {
  const post=paint(0x626e74)
  for(let i=0;i<=parts;i++){
    const u=x-width/2+i*width/parts
    b.box(post,[u,y+height/2,z],[.049,height,.056])
    b.box(iron,[u,y+.1,z],[.08,.22,.076])
    b.box(steel,[u,y+.024,z],[.17,.048,.17])
  }
  b.box(post,[x,y+.078,z],[width,.135,.039])
  for(const s of [.46,.73])b.rod(s>.5?post:steel,[x-width/2,y+height*s,z],[x+width/2,y+height*s,z],.017,7)
  b.rod(color,[x-width/2-.035,y+height,z],[x+width/2+.035,y+height,z],.036,10)
}
export function fluorescent(b,pos,w=1.6,rot=[0,0,0],warm=false,power=2,beam=true) {
  b.at(pos,rot,()=>{
    b.box(black,[0,0,-.074],[w+.17,.197,.16],.016)
    b.box(steel,[0,0,.009],[w+.011,.124,.026])
    b.box(warm ? emit(0xffc089,4.6) : mint,[0,0,.034],[w,.08,.033])
    for(const s of [-1,1])b.box(iron,[s*(w*.5-.024),0,.041],[.06,.165,.075])
    if(beam)b.light([0,-.16,.35],warm?0xffb875:0xb1e5ff,power,4.8,Math.min(.6,w*.34))
  })
}
export function container(b,base,w=1.42,h=.83,d=.93,m=blue,yaw=0,collides=true) {
  const x=w/2,y=h/2,z=d/2
  b.at(base,[0,yaw,0],()=>{
    if(collides)b.solid([0,y,0],w,h,d)
    b.slab(shade(m,.77),[0,y,0],[w-.077,h-.064,d-.092],.047,undefined,.31)
    b.box(gap,[0,h-.172,0],[w-.054,.041,d-.054],.014)
    b.box(m,[0,h-.092,0],[w-.029,.135,d-.029],.022)
    b.slab(m,[0,h-.016,0],[w-.24,.034,d-.2],.013)
    const count=Math.floor(w/.33)
    for(let i=0;i<count;i++){
      const xx=-x+.26+(w-.52)*i/Math.max(1,count-1)
      b.box(shade(m,.89),[xx,h+.007,0],[.083,.022,d-.29],.01)
    }
    for(const s of [-1,1]){
      b.box(black,[s*(x-.113),.04,0],[.20,.08,d-.106],.021)
      b.box(steel,[s*(x-.046),h-.042,0],[.071,.058,d-.065],.015)
      b.box(shade(m,1.16),[0,y-.06,s*(z-.033)],[w-.132,h-.29,.046],.02)
      for(const f of [-1,1]) {
        const a=s*(x-.075), c=f*(z-.075)
        b.box(m,[a,y,c],[.158,h-.018,.153],.024)
        b.box(black,[a,.082,c],[.177,.135,.171],.016)
        b.box(black,[a,h-.088,c],[.177,.195,.178],.02)
        b.tube(zinc,[a,h-.115,f*(z+.014)],.026,.009,[H,0,0],8)
        b.box(steel,[a,h-.043,f*(z+.016)],[.083,.023,.011])
        const xx=s*(x-.201)
        b.box(iron,[xx,h-.19,f*(z-.002)],[.112,.233,.057],.014)
        b.box(zinc,[xx,h-.191,f*(z+.025)],[.082,.141,.029],.009)
        b.box(black,[xx,h-.205,f*(z+.041)],[.071,.05,.01])
        b.box(steel,[xx,h-.245,f*(z+.044)],[.076,.016,.018])
      }
      b.box(gap,[s*(x-.027),y-.034,0],[.055,h*.445,d*.46],.017)
      b.box(iron,[s*(x-.012),y+.034,0],[.069,.093,d*.36],.021)
      for(const t of [-1,1])b.box(m,[s*(x-.027),y,t*(z-.213)],[.053,h-.164,.098],.017)
      b.at([0,y-.055,s*z],[0,s<0?PI:0,0],()=>{
        b.box(shade(m,.76),[0,0,0],[w-.49,h-.393,.035],.015)
        b.box(black,[0,.034,.023],[w*.42,.067,.026],.013)
        b.box(steel,[0,.02,.038],[w*.31,.029,.026],.007)
        if(w>1.08)b.label('case',[-w*.138,-.103,.021],[.277,.112],undefined,.57)
        b.label('stripe',[w*.21,h*.37,.01],[.229,.045],undefined,.44,0,0xffbb27)
        if(w>1.6)b.label('rack',[.29,-.111,.022],[.28,.101],undefined,.63)
        for(const t of [-1,1])b.tube(black,[t*(x-.27),-.1,.02],.023,.01,[H,0,0],6)
      })
    }
  })
}
export function hauler(b,x,z,yaw=0,body=iron) {
  b.at([x,0,z],[0,yaw,0],()=>{
    const w=2.04,h=1.69,d=1.51
    b.solid([0,h/2,0],w,h,d)
    b.slab(body,[0,.85,0],[w-.04,h-.14,d-.036],.04)
    for(const s of [-1,1]) {
      for(const y of [.091,1.62]){
        b.box(shade(body,.73),[0,y,s*d/2],[w,.175,.094],.013)
        b.box(shade(body,.73),[s*w/2,y,0],[.094,.175,d+.008],.013)
      }
      b.at([0,0,s*d/2],[0,s<0?PI:0,0],()=>{
        for(let i=-5;i<=5;i++){
          b.box(shade(body,.85+rand()*.16),[i*.157,.858,0],[.103,1.39,.075],.017)
        }
        b.box(shade(body,1.1),[0,.93,.041],[1.466,.45,.041])
        b.label('rack',[0,.93,.065],[1.008,.335],undefined,.65)
        b.label('warning',[.54,.425,.046],[.218,.16])
      })
      for(let i=-3;i<=3;i++)b.box(shade(body,.88),[s*w/2,.84,i*.189],[.079,1.386,.113],.012)
      for(const t of [-1,1]) {
        b.box(shade(body,.67),[s*w/2,.85,t*d/2],[.163,h,.143],.014)
        for(const y of [.111,h-.086])b.box(steel,[s*w/2,y,t*d/2],[.195,.191,.167],.013)
        b.box(orange,[s*(w/2-.158),.83,t*(d/2+.049)],[.069,1.416,.033])
        b.box(black,[s*(w/2-.158),1.142,t*(d/2+.069)],[.118,.22,.052])
        b.box(zinc,[s*(w/2-.158),1.132,t*(d/2+.094)],[.06,.143,.03])
      }
    }
  })
}
export function barricade(b,pos,len=3.38,yaw=0,m=orange) {
  b.at(pos,[0,yaw,0],()=>{
    b.solid([0,.508,0],len,1.016,.724)
    const concrete=cast(0x9ca1a1)
    b.slab(concrete,[0,.13,0],[len,.234,.79],.033)
    b.prism(concrete,[0,0,0],[[-.367,.21],[-.182,.67],[-.182,1.03],[.182,1.03],[.182,.67],[.367,.21]],len-.054,.019,[0,H,0])
    for(const t of [-1,1]){
      b.at([0,0,0],[0,t>0?0:PI,0],()=>{
        b.slab(m,[0,.852,.203],[len-.032,.326,.032],.006)
        b.label('hazard',[0,.853,.221],[len-.128,.209],undefined,.83,0,0x231e1b)
        b.label('run',[0,.463,.296],[1,.151],[-.379,0,0],.85,0,0x343537)
        for(const s of [-1,1]){
          b.box(black,[s*(len/2-.16),.866,.229],[.14,.28,.033])
          b.box(emit(0xff530f,1.7),[s*(len/2-.16),.86,.249],[.074,.167,.012])
          b.box(gap,[s*.72,.087,.397],[.311,.152,.009])
        }
      })
    }
  })
}
export function canister(b,x,z,m=red) {
  b.tube(black,[x,.06,z],.325,.12,undefined,24)
  b.tube(m,[x,.552,z],.312,1.014,undefined,24)
  for(const y of [.124,.444,.856,1.054])b.tube(y>.9?black:shade(m,.82),[x,y,z],.325,.042,undefined,24)
  b.tube(white,[x,.739,z],.314,.154,undefined,24)
  b.tube(steel,[x-.118,1.078,z],.07,.043,undefined,16)
  b.tube(black,[x-.118,1.104,z],.048,.013,undefined,8)
  b.solid([x,.54,z],.626,1.08,.626)
}
export function cone(b,x,z,s=1) {
  b.at([x,0,z],[0,rand()*TAU,0],()=>{
    b.box(tire,[0,.034,0],[.42,.061,.42],.024)
    b.tube(orange,[0,.364,0],.159,.61,undefined,18,.036)
    for(const y of [.31,.482]){
      const r=.159-(y-.059)*.202+.012
      b.tube(white,[0,y,0],r,.089,undefined,18,r-.018)
    }
    b.tube(gap,[0,.672,0],.026,.005)
  },[s,s,s])
}
export function hose(b,points,m=gap,r=.037) {
  b.curve(m,points,r,points.length*5,8)
  for(const p of [points[0],points.at(-1)])b.sphere(black,p,r*1.16,undefined,8,5)
}
export function vent(b,x,y,z,size=1.0,rot) {
  b.at([x,y,z],rot,()=>{
    b.tube(iron,[0,0,0],1.044,.13,[H,0,0],36)
    b.tube(gap,[0,0,.068],.968,.017,[H,0,0],36)
    b.torus(steel,[0,0,.077],.974,.043,undefined,40)
    const fan='fan'+b.parts.size
    b.node(fan,[0,0,.111])
    b.node(fan+'Axis',[0,0,1.111])
    b.piece(fan,()=>{
      for(let i=0;i<10;i++)b.at([0,0,.111],[0,0,TAU*i/10],()=>{
        b.prism(shade(steel,1.23),[0,0,0],[[-.06,.125],[.136,.16],[.347,.814],[.255,.892],[-.021,.914],[-.121,.72]],.033,0,[0,.14,0])
        b.box(i%3===0?yellow:zinc,[.081,.811,.02],[.266,.034,.008],0,[0,.14,-.045])
      })
    })
    for(let i=0;i<5;i++) {
      const a=i*PI/5
      b.rod(black,[-.983*Math.cos(a),-.983*Math.sin(a),.189],[.983*Math.cos(a),.983*Math.sin(a),.189],.024,6)
    }
    b.tube(black,[0,0,.174],.226,.19,[H,0,0],20,.201)
    b.tube(steel,[0,0,.273],.132,.019,[H,0,0],12)
    for(let i=0;i<4;i++)b.torus(iron,[0,0,.207],.34+i*.168,.013,undefined,28,5)
  },[size,size,size])
}
export function terminal(b,pos,yaw=0) {
  b.at(pos,[0,yaw,0],()=>{
    b.solid([0,.56,0],1.71,1.12,.71)
    b.slab(iron,[0,.555,0],[1.615,1.052,.665],.048)
    b.box(black,[0,.163,0],[1.662,.284,.696],.034)
    b.box(steel,[0,1.08,0],[1.79,.085,.775],.022)
    for(const s of [-1,1]) {
      const x=s*.4
      b.box(black,[x,1.367,-.211],[.112,.54,.079])
      b.box(black,[x,1.604,-.18],[.79,.509,.097],.022,[-.12,0,0])
      if(s>0)b.plane(mat(0xffffff,.2,.1,K.telemetry,0),[x,1.61,-.125],[.73,.411],[-.12,0,0])
      else b.label('terminal',[x,1.61,-.125],[.73,.411],[-.12,0,0],0,1.6)
      b.box(black,[x,1.154,.159],[.59,.055,.223],.016,[.11,0,0])
      for(let j=0;j<3;j++)b.box(steel,[x,1.183,.111+j*.046],[.499,.016,.029],0,[.11,0,0])
      b.box(graphite,[x,.68,.333],[.634,.594,.031],.011)
      b.box(steel,[x,.903,.356],[.213,.025,.05])
      for(let i=0;i<5;i++)b.box(gap,[x,.479+i*.049,.35],[.491,.019,.018])
      b.box(s>0?amb:mint,[x+.235,.88,.36],[.053,.015,.013])
    }
    b.light([0,1.62,.21],0x41ceff,.54,1.7)
    b.label('battery',[-.414,.819,.352],[.23,.104])
  })
}
export function ladder(b,x,y,z,h) {
  for(const s of [-1,1]) {
    b.box(yellow,[x+s*.398,y+h/2,z],[.062,h,.095])
    for(let i=.36;i<h;i+=1.38)b.box(iron,[x+s*.398,y+i,z-.15],[.071,.14,.266])
  }
  for(let i=.317;i<h-.2;i+=.337)b.rod(zinc,[x-.396,y+i,z],[x+.396,y+i,z],.026,8)
}
export function gate(b,w,h,id='way',roll=false) {
  const x=w*.5
  b.slab(gap,[0,h*.5,.014],[w+.277,h+.09,.117],.02)
  const panels=roll?Math.ceil(h/.18):6
  for(let i=0;i<panels;i++){
    const hh=(h-.141)/panels
    b.slab(i%2?iron:shade(iron,1.09),[0,.052+hh*(i+.5),.103],[w,hh-.01,.109],.01,undefined,.39)
    if(!roll)for(const s of [-1,1])b.box(graphite,[s*x*.55,.061+hh*(i+.5),.169],[x*.74,hh*.44,.027],.012)
  }
  if(!roll){
    b.box(black,[0,h*.5,.161],[.125,h,.138])
    for(const s of [-1,1]) {
      b.box(steel,[s*.086,h*.5,.192],[.042,h,.069])
      b.box(orange,[s*x*.68,h*.421,.187],[x*.63,.108,.029])
      b.box(black,[s*(x-.48),h*.63,.197],[.47,.245,.065],.022)
      b.box(emit(0x7daeba,.4),[s*(x-.48),h*.63,.23],[.386,.15,.016])
    }
    b.label('hazard',[0,.232,.235],[w-.347,.148],undefined,.69,0,0xe68c23)
  } else b.label('symbol',[0,h*.53,.163],[h*.47,h*.37],undefined,.79,0,0x9aaab0)
  for(const s of [-1,1]){
    b.slab(iron,[s*(x+.088),h*.5,.2],[.284,h+.202,.388],.03)
    b.box(zinc,[s*(x-.014),h*.5,.38],[.038,h,.093])
    b.box(yellow,[s*(x+.093),.54,.414],[.207,1.05,.058],.014)
    b.box(gap,[s*(x+.107),1.65,.404],[.169,.683,.084])
    b.box(amb,[s*(x+.107),1.71,.451],[.034,.444,.015])
    b.solid([s*x,h*.5,.166],.42,h,.48)
  }
  b.slab(black,[0,h+.179,.19],[w+.611,.376,.43],.021)
  if(id) b.label(id,[0,h+.184,.412],[Math.min(2.431,w*.92),.277],undefined,.22,.65)
  fluorescent(b,[0,h+.47,.416],w*.68,[.71,0,0],false,1.6)
}
export function corrugated(b,pos,w,h,m=graphite) {
  b.slab(m,pos,[w,h,.17],0,undefined,.457)
  const n=Math.ceil(w/.207)
  for(let i=0;i<n;i++)b.box(shade(m,1.082),[pos[0]-w/2+(i+.5)*w/n,pos[1],pos[2]+.072],[.053,h,.091])
}
export function winch(b,x,y,z){
  b.at([x,y,z],undefined,()=>{
    b.box(iron,[0,.04,0],[1.25,.276,1.15],.048)
    b.box(yellow,[0,-.24,0],[1.08,.379,.798],.033)
    b.label('hazard',[0,-.24,.404],[.954,.247],undefined,.34,0,0x141819)
    for(const s of [-1,1]) {
      b.tube(black,[s*.385,-.378,0],.154,.859,[H,0,0],12)
      for(const t of [-1,1])b.rod(gap,[s*.397,-.347,t*.154],[s*.142,-1.718,t*.092],.022,6)
    }
    b.box(yellow,[0,-1.745,0],[.483,.471,.289],.069)
    b.label('hazard',[0,-1.744,.148],[.397,.309],undefined,.4,0,0x19191b)
    b.rod(steel,[0,-1.95,0],[0,-2.16,0],.069)
    b.curve(brass,[[0,-2.109,0],[.166,-2.214,0],[.174,-2.445,0],[0,-2.552,0],[-.184,-2.451,0],[-.211,-2.288,0]],.056)
  })
}
