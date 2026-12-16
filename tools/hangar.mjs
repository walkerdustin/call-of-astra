import { readFileSync } from 'node:fs'
import { T, K, Model, H, TAU, PI, mat, paint, cast, rubber, shade, steel, zinc, orange, yellow, gap, black, white, dice } from './lib.mjs'
import { red, ivory, blue, iron, graphite, mint, amb, frost, pipe, bumper, rail, fluorescent, container, hauler, barricade, canister, cone, hose, vent, terminal, ladder, gate, corrugated, winch } from './props.mjs'

const b=new Model('hangar',{step:.324})
b.atlas=JSON.parse(readFileSync('.work/atlas.json'))
const rand=dice(10737)
const deck=mat(0x838682,.46,.075,K.ground,.61)
const floor=[-H,0,0]
const ash=cast(0xb7b5ab)
const gunmetal=cast(0x586873)
const safety=cast(0xe5591c)
const panel=paint(0x9ca9a8)
const support=paint(0x414d56)
const trim=paint(0x9e3b18)
const drain=mat(0x42494d,.4,.65,K.drain,.4)
const mesh=mat(0x657077,.39,.6,K.grate,.34)
const stripe=(hex,wear=.64)=>mat(hex,.62,.06,K.paint,wear)
const charcoal=stripe(0x243136,.78)
const offwhite=stripe(0xe7e2ce,.81)
const gold=stripe(0xf5a122,.74)
const dark=paint(0x1e292e)

function ground() {
  b.piece('floor',()=>{
    for(let i=0;i<5;i++)for(let j=0;j<7;j++){
      const m=shade(deck,.91+rand()*.122)
      const x=-8+i*4,z=-12+j*4
      b.plane(m,[x,0,z],[3.986,3.988],floor,.123)
    }
  })
  b.plane(gap,[0,-.013,0],[20.1,28.1],floor,1.3)
  function line(m,x,z,w,d,y=.003) {
    b.plane(m,[x,y,z],[w,d],floor,.161)
  }
  for(const s of [-1,1]){
    for(let i=0;i<7;i++){
      const z=4*i-12
      line(black,s*6.92,z,.438,3.991)
      line(drain,s*6.92,z,.349,3.947,.009)
      for(const f of [-1,1]) {
        line(steel,s*6.92+f*.195,z,.027,3.983,.008)
        line(steel,s*6.92,z+f*1.98,.412,.034,.013)
      }
      line(steel,s*6.92,z,.42,.043,.012)
    }
    line(gold,6.531*s,.01,.101,27.94)
    line(offwhite,3.083*s,.91,.06,18.181)
    for(let i=-6;i<=5;i++) {
      const z=i*2+.276
      line(gold,s*6.282,z,.379,.102)
      if(i>-5 && i<=4)line(offwhite,3.269*s,z-.23,.347,.053)
    }
    for(const z of [-8,7.92]){
      line(charcoal,s*4.716,z,1.854,.396)
      b.label('hazard',[s*4.716,.006,z],[1.84,.337],floor,.73,0,0xf6a428)
    }
    for(let i=0;i<3;i++){
      b.label('m'+(i+1),[3.632*s,.006,6.515-i*5.842],[.632,.413],floor,.82)
    }
    for(let i=-4;i<=3;i++) {
      const x=s*2.83
      line(charcoal,x,i*2,.03,.87)
    }
  }
  line(gold,0,8.52,6.193,.148)
  line(gold,0,-8.44,6.162,.109)
  b.label('start',[0,.004,8.935],[1.873,.292],floor,.73,0,0xf8c255)
  b.label('circle',[0,.004,-.657],[5.23,5.23],floor,.86,0,0xdedbc8,.134)
  b.label('limit',[0,.004,-9.41],[4.02,.37],floor,.66,0,0xe89913)
  for(const z of [3.7,4.12,4.54,-5.27,-5.69]){
    for(const s of [-1,1])b.plane(offwhite,[s*.25,.005,z],[.56,.124],[-H,s*-.434,0,'YXZ'],.16)
  }
  for(let i=0;i<14;i++){
    const x=(rand()>.5?1:-1)*(3.76+rand()*5.84),z=rand()*25-12.5
    b.plane(charcoal,[x,.005,z],[rand()*.034+.025,rand()*1.91+.153],[-H,rand()*TAU,0,'YXZ'],.35)
  }
  for(let i=0;i<265;i++){
    const x=(rand()>.5?1:-1)*(2.38+rand()*7.32),z=rand()*26-13
    const l=rand()**3*.114+.017
    const m=i%7===0?yellow:i%6===0?ivory:i%2?iron:rubber(0x4c4941)
    if(i%18===0)b.box(m,[x,.012,z],[.114,.012,.188],0,[0,rand()*TAU,.051])
    else b.box(m,[x,.007,z],[l*.29,l*.114,l],0,[0,rand()*TAU,.03])
  }
}

