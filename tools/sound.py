"""Print the game's effects, ambience, score and a frame-synchronous 5s master.
Run from the root with the packages in requirements.txt, after voices.ps1.
"""
import numpy as np
from scipy import signal
import soundfile as sf

from dsp import (
    RATE, TAU, bank, band, clink, color, contact, envelope, fly, high, loop, low,
    motion, noise, norm, pan, place, respeed, rms, rng, room, save, seconds, sine,
    stereo, tail, thunk, tone, window, work,
)


def pulse(i):
    # A short, dry rip over a descending transformer note. Air and early
    # reflections ring out well past the next trigger.
    t=seconds(1.093)
    v=rng.uniform(.91,1.08)
    bass=sine(v*(67+278*np.exp(-t/.008)+60*np.exp(-t/.054)))
    sub=sine(v*(44+50*np.exp(-t/.058)))*envelope(t,.011,.094)
    pressure=.61*color(t,78,398)*envelope(t,.0013,.064)
    pressure+=.47*color(t,354,1327)*envelope(t,.00034,.027)
    snap=.448*color(t,1220,6288)*envelope(t,.000087,.018)
    snap+=.178*color(t,4831,14860)*envelope(t,.00012,.021)
    snap+=.228*color(t,1471,6198)*envelope(t,.0002,.0068,.012)
    carrier=sine(v*(341+3249*np.exp(-t/.016)))
    zipline=carrier*envelope(t,.0014,.029)*.323
    zipline+=sine(v*(2098+821*np.exp(-t/.041)))*envelope(t,.007,.072)*.067
    x=np.tanh(1.89*(bass*envelope(t,.00064,.051)+pressure+snap+zipline))
    x+=low(sub*1.418,113)+.23*high(snap,2860)
    place(x,contact(seconds(.119),1059,.005),.0014,.376)
    place(x,contact(seconds(.12),454,.008),.047,.36)
    place(x,clink(seconds(.293),1118,.057),.051,.111)
    x=room(x,.37)
    for position in (-1,1):
        m=color(t,91,468)*.274+color(t,477,4413)*.071
        place(x,m*envelope(t,.004,.094),rng.uniform(.027,.051),.8,.891*position)
    return save('pulse'+str(i),x,.93,.051,.056)


def burst():
    t=seconds(1.775)
    wave=thunk(t,38,311,.187)+.64*thunk(t,72,510,.081)
    wave+=color(t,38,199)*envelope(t,.003,.198)*.821
    wave+=color(t,288,1287)*envelope(t,.0005,.108)*.39
    wave+=color(t,1631,8822)*envelope(t,.0014,.066)*.28
    wave+=color(t,69,443)*envelope(t,.0024,.105,.061)*.417
    x=room(np.tanh(wave*1.73),.52)
    for i in range(34):
        at=.027+rng.exponential(.164)
        b=rng.uniform(552,1921)
        side=rng.uniform(-.951,.951)
        size=rng.uniform(.027,.119)
        y=clink(seconds(.42),b,size)
        y+=contact(seconds(.42),b,.003)*.924
        place(x,y,at,.229*np.exp(-at*2.7),side)
        if i%4==0:
            place(x,y,at+.26,.068,side)
    save('burst',x,.9,.153,.401)
    for i in range(3):
        t=seconds(.648)
        x=contact(t,295+37*i,.014)
        x+=.193*color(t,780,4305)*envelope(t,.001,.079)
        for j in range(12):
            place(x,contact(seconds(.14),rng.uniform(371,1943),rng.uniform(.003,.019)),rng.exponential(.052),.268)
        save('chip'+str(i),room(x,.39),.789)
    t=seconds(.31)
    x=contact(t,711,.007)*.669
    x+=color(t,2167,7771)*envelope(t,.00044,.012)*.51+thunk(t,224,777,.021)
    save("hit",x,.85,mono=True)
    t=seconds(.65)
    y=clink(t,981,.068)*.252
    y+=sine(355+1833*np.exp(-t/.009))*envelope(t,.00015,.023)*.654
    y+=.65*thunk(t,128,325,.068)
    for j in [0,.013,.028]:
        place(y,contact(seconds(.175),814,.006),j,.67)
    y+=color(t,2891,6181)*envelope(t,.00094,.016)*.332
    save('kill',room(y,.22),.9)
    z=tone(1479.98,t)*envelope(t,.0014,.063)+tone(2217.46,t)*envelope(t,.002,.078,.046)*.795
    z+=tone(369.994,t)*envelope(t,.003,.083,.01)*.48
    save('core',room(z,.35),.784)