function tower() {
  // Bold, sun-facing landmark between the panorama and the service galleries.
  b.at([2.35,0,-12.441],undefined,()=>{
    b.slab(gunmetal,[0,5,-.83],[6,10,1.56],.061,undefined,.47)
    b.solid([0,5,-.78],6.1,10,1.8)
    for(const s of [-1,1]){
      b.slab(iron,[s*2.902,4.85,.021],[.205,9.7,.28],.022)
      b.box(steel,[s*2.909,4.81,.165],[.086,9.58,.045])
      pipe(b,[s*3.077,4.672,-.155],9.414,.086,steel)
    }
    b.slab(ash,[0,1.85,-.03],[5.71,3.842,.238],.016)
    b.at([0,0,.108],undefined,()=>gate(b,4.634,3.04))
    for(const s of [-1,1])bumper(b,s*2.122,.927,1.011)
    b.slab(graphite,[0,3.903,.194],[5.78,.292,.896],.021)
    b.box(steel,[0,3.979,.644],[5.79,.084,.056])
    for(let row=0;row<3;row++)for(let i=0;i<3;i++) {
      const x=(i-1)*1.842,y=4.988+row*1.913
      b.slab(shade(safety,1-rand()*.092),[x,y,.04],[1.83,1.903,.201],.009,undefined,.225)
      for(const s of [-1,1])for(const t of [-1,1]) {
        b.tube(trim,[x+s*.74,y+t*.786,.146],.022,.013,[H,0,0],7)
      }
    }
    b.label('sector',[.182,6.623,.149],[3.66,3.641],undefined,.57,0,0xf3ebd7,.208)
    b.label('scale',[-2.26,6.636,.149],[.418,3.948],undefined,.44)
    b.label('jet',[.12,9.029,.15],[2.717,.555],undefined,.38)
    for(const x of [-2.167,2.167]){
      b.box(iron,[x,8.748,.387],[.116,.41,.682])
      fluorescent(b,[x,8.706,.635],.625,[1.09,0,0],true,2.31)
    }
    b.box(black,[0,9.813,.131],[6.26,.233,.452])
  })
  b.at([7.902,0,-13.612],undefined,()=>{
    corrugated(b,[0,4.831,0],4.471,9.671,iron)
    b.solid([0,4.68,.016],4.413,9.36,.27)
    for(const y of [2.26,5.536,8.734]){
      vent(b,.26,y,.19,1.477)
      b.slab(support,[0,y-1.583,.321],[4.766,.18,.521])
    }
    for(let i=0;i<3;i++)pipe(b,[-1.774+i*.282,4.8,.423],9.59,.111,i?steel:yellow)
    for(let i=0;i<26;i++)b.box(black,[.201,.43+i*.135,.703],[3.122,.049,.043],0,[.156,0,0])
    rail(b,0,0,1.03,4.178,orange)
    b.solid([0,.561,.898],4.146,1.122,.328)
    b.label('warning',[.492,.784,1.084],[.497,.374])
  })
  b.at([-5.27,0,-13.66],undefined,()=>{
    b.slab(ash,[0,.363,0],[9.071,.752,.632],.032)
    b.solid([0,.59,0],9.156,1.18,.603)
    b.box(iron,[0,.733,0],[9.24,.118,.681])
    rail(b,0,.78,.021,9.11,yellow,.719)
    b.box(frost,[0,.804,-.127],[9.15,.048,.29],.018)
    b.slab(support,[0,7.418,0],[9.758,.67,.733],.027)
    b.box(yellow,[0,7.562,.391],[9.14,.167,.044])
    b.label('brand',[0,7.371,.403],[2.19,.374],undefined,.22)
    rail(b,0,7.771,.16,9.29,steel,.918)
    for(const s of [-1,1]){
      b.beam(iron,[s*4.414,5.241,0],[s*2.31,7.164,0],.254,.39)
      b.beam(steel,[s*4.195,5.272,.22],[s*2.338,6.978,.22],.053,.046)
      b.slab(graphite,[s*4.403,3.724,0],[.387,7.469,.468])
      b.box(orange,[s*4.39,2.429,.278],[.252,3.366,.091])
    }
    for(let i=0;i<4;i++)hose(b,[[-4.41,7.252,.142],[-2.951,6.46+i*.169,.144],[.16,6.21+i*.218,.096],[2.781,6.578+i*.124,.094],[4.449,7.425,.219]],i?gap:black,i?.017:.039)
  })
}

function leftWall() {
  b.at([-9.7,0,0],[0,H,0],()=>{
    for(let i=0;i<4;i++){
      const x=-10.26+6.84*i
      b.slab(i===0?gunmetal:ash,[x,.37,-.014],[6.829,.744,.511],.019)
      b.box(iron,[x,.772,-.025],[6.82,.096,.61])
      b.box(frost,[x,.831,-.155],[6.78,.067,.312],.022)
      rail(b,x,.811,.084,6.66,yellow,.635)
      for(const f of [-1,1])b.box(graphite,[x+f*3.12,.402,.257],[.178,.738,.058])
      b.label('hazard',[x,.501,.254],[2.023,.133],undefined,.69,0,0x353839)
      b.slab(iron,[x,7.77,-.085],[6.832,.438,.478],.03)
      b.box(steel,[x,7.577,.111],[6.822,.095,.13])
      b.box(orange,[x,7.81,.175],[6.821,.184,.078])
      // Braces inset into tall open bays.
      for(const s of [-1,1]){
        b.beam(steel,[x+s*3.339,4.721,-.091],[x+s*.83,7.599,-.091],.196,.26)
        b.beam(iron,[x+s*3.242,5.214,.062],[x+s*1.15,7.527,.062],.054,.077)
        b.box(black,[x+s*3.179,5.08,.125],[.451,.431,.093],0,[0,0,-s*.55])
      }
      b.solid([x,.722,.009],6.84,1.444,.603)
    }
    pipe(b,[0,8.206,.129],27,.195,iron,[0,0,H])
    pipe(b,[0,8.721,.143],27,.148,steel,[0,0,H])
    for(const x of [-13.612,-6.84,0,6.84,13.597]){
      b.slab(iron,[x,4.96,-.009],[.488,9.936,.638],.027)
      b.slab(ash,[x,1.412,.178],[.78,2.825,.728],.039)
      b.solid([x,1.5,.242],.813,3,.697)
      b.slab(safety,[x,1.854,.555],[.642,1.77,.035],.011)
      b.box(black,[x,2.848,.214],[.856,.078,.764])
      b.box(steel,[x,5.461,.322],[.251,5.131,.059])
      fluorescent(b,[x,4.114,.405],1.412,[0,0,H],false,.75)
    }
    b.at([-10.26,0,0],undefined,()=>{
      corrugated(b,[0,4.147,-.37],6.407,7.767,graphite)
      b.slab(gunmetal,[0,2.62,.023],[6.407,3.819,.329],.027)
      b.label('symbol',[0,2.521,.195],[2.138,1.72],undefined,.65)
      b.slab(iron,[0,4.547,.131],[6.343,.334,.729])
      pipe(b,[0,5.417,-.016],6.24,.255,zinc,[0,0,H])
      pipe(b,[0,6.167,-.016],6.24,.314,red,[0,0,H])
      for(const s of [-1,1])vent(b,s*2.085,2.502,.258,.754)
    })
  })
}