def movement():
    for i in range(5):
        t=seconds(.664)
        k=rng.uniform(.86,1.23)
        boot=thunk(t,84*k,137,.044)*.995+color(t,65,161)*envelope(t,.0024,.056)*.61
        boot+=color(t,237,894)*envelope(t,.001,.041,.002)*.501
        boot+=color(t,2213,6230)*envelope(t,.002,.039)*.157
        boot+=.36*color(t,310,1724)*envelope(t,.004,.033,rng.uniform(.037,.067))
        boot+=.076*color(t,1926,6531)*np.exp(-np.square((t-.155)/.063))
        for _ in range(11):
            place(boot,contact(seconds(.054),rng.uniform(352,1831),.003),rng.uniform(.022,.14),.125)
        save('foot'+str(i),room(boot,.304),.894)
    t=seconds(.698)
    save('land',room(thunk(t,55,107,.081)+thunk(t,97,46,.068)+contact(t,273,.043)*.44,.344),.834)
    def cloth(t,width):
        flutter=.5+np.abs(low(noise(t),49))*10
        x=flutter*(color(t,576,1425)*.49+color(t,1924,8156)*.24+.61*color(t,189,542))
        return x*np.sin(np.pi*np.minimum(1,t/width))**1.8
    for name,length,rev in [('up',.211,False),('down',.186,True),('inspect',.353,False)]:
        t=seconds(length+.231)
        x=cloth(t,length)*.527
        place(x,contact(seconds(.129),555,.012),.019 if rev else length*.72,.818)
        place(x,contact(seconds(.117),821,.006),.047 if rev else length*.81,.319)
        x+=thunk(t,94,105,.077)*.51
        save(name,room(x,.145),.83)
    for name,b,weight in [('swap',659,.66),('empty',338,.97),('seal',481,1.31),('ready',901,.749)]:
        t=seconds(.699)
        x=contact(t,b,.011)*1.031
        place(x,contact(seconds(.2),b*.713,.012),.037,.789)
        x+=weight*thunk(t,131,213,.049)
        if name=='empty':
            place(x,motion(.186,743,129,2.1),-.013,.292)
            place(x,cloth(seconds(.369),.345),.011,.347)
            place(x,clink(seconds(.351),632,.056),.067,.326)
            place(x,contact(seconds(.15),458,.017),.386,.649)
        elif name=='seal':
            place(x,contact(seconds(.214),247,.023),.013,1.059)
            place(x,clink(seconds(.21),1004,.039),.069,.322)
            place(x,motion(.179,389,838,1.4),.009,.276)
        elif name=='ready':
            x+=sine(657+257*np.exp(-t/.026))*envelope(t,.014,.032)
            x+=tone(1318,t)*envelope(t,.006,.071,.047)*.291
            place(x,cloth(seconds(.229),.218),.006,.409)
        else:
            place(x,cloth(seconds(.178),.175),.007,.227)
            place(x,contact(seconds(.22),484,.008),.164,.454)
        save(name,room(x,.237),.862)


def environment():
    t=seconds(13.)
    x=stereo(13)
    for i,ch in enumerate(x.T):
        speed=.55+.19*tone(.29+i*.03,t)+.12*tone(.514+i*.056,t,.192)
        swell=.5+.3*tone(.142,t+1.22*i-.315)
        ch+=color(t,64,273)*.446+color(t,132,1052)*.217*speed
        ch+=color(t,1038,8711)*.063*speed+color(t,46,87)*swell*.641
        ch+=sine(323+5*tone(.187,t)*swell)*.047*swell
        ch+=sine(144+1.1*tone(.37,t,1.544))*.115
        ch+=tone(72,t,.82*i)*.265+tone(216,t)*.034
    for i in range(28):
        at=rng.uniform(.3,12.)
        side=rng.uniform(-1,1)
        place(x,room(clink(seconds(1.22),rng.uniform(193,1244),.197),.817,.421),at,rng.uniform(.084,.217),side)
    place(x,room(fly(3.2,.39,138),.512),2.564,.457)
    place(x,room(fly(2.31,.629,229,-1),.539),8.52,.234)
    save('deck',loop(x,12),.71,0,.03)
    t=seconds(4.795)
    f=226+21*tone(1.243,t)+9*tone(.731,t)+4*tone(1.913,t)+low(noise(t),17)*22
    a=np.cumsum(f)*TAU/RATE
    y=(.671+np.sin(.263*a)*.221)*(.673*np.sin(a)+.342*np.sin(a*1.999)+.211*np.sin(a*3.018)+np.sin(a*.501)*.412)
    y+=color(t,117,543)*.269+color(t,1300,3728)*.092
    y+=color(t,71,258)*(.1+.4*np.abs(np.sin(.131*a)))
    save('rotor',loop(y,4.32),.646,0,.08,True)
    y=stereo(1.332)
    place(y,fly(1.171,.507,261,-1),0,.856)
    place(y,motion(.263,181,737,1.1),0,.567)
    place(y,contact(seconds(.278),345,.029),.043,.739)
    save('lift',room(y,.39),.83)