function ops() {
  b.at([9.919,0,0],[0,-H,0],()=>{
    b.slab(gunmetal,[0,1.932,-.184],[28.24,4.013,.46],.024,undefined,.432)
    b.solid([0,1.898,-.141],28,3.8,.39)
    for(const x of [-10.2,-3.4,3.4,10.2]){
      b.at([x,0,.07],undefined,()=>{
        if(x<0){
          gate(b,4.47,3.019,x< -7?'way':null,true)
          b.label('m'+(x< -7?1:2),[-2.858,2.228,.009],[.51,.419],undefined,.4)
          b.label('warning',[2.876,1.712,.016],[.398,.291])
        } else {
          b.slab(x<7?ash:gunmetal,[0,1.968,.055],[6.481,3.974,.21],.016)
          b.slab(x<7?safety:gunmetal,[-1.927,1.976,.179],[2.327,3.943,.065],.015)
          b.label(x<7?'b':'c',[-1.985,2.264,.219],[1.139,1.414],undefined,.59)
          b.label('poster',[-.118,1.939,.181],[.726,1.172],undefined,.37)
          b.label('service',[1.542,3.016,.181],[1.696,.28],undefined,.64,0,0x383c39)
          ladder(b,2.739,0,.401,4.88)
          b.solid([2.754,2.4,.327],.884,4.81,.569)
          pipe(b,[.799,.393,.354],4.541,.135,iron,[0,0,H])
          pipe(b,[.799,.758,.341],4.545,.092,steel,[0,0,H])
          fluorescent(b,[-.542,3.595,.54],2.927,[1.118,0,0],true,2.449)
        }
      })
    }
    for(let i=-2;i<=2;i++){
      const x=6.8*i
      b.slab(support,[x,4.885,.263],[.416,9.93,.643],.014)
      b.box(steel,[x,2.27,.605],[.282,4.54,.088])
      b.box(orange,[x,1.24,.663],[.242,2.441,.067])
      b.solid([x,2,.49],.53,4,.663)
      b.beam(iron,[x,2.85,.372],[x,3.922,1.864],.209,.191)
      b.box(graphite,[x,3.902,1.118],[.249,.188,2.277])
    }
    // Raised walkway with a lit observation room behind it.
    b.slab(graphite,[0,4.121,1],[27.87,.256,2.305],.019,undefined,.5)
    b.box(iron,[0,4.122,2.136],[27.84,.377,.13])
    b.box(steel,[0,4.298,2.199],[27.87,.057,.091])
    for(let i=0;i<4;i++) {
      const x=-10.245+i*6.83
      rail(b,x,4.328,2.129,6.779,yellow,1.078)
      b.box(orange,[x,4.101,2.212],[5.037,.117,.048])
      b.label('hazard',[x,4.101,2.24],[1.354,.112],undefined,.51,0,0x262524)
      fluorescent(b,[x,3.976,2.177],1.37,[.415,0,0],i===0,1.782)
      for(let j=0;j<3;j++)b.box(iron,[x+(j-1)*2.035,5.993,.338],[.103,3.457,.216])
    }
    for(let i=0;i<12;i++){
      const x=-12.54+i*2.28
      b.box(support,[x,5.961,.305],[.093,3.352,.176])
      b.slab(iron,[x,4.666,.178],[2.26,.822,.285],.012)
      b.slab(graphite,[x,7.664,.179],[2.269,.522,.281],.01)
      if(i===0||i>9) {
        corrugated(b,[x,6.23,.035],2.284,2.462)
        vent(b,x,6.267,.237,.878)
      } else {
        b.box(black,[x,6.167,-1.301],[2.324,2.673,.129])
        b.slab(dark,[x,6.144,-1.162],[2.233,2.463,.243],.015)
        b.box(steel,[x,6.165,.134],[.062,2.263,.188])
        b.box(iron,[x,6.982,.121],[2.274,.077,.198])
        b.box(steel,[x,5.102,.241],[2.278,.121,.437])
        fluorescent(b,[x,7.238,-.369],1.67,[.76,0,0],false,1.2,false)
        if(i%2===0) {
          b.box(iron,[x,6.072,-.978],[1.81,1.043,.125])
          b.label('terminal',[x,6.072,-.898],[1.747,.972],undefined,.1,1.42)
        } else for(const s of [-1,1]) {
          b.box(iron,[x+.469*s,5.681,-.484],[.83,.582,.126])
          b.label(s>0?'diag':'terminal',[x+.469*s,5.68,-.415],[.79,.48],undefined,.2,1.263)
        }
        b.piece('officeGlass',()=>b.plane(mat(0x397d92,.145,.42,K.glass,.18),[x,6.246,.185],[2.269,2.335]))
      }
    }
    b.slab(panel,[0,8.749,.18],[28,1.846,.548],.029,undefined,.447)
    b.slab(blue,[-3.4,8.631,.481],[6.781,1.501,.072])
    b.label('ops',[-3.4,8.613,.523],[4.81,.795],undefined,.338)
    b.label('brand',[4.447,8.591,.471],[4.851,.763],undefined,.558,0,0x273342)
  })
}

function entrance() {
  b.at([0,0,13.783],[0,PI,0],()=>{
    b.slab(gunmetal,[0,4.882,-.262],[20.15,9.862,.436],.015,undefined,.415)
    b.solid([0,4.83,0],20.15,9.661,.32)
    b.slab(ash,[0,2.447,.066],[8.345,4.899,.312],.024)
    b.at([0,0,.225],undefined,()=>gate(b,5.913,3.713))
    for(const s of [-1,1]){
      const x=s*6.968
      corrugated(b,[x,4.877,.037],5.889,9.776)
      for(let j=0;j<3;j++)pipe(b,[x+s*(j*.359+1.689),4.817,.345],9.64,.137,j===1?red:steel)
      b.slab(iron,[x-s*.624,2.153,.196],[4.512,4.281,.237],.013)
      b.slab(safety,[s*3.956,4.841,.453],[.625,9.689,.584],.028)
      vent(b,x-s*.618,6.516,.268,1.942)
      fluorescent(b,[x-s*.631,4.268,.459],2.953,[.977,0,0],true,2.864)
      b.label('poster',[s*3.525,2.122,.236],[.482,.831])
      b.label(s>0?'stow':'lift',[x-s*.737,3.432,.328],[2.114,.394],undefined,.55)
      b.box(steel,[x-s*.659,2.797,.34],[3.699,.063,.043])
      b.box(black,[s*3.194,1.383,.704],[.255,.345,.151],.013)
      b.label('terminal',[s*3.194,1.41,.783],[.196,.148],undefined,.22,1.46)
      bumper(b,s*3.074,1.161)
    }
    b.slab(iron,[0,6.377,.166],[7.412,3.131,.618],.044)
    b.label('brand',[0,6.229,.486],[6.167,1.009],undefined,.319)
    b.box(orange,[0,5.072,.484],[7.392,.127,.056])
    for(const y of [8.387,8.843,9.298])pipe(b,[0,y,.388],18.112,.144,support,[0,0,H])
    for(const s of [-1,1])fluorescent(b,[s*1.947,7.683,.739],2.116,[1.171,0,0],false,2.837)
    for(let i=0;i<4;i++)hose(b,[[-3.97,7.108,.447],[-3.672,5.111,.68],[-2.223,4.661,.642],[.667,4.732+i*.075,.644],[3.871,5.111,.722]],black,.022)
  })
}
function structure(){
  // Slotted roof to shape the direct sun and the crepuscular rays.
  for(const z of [-13.612,-6.84,0,6.84,13.612]){
    b.slab(graphite,[0,9.617,z],[20.8,.531,.302],.021,undefined,.667)
    b.box(steel,[0,9.892,z],[20.858,.076,.581])
    b.box(iron,[0,9.312,z],[20.653,.086,.546])
    b.box(support,[0,8.09,z],[19.769,.176,.244])
    b.box(steel,[0,7.982,z],[19.89,.054,.276])
    for(let i=0;i<16;i++){
      const x=-9.775+i*1.221
      b.beam(iron,[x,i%2?8.115:9.385,z],[x+1.225,i%2?9.385:8.115,z],.126,.146)
      b.box(steel,[x,i%2?8.201:9.288,z],[.417,.217,.177])
    }
    for(const s of [-1,1]){
      b.beam(support,[s*9.637,5.665,z],[s*7.274,8.065,z],.356,.372)
      b.beam(orange,[s*9.466,5.552,z+.21],[s*7.126,7.966,z+.21],.081,.063)
      fluorescent(b,[s*4.723,7.912,z],3.64,[H,0,0],false,3.17)
    }
    b.box(black,[.2,7.912,z],[1.61,.189,.567])
    for(const s of [-1,1])b.box(amb,[.759*s+.2,7.889,z+.306],[.055,.082,.043])
  }
  for(const x of [-9.24,-7.77,-4.88,-1.89,1.729,4.818,7.918]){
    b.box(support,[x,10.034,0],[.264,.216,27.955])
    b.box(zinc,[x,9.914,0],[.302,.041,27.955])
  }
  for(let i=0;i<21;i++){
    const z=-13.466+i*1.34
    b.slab(iron,[5.895,10.219,z],[8.584,.172,1.309],0,undefined,.77)
    b.box(black,[5.894,10.119,z],[8.591,.097,.135])
    b.box(iron,[-9.276,10.246,z],[1.88,.141,1.317])
  }
  for(let i=0;i<4;i++){
    pipe(b,[7.147+i*.581,8.992,.2],27.533,.189,[steel,support,red,steel][i],[H,0,0])
    pipe(b,[5.622+i*.291,9.207,.128],27.612,.079,iron,[H,0,0])
  }
  for(const x of [-6.678,5.941]){
    b.box(graphite,[x,7.884,0],[.291,.459,27.412])
    b.box(steel,[x,7.642,0],[.371,.077,27.415])
    for(let j=0;j<4;j++)for(let i=0;i<3;i++) {
      const z=-13.652+j*6.837
      const dir=j===0?.73:.513
      hose(b,[[x,7.761,z],[x+.146,7.16+i*.172,z+1.757],[x-.2,7.041-dir+i*.271,z+3.981],[x-.12,7.473+i*.097,z+6.555],[x,7.764,z+6.755]],i?gap:iron,i?.016:.028)
    }
  }
  for(const z of [-6.074,-4.759]){
    b.slab(trim,[-.3,7.26,z],[13.93,.642,.299],.017,undefined,.54)
    b.box(orange,[-.3,7.21,z+.155],[13.652,.461,.065])
    b.box(graphite,[-.3,6.894,z],[13.83,.116,.509])
    b.box(yellow,[-.3,7.616,z],[13.921,.104,.413])
    for(let i=-6;i<7;i++)b.box(trim,[i,7.262,z+.205],[.082,.679,.152])
  }
  for(const x of [-6.672,5.951]){
    b.slab(graphite,[x,7.243,-5.43],[.963,.929,2.349],.058)
    b.label('hazard',[x,7.423,-4.239],[.884,.342],undefined,.231,0,0xffbb27)
    for(const s of [-1,1]){
      b.box(amb,[x+s*.278,7.052,-4.226],[.068,.083,.045])
      b.flare([x+s*.278,7.052,-4.127],0xff5115,.53,.42)
    }
  }
  b.label('jet',[.5,7.194,-4.56],[2.455,.278],undefined,.383)
  winch(b,-4.634,6.873,-5.39)
  for(const s of [-1,1])pipe(b,[s*2.347,7.718,-5.411],1.88,.082,iron,[H,0,0])
}
function equipment(){
  const olive=paint(0x5c6356)
  // Low silhouettes maintain a clear path between the player and the drones.
  container(b,[-4.087,0,5.174],1.638,.866,1.021,olive,.118)
  container(b,[-5.096,0,4.341],1.465,.812,1.016,graphite,-.07)
  container(b,[-4.894,.813,4.263],1.254,.645,.864,olive,-.183)
  cone(b,-3.082,5.27,.91)
  cone(b,-5.25,5.786,1.12)
  barricade(b,[4.746,0,4.623],3.159,-.21)
  container(b,[5.368,0,3.311],1.683,.958,1.164,blue,.032)
  container(b,[5.543,.962,3.356],1.25,.693,.911,ivory,-.148)
  canister(b,6.089,5.582,red)
  cone(b,3.428,5.659)
  barricade(b,[-5.038,0,-1.409],3.411,.065,white)
  canister(b,-6.29,-2.455,blue)
  container(b,[-5.377,0,-2.523],1.281,.866,1.077,blue,.054)
  container(b,[4.278,0,-2.873],1.537,.969,1.234,graphite,-.019)
  container(b,[5.864,0,-2.853],1.565,.998,1.141,olive,.04)
  container(b,[5.843,.999,-2.869],1.31,.882,1.014,olive,.126)
  hauler(b,7.634,-7.623,-.099,blue)
  hauler(b,7.491,-9.521,-.017,iron)
  container(b,[7.524,1.731,-9.514],1.725,.91,1.293,blue,-.088)
  container(b,[5.797,0,-8.593],1.289,.794,1.394,orange,-.077)
  canister(b,8.658,-5.395,blue)
  canister(b,8.263,-4.767)
  canister(b,8.413,.836,red)
  canister(b,8.633,1.635,olive)
  terminal(b,[8.758,0,4.219],-H)
  cone(b,7.938,3.295)
  terminal(b,[-8.864,0,10.274],H)
  b.label('warning',[-9.107,1.842,6.812],[.44,.334],[0,H,0])
  b.label('warning',[-9.107,1.842,-6.84],[.44,.334],[0,H,0])
  for(const s of [-1,1]){
    hauler(b,s*7.749,11.771,.04*s,s>0?blue:olive)
    container(b,[s*5.593,0,12.338],1.778,.842,1.263,olive,-s*.039)
    container(b,[s*5.671,.842,12.384],1.403,.824,1.169,s>0?olive:graphite,-s*.061)
    container(b,[s*8.766,0,7.717],1.562,.916,1.098,iron,H+s*.031)
    bumper(b,7.657*s,6.83)
    bumper(b,7.657*s,-6.83)
  }
  hauler(b,-7.622,-9.731,.064,olive)
  container(b,[-7.55,1.722,-9.781],1.681,.875,1.331,graphite)
  canister(b,-8.362,-8.335,red)
  canister(b,-8.564,-7.623,blue)
  container(b,[-5.688,0,-9.924],1.563,.861,.896,ivory,-.087)
  container(b,[-3.14,0,-12.742],1.878,.914,.942,blue,-.006)
  bumper(b,-.261,-10.984,1.085)
  cone(b,-1.268,-11.672,1.123)
  cone(b,-1.509,-11.714,1.07)
  const cables=[
    [[8.81,.18,4.281],[7.927,.05,4.428],[7.416,.05,5.514],[7.707,.05,6.334],[7.124,.05,7.514],[5.441,.05,7.887],[4.629,.05,7.41],[4.738,.05,5.128]],
    [[-9.17,.23,10.672],[-8.148,.051,10.648],[-7.381,.051,9.52],[-5.217,.051,9.038],[-4.631,.051,8.172],[-5.028,.051,6.773],[-4.318,.051,5.567]],
    [[-9.211,.062,-.558],[-7.768,.044,-.562],[-6.211,.044,.471],[-5.216,.044,.561],[-4.457,.044,-.044],[-4.452,.044,-1.233]],
    [[9.167,.211,-4.871],[7.791,.048,-3.421],[7.01,.048,-3.564],[6.57,.048,-4.669],[5.559,.048,-4.781],[5.243,.048,-3.218]]
  ]
  for(const points of cables){
    hose(b,points,black,.044)
    hose(b,points.map(([x,y,z])=>[x-.102+rand()*.051,y-.013,z-.11+rand()*.068]),trim,.026)
  }
  for(const [x,z] of [[-8.411,-.491],[7.713,6.172],[-5.017,8.487]])for(let i=0;i<4;i++)b.torus(black,[x+.041*i,.042+i*.038,z],.414+rand()*.064,.029,floor,30,6)
}