def interface():
    for name,pairs,style in [
        ('nav',[(0,1318,.022)],.086),
        ('accept',[(0,311,.066),(.043,622,.063),(.105,932,.047)],.326),
        ('clear',[(0,622,.055),(.082,932,.126)],.177),
        ('wave',[(0,311,.043),(.074,311,.054),(.133,466,.101)],.179),
        ('finish',[(0,311,.288),(.127,466,.293),(.256,622,.394),(.511,932,.603),(.513,1244,.411)],1.303)
    ]:
        t=seconds(style+.388)
        x=contact(t,420,.013)*.556
        for start,f,span in pairs:
            k=envelope(t,.0013,span,start)
            x+=k*(tone(f,t)+.253*tone(2.001*f,t)+.166*tone(3.01*f,t))
        if name=='finish':
            x+=thunk(t,62,233,.423)*1.561+.185*color(t,292,4192)*envelope(t,.001,.311)
        save(name,room(x,.274),.79)


def voice(name):
    x,sr=sf.read(work/(name+'.wav'))
    indices=np.flatnonzero(abs(x)>.003)
    x=x[max(0,indices[0]-220):indices[-1]+220]
    x=norm(signal.resample_poly(x,RATE,sr))
    x=tail(respeed(x,.942),.014,.003)
    y=stereo(len(x)/RATE+.449)
    t=seconds(len(y)/RATE)
    z=np.zeros_like(t)
    place(z,x,.035)
    z=high(np.tanh(z*2.7),309)+.216*z
    gated=window(t,.028,len(x)/RATE+.082,.01,.031)
    z=z*(1+.127*tone(51,t)+.055*tone(212,t))
    z+=gated*color(t,1126,4486)*.024
    z+=tone(1898,t)*envelope(t,.00071,.018,.001)*.32
    z+=color(t,1612,9587)*envelope(t,.0007,.009,len(x)/RATE+.015)*.273
    place(y,low(z,3990),0,.87)
    place(y,band(z,342,2164),.042,.17,-.66)
    place(y,band(z,299,1894),.071,.149,.67)
    save('pa-'+name,room(y,.448),.837,.067,.223)


def horn(freq,duration,fall=1.,attack=.015):
    t=seconds(duration)
    y=stereo(duration)
    for i,c in enumerate(y.T):
        f=freq*(1.006-.012*i)*fall**(t/duration)
        f=f*(1+.417*np.exp(-t/.063)+.009*tone(3.36,t))
        phase=TAU*np.cumsum(f)/RATE
        a=np.sin(phase)+.61*np.sin(phase*1.996)+.29*np.sin(phase*3.012)+.238*np.sin(phase*6.015)
        b=np.sin(phase*.5)+.57*np.sin(phase*4.997+3.26*np.sin(phase*1.023))
        synth=low(np.tanh(2.381*a+1.23*b),1651)
        fundamental=sine(freq/2*fall**(t/duration))
        env=window(t,0,duration,attack,duration*.438)*np.exp(-.483*t)
        c+=((synth+.891*fundamental)*.686+color(t,64,241)*.119)*env
        c+=color(t,188,2948)*.119*envelope(t,.001,.231)
    return room(y,.282)