function apron() {
  // Distant repeater towers, a communications dish, service decks and snow banks.
  const coldSteel=paint(0x8795a0)
  function mast(x,z,height) {
    b.at([x,-4,z],[0,.38,0],()=>{
      for(const s of [-1,1])for(const t of [-1,1]) {
        b.beam(red,[s*.481,0,t*.484],[s*.251,height,t*.254],.065)
        for(let i=0;i<10;i++){
          const a=height*i/10, f=i%2?-1:1, d=.467-.021*i
          if(s===1)b.rod(i%3?coldSteel:orange,[s*f*d,a,t*d],[-s*f*(d-.017),a+height/10,t*d],.032,5)
          if(t===1)b.rod(i%3?coldSteel:orange,[s*d,a,t*f*d],[s*d,a+height/10,-t*f*(d-.017)],.032,5)
        }
      }
      b.rod(iron,[0,height,0],[0,height+2.176,0],.065,8,.021)
      b.tube(amb,[0,height+2.182,0],.102,.265)
      b.flare([0,height+2.281,0],0xff3108,.816,.96)
      for(const i of [1,2,3])b.box(white,[0,height-i*1.869,.327],[.573,1.13,.124])
      for(const s of [-1,1])b.rod(iron,[s*.28,height-1,0],[s*6.462,0,0],.02,6)
    })
  }
  mast(-9.13,-24.934,10.416)
  mast(-18.511,5.566,13.964)
  mast(-30.458,-17.421,7.548)
  for(const [x,z,w,d,h] of [[-14.736,-16.824,6.917,7.114,4.138],[-19.477,10.781,9.071,8.724,6.316],[-8.14,-23.764,10.386,4.138,2.8],[-22.765,-4.423,7.816,7.655,2.288]]){
    b.at([x,h-4,z],[0,.173,0],()=>{
      b.box(ash,[0,-3,0],[w,6,d])
      b.box(blue,[0,-.681,0],[w+.08,.746,d+.08])
      b.box(frost,[0,.016,0],[w+.191,.25,d+.154],.064)
      rail(b,0,.146,d*.482,w-.116,red,.875)
      for(const s of [-1,1]){
        b.box(iron,[s*w*.342,.437,0],[1.614,.655,2.411])
        b.box(frost,[s*w*.342,.814,0],[1.664,.165,2.461],.033)
        b.tube(steel,[s*w*.177,.817,-1.214],.221,1.68)
      }
    })
  }
  b.node('dish',[-14.171,.762,-14.761])
  b.piece('dish',()=>b.at([-14.171,.762,-14.761],[.83,-.314,0],()=>{
    b.tube(iron,[0,.63,0],.276,1.4,undefined,16,.47)
    b.tube(ivory,[0,1.364,0],.651,.27,undefined,32,.831)
    b.tube(frost,[0,1.506,0],.575,.048,undefined,48)
    const bowl=Array.from({length:10},(_,i)=>{
      const t=i/9
      return new T.Vector2(.561+1.285*t,1.527+.459*(.43+.57*t)*t)
    })
    b.add(new T.LatheGeometry(bowl,48),ivory,[0,-.038,0])
    b.add(new T.LatheGeometry(bowl.reverse(),48),white,[0,0,0])
    b.torus(iron,[0,1.986,0],1.853,.037,[H,0,0],48,6)
    for(let i=0;i<12;i++){
      const a=i*TAU/12
      const pt=(r,y)=>[r*Math.cos(a),y,r*Math.sin(a)]
      b.rod(steel,pt(.512,1.301),pt(1.862,1.965),.052,7,.024)
      if(i%3===0){
        b.rod(iron,pt(1.844,1.98),[0,3.389,0],.026,7)
        b.rod(orange,pt(1.742,2.065),pt(1.574,2.192),.035,7)
      }
    }
    b.tube(red,[0,3.417,0],.247,.37,undefined,12)
    b.tube(iron,[0,3.61,0],.251,.049,undefined,16)
    b.tube(white,[0,3.68,0],.135,.121,undefined,12)
  }))
  b.tube(steel,[-14.171,.368,-14.761],.581,1.02,undefined,12,.472)
  b.tube(iron,[-14.171,.962,-14.761],.491,.155,undefined,16)
  b.tube(orange,[-14.171,.783,-14.761],.517,.072,undefined,16)
  b.box(iron,[-10.26,.163,0],[1.56,.419,27.981])
  b.box(frost,[-10.42,.421,0],[1.24,.146,27.933])
  b.box(iron,[-5.31,.174,-14.289],[9.33,.364,1.27])
  b.box(frost,[-5.31,.412,-14.383],[9.32,.141,1.19])
  for(const x of [-9.172,-7.991,-3.427,-2.246]) {
    b.box(iron,[x,1.428,-14.363],[.089,2.21,.088])
    b.box(red,[x,2.241,-14.363],[.133,.551,.132])
  }
}

ground()
tower()
leftWall()
ops()
entrance()
structure()
equipment()
b.piece('exterior',apron)
b.save()