def anthem():
    # 120 bpm, 16 bars. The staggered attacks circulate across the stereo field.
    y=stereo(34)
    t=seconds(.42)
    kick=thunk(t,51.58,278,.08)+.15*color(t,934,8321)*envelope(t,.0002,.006)
    snare=thunk(t,184.87,39,.047)*.674+color(t,153,5182)*envelope(t,.0033,.062)*.482
    snare=room(np.tanh(snare*2.7),.341)
    hats=[]
    for j in range(5):
        h=color(t,4521,14873)*envelope(t,.001,rng.uniform(.012,.036))
        hats.append(.34*h+clink(t,3231,.025)*.31)
    for bar,root in enumerate([0,0,0,1,0,0,-5,1,0,0,0,1,0,0,-5,1]):
        start=bar*2
        f=38.89*2**(root/12)
        i=bar%4
        if not i or i==3:
            place(y,horn(2*f,1.976,.996,.295),start,.295)
        a=seconds(2.065)
        # Low distorted oscillator opens up on each downbeat.
        notes=TAU*a*f
        clip=np.tanh(.94*np.sin(notes)+np.sin(notes*2.001)*.415+.176*np.sin(notes*3.006))
        bass=clip*(.681+.219*np.cos(TAU*4*a))*window(a,0,2.053,.046,.138)
        place(y,bass,start,.72)
        for j in range(16):
            step=start+j/8
            if j in ([0,3,7,10,14] if i!=3 else [0,5,8,11,13,15]):
                place(y,kick,step,1.461)
            if j in ([4,12] if bar%8>3 else [8]):
                place(y,snare,step,.557)
                place(y,bank["chip0"],step+.025,.211)
            if j%2==0 or (bar>6 and j%5==1):
                place(y,hats[(i+j)%5],step,.205 if j%4 else .342,np.sin(j)*.41)
            octave=4 if j%4 else 8
            trans=[0,12,0,7,0,0,12,13][(j+4*i)%8] if j%2==1 else 0
            freq=f*octave*2**(trans/12)
            gate=envelope(t,.0018,[.064,.024,.044,.058][(j+3*i)%4])
            note=np.tanh(tone(freq,t)*1.2+tone(freq*2.02,t)*.591+tone(freq*3.001,t)*.251)
            p=note*gate+.091*high(contact(t,1311,.007),1240)
            place(y,p,step,.244 if j%2==0 else .233,.35*np.sin(step*4.711))
            place(y,p,step+.375,.119,.351*np.cos(step*4.711))
            place(y,p,step+.75,.061,-.38)
        if i==3:
            place(y,motion(.769,62,773,1.6),start+1.211,.148)
        if bar in (2,6,9,13):
            place(y,fly(1.47,.582,153,1),start+.543,.188)
    duration=RATE*32
    y[:len(y)-duration]+=y[duration:]
    save("score",room(y[:duration],.108),.798,0,.37)


def trailer():
    # Each strike lines up with Director. The rising ostinato is cut off
    # before the Kestrel pulse so the blast lands out of near-silence.
    y=stereo(5)
    t=seconds(5)
    def layer(x,at=0,gain=1,side=0):
        place(y,bank[x] if isinstance(x,str) else x,at,gain,side)
    def boom(at,f,g):
        t=seconds(1.54)
        x=thunk(t,f,185,.214)+.419*color(t,36,101)*envelope(t,.003,.138)
        x+=.268*color(t,604,3833)*envelope(t,.00081,.068)
        layer(room(x,.381),at,g)
    # The iris takes power.
    layer('deck',-1,.227)
    layer(motion(.447,96,964,2.217),-.044,.326)
    layer('swap',.065,.375,-.24)
    layer('ready',.211,.38)
    layer('seal',.307,.702)
    layer('kill',.332,.514)
    layer('core',.457,.256)
    layer(horn(77.782,1.721,.786),.456,.59)
    boom(.464,49,.811)
    layer(respeed(bank['burst'],.79),.472,.462)
    layer(motion(.57,1467,471,.148),.286,.157)
    # Release from the cradle.
    layer(fly(.814,.483,178,-1),.638,.519)
    layer(respeed(bank['seal'],.714),1.05,.924)
    boom(1.051,62,.935)
    layer(motion(.573,144,859,1.49),1.027,.417)
    layer('empty',1.125,.48,.344)
    for i in range(2):
        layer(respeed(bank['chip'+str(i)],.83),1.431+i*.039,.555,-.619+i*1.238)
    layer('seal',1.439,.681)
    layer('up',1.51,.294)
    layer(respeed(bank['rotor'],1.104),1.032,.379)
    layer(horn(116.54,1.711,.786),1.453,.63)
    boom(1.466,58.,.737)
    layer(motion(1.078,113,488,2.32),1.37,.412)
    layer(fly(1.28,.633,212),1.384,.939)
    # Two depth passes and a short accelerating pulse.
    layer(horn(82.407,1.504,.935),2.234,.644)
    boom(2.234,40,.752)
    for i,at in enumerate([2.232,2.531,2.813,3.051,3.233,3.364]):
        a=seconds(.317)
        x=np.tanh(1.622*thunk(a,78+i*13,82,.072)+.225*contact(a,729,.019))
        layer(x,at,.588)
        layer("nav",at,.149)
    layer(fly(.881,.426,338,-1),2.177,.528)
    layer(fly(1.271,.598,319,1),2.385,.604)
    layer(fly(1.416,.63,237,1),2.513,.826)
    layer(motion(.837,277,1132,.831),2.711,.184)
    # Pull the room out, leaving only the hand and the latch.
    y*=np.interp(t,[0,3.334,3.494,3.762,4.173,4.623,5],[1,1,.17,.071,.013,.022,0])[:,None]
    layer("up",3.514,.578,-.247)
    layer(respeed(bank['swap'],.837),3.612,.638)
    layer(respeed(bank['seal'],.947),3.891,.705)
    layer('ready',3.964,.419)
    layer(motion(.477,286,954,.412),3.671,.159)
    # Frame 254. Debris carries on through the handoff to play.
    fire=254/60
    layer('pulse1',fire,1.847)
    layer(respeed(bank['pulse0'],.626),fire+.017,1.323)
    boom(fire+.042,41.,1.363)
    layer('burst',fire+.04,1.107)
    layer(respeed(bank['burst'],.747),fire+.123,.87)
    layer(horn(77.782,1.621,.824),fire+.094,.691)
    layer('kill',fire+.071,.484)
    layer(respeed(bank['core'],.657),fire+.116,.467)
    layer(fly(.674,.541,764,-1),fire+.166,.319)
    layer(respeed(bank['chip1'],.822),fire+.469,.477)
    # Glue the bass without blunting the leading edge.
    y=high(y,25)
    y=np.tanh(y*.827)+.047*high(y,1460)
    y=save('intro',tail(y,.1,.009),.898,.037,0)
    sf.write(work/'intro.wav',y,RATE,subtype='PCM_24')
    print("Intro levels every 250ms (dBFS)",[round(20*np.log10(rms(c))) for c in np.split(y,20)])


def rupture():
    """Alternate Vesper breakups. A falling motor note trails a short air shock."""
    rng.bit_generator.state = np.random.default_rng(31548).bit_generator.state
    for i, size in enumerate((.865, 1.17)):
        t = seconds(1.6)
        air = color(t, 62, 187)*envelope(t, .003, .127*size)
        air += .45*color(t, 132, 625)*envelope(t, .0011, .088)
        air += .31*color(t, 771, 6463)*envelope(t, .001, .054)
        air += .24*color(t, 318, 1131)*envelope(t, .005, .081, .085)
        shock = thunk(t, 53*size, 287, .14) + .38*thunk(t, 133, 537, .07)
        wind = .26*color(t, 41, 167)*envelope(t, .034, .299, .089)
        body = np.tanh(air*1.07 + shock*1.44) + .69*low(shock, 122) + wind
        stereo_hit = room(body, .49)
        # One duct spins down closer to the listener.
        whir = sine(118*size+1232*np.exp(-t/(.174*size)))
        whir += .46*sine(151*size+2613*np.exp(-t/(.185*size)))
        whir = whir*envelope(t, .074, .161)*(1+.43*tone(17*size,t))
        place(stereo_hit, whir, .031, .234, .53 if i else -.49)
        for k in range(33):
            at = .032+rng.exponential(.179)
            strength = (.23 if k%4 else .16)*np.exp(-at*2.7)
            side = rng.uniform(-.88,.88)
            tick = seconds(.25)
            spark = color(tick, 2217, 9738)*envelope(tick,.0001,rng.uniform(.001,.008))
            spark += .71*thunk(tick,rng.uniform(320,733),543,.013)
            if k%3 == 0:
                spark += .59*clink(tick,rng.uniform(661,2451),.037)
            place(stereo_hit,spark,at,strength,side)
        save('rupture'+str(i),stereo_hit,.929,.116,.71)


def main():
    for i in range(4):
        pulse(i)
    burst()
    movement()
    environment()
    interface()
    print("Deck, effects and controls rendered")
    for line in ['second','last','complete']:
        voice(line)
    trailer()
    anthem()
    rupture()
    print(f"{len(bank)} sounds at {RATE} Hz")


if __name__=='__main__':
    main()
