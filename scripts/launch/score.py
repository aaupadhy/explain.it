"""JUST THAT PART, 37 bars of original dubstep. All sound sources are synthesized."""
from pathlib import Path
import argparse
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
import soundfile as sf

parser = argparse.ArgumentParser()
parser.add_argument('--output', type=Path, default=Path('.local/launch'))
parser.add_argument('--remix', action='store_true', help='Extra distorted bass and break edits')
args = parser.parse_args()
if args.remix and args.output == Path('.local/launch'):
    args.output /= 'remix'
args.output.mkdir(parents=True, exist_ok=True)
sr = 48000
beat = 60 / 150
duration = 148 * beat
rng = np.random.default_rng(148759)
pi = np.pi
tau = 2 * pi
root = 43.65353

def timeline(d):
    return np.arange(round(d * sr)) / sr

def db(n):
    return 10 ** (n / 20)

def noise(x):
    return rng.standard_normal(len(x))

def filt(x, kind, freq, n=2):
    return sosfilt(butter(n, freq, kind, fs=sr, output='sos'), x, axis=0)

def hp(x, freq, n=2):
    return filt(x, 'highpass', freq, n)

def lp(x, freq, n=2):
    return filt(x, 'lowpass', freq, n)

def bp(x, freq, n=2):
    return filt(x, 'bandpass', freq, n)

def gate(t, attack=.002, release=.015):
    return np.clip(t / attack, 0, 1) * np.clip((t[-1] - t) / release, 0, 1)

def wave(freq):
    return tau / sr * np.cumsum(freq)

def tone(a):
    return np.sin(a)

def rms(x):
    return np.sqrt(np.mean(x ** 2) + 1e-12)

def unit(x, amount=1.0):
    return x * (amount / rms(x))

def sides(a, b):
    return np.column_stack([a, b])

def bus():
    return np.zeros((round(sr * duration), 2), dtype='float64')

drums, sub, bass, guitars, texture, impacts, space = [bus() for i in range(7)]
duck = np.ones(len(sub))

def place(track, at, x, gain=1, pan=0, room=0.0):
    i = round(beat * at * sr)
    if i >= len(track):
        return
    pan = np.clip(pan, -.99, .99)
    if x.ndim == 1:
        x = x[:, None]
    part = x[max(0, -i):min(len(x), len(track)-i)] * (gain * np.sqrt([1-pan, 1+pan]))
    start = max(i, 0)
    track[start:start+len(part)] += part
    if room:
        space[start:start+len(part)] += room * part

def duck_at(at, length=.125, amt=.9):
    i = round(beat * at * sr)
    t = timeline(length)
    shape = (1 - np.minimum(1, (t / length) ** 1.75)) * amt
    u = duck[i:i+len(t)]
    np.minimum(u, 1-shape[:len(u)], out=u)

# The music alternates very short tightly gated metal drums and drawn out
# half-time snare tails. The sub drops for the transient of every kick.
def kick(b, gain=1, short=False):
    t = timeline(.24 if short else .49)
    freq = 50.5 + 179 * np.exp(-t*57) + 1280 * np.exp(-t*450) + 34*np.exp(-t*15)
    p = wave(freq)
    body = (tone(p)+.21*tone(2*p-.07)+.075*tone(3*p-.19))*np.exp(-t*(20 if short else 11))
    click = (tone(970*tau*t)+.8*hp(noise(t),2300))*np.exp(-t*193)
    beater = bp(noise(t), [3100,6100]) * np.exp(-t*76)
    x = np.tanh(2.9*body+.85*click+.55*beater)*gate(t,.00028,.025)
    place(drums,b,x,1.03*gain,room=.07)
    duck_at(b,.115 if short else .155,.96)

def snare(b, gain=1, ghost=False):
    t = timeline(.44 if ghost else .71)
    p = wave(189 + 46*np.exp(-t*24) + 1015*np.exp(-t*211))
    ring = (tone(p)+.47*tone(p*1.808)+.16*tone(p*3.2))*np.exp(-t*(33 if ghost else 18))
    smack = bp(noise(t), [730,4300]) * np.exp(-t*30)
    foley = hp(noise(t),550)
    wires = (foley+.47*hp(noise(t),5200)) * np.exp(-t*(25 if ghost else 7.8))
    flam = np.zeros_like(t)
    for offset, a, length in [(.003, .62, 84), (.011,.38,105),(.020,.5,37),(.036,.21,12)]:
        flam += np.exp(-np.maximum(0,t-offset)*length)*(t>offset)*a
    x = ring*1.23 + smack*1.55 + wires*.32 + bp(noise(t),[860,9000])*flam
    x = hp(np.tanh(x*2.1),115)*gate(t,.00022,.075)
    place(drums,b,x,gain*.94,room=.15 if ghost else .56)
    if not ghost:
        duck_at(b,.095,.77)

def metal(b, gain=.13, length=.084, pan=0, crash=False):
    t = timeline(length)
    hit = sum(np.sign(tone(tau*f*t + rng.uniform(0, tau))) for f in (1672,2137,3017,3961,5330,7371))
    ring = .12*hit + (.8 if crash else .51)*noise(t)
    x = hp(lp(ring,15300),4900 if crash else 7200)
    if crash:
        x += bp(noise(t),[2450,4200])*.44
    env = (.52*np.exp(-t*88)+.55*np.exp(-t*3/length))
    place(drums,b,x*env*gate(t,.0007,.01),gain,pan,room=.17)

def bell(b, n, gain=.1, length=1.2, pan=0):
    t = timeline(length)
    f = root * 2 ** (n/12)
    x = sum(tone(tau*f*r*t + .023*tone(53*t))*a*np.exp(-t*e)
        for r,a,e in [(1,1,3.1),(2.011,.32,4.3),(2.937,.15,6.8),(5.454,.059,11),(7.58,.05,9)])
    x += bp(noise(t),[2200,6400])*.53*np.exp(-t*150)
    place(texture,b,x*gate(t,.0007,.22),gain,pan,room=.85)

def coin(b, gain, n=0, pan=0):
    t = timeline(.22)
    x = sum(a*tone(tau*f*(2**(n/12))*t)*np.exp(-t*d) for f,a,d in
            [(1223,.87,56),(2910,.56,41),(4220,.37,47),(7553,.27,77)])
    x += np.exp(-t*94)*bp(noise(t),[980,7600])
    place(impacts,b,np.tanh(1.4*x)*gate(t,.00016),gain,pan,room=.4)

def scrape(b, beats, gain=.21, pan=0, reverse=False):
    t = timeline(beats*beat)
    u = t / t[-1]
    body = wave(285 * 2 ** (u*2.43 + .13*tone(t*38)) + 317*lp(noise(t),230))
    x = bp(noise(t),[800,7200]) + .95*tone(body+1.8*tone(body*1.61))
    x = hp(np.tanh(1.7*x),820)
    x *= u**2 * gate(t,.01,.003)
    place(impacts,b,x[::-1] if reverse else x,gain,pan,.36)

def sweep(b,beats,gain=.3,reverse=False):
    t = timeline(beats*beat)
    u = t/t[-1]
    def side():
        w = noise(t)
        return (bp(w,[350,2800])*2 + bp(w,[2300,8900])*u + lp(w,400)*5) * u**2.8 * gate(t,.04,.005)
    x = sides(side(),side())
    place(impacts,b,x[::-1] if reverse else x,gain,room=.2)

def boom(b, gain=.65, length=1.6):
    t=timeline(length)
    ph=wave(29+78*np.exp(-t*3.8)+427*np.exp(-t*44))
    x = tone(ph)+.26*tone(ph*2)+.15*tone(ph*3)+lp(noise(t),310)*1.7
    place(impacts,b,np.tanh(x*1.5)*np.exp(-t/length*3.6)*gate(t,.001,.04),gain,room=.26)

def whine(b, beats, gain):
    t=timeline(beats*beat)
    u=t/t[-1]
    def part(delta):
        p=wave((root*2+delta)*(2**(2.4*u**1.7)))
        return (tone(p*2+tone(p*1.5)*u*3)+.61*tone(p*3)+.18*tone(p*5))*u**1.2*gate(t,.18,.008)
    place(impacts,b,sides(part(-.8),part(.7)),gain,room=.24)

# Each bass hit has a clean mono sine below the kick, a dirty phase-modulated
# center and a wide pair of detuned teeth. Move three spectral peaks on the
# same envelope as the pitch. Overlap-add keeps the filter sweeps continuous.
def mouth(x, shape, vowel, side):
    n=1024
    hop=128
    padded=np.pad(x,n)
    frames=np.lib.stride_tricks.sliding_window_view(padded,n)[::hop]
    window=np.hanning(n)**.5
    spectrum=np.fft.rfft(frames*window,axis=1)
    freq=np.fft.rfftfreq(n,1/sr)
    centers=np.clip(np.arange(len(frames))*hop-n//2,0,len(x)-1)
    z=shape[centers,None]
    wide=(1+.017*side)
    def formant(f,w):
        return np.exp(-.5*((freq[None,:]-f*wide)/w)**2)
    if vowel=='jaw':
        body=1.23*formant(170+z*414,85+68*z)
        edge=2.0*formant(566+z*1203,138+86*z)+.71*formant(1140+z*2400,250)
    elif vowel=='metal':
        body=1.0*formant(238+z*132,86)
        edge=1.18*formant(1570-1025*z,130)+2.2*formant(1140+2150*z,190+84*z)
    elif vowel=='wire':
        body=1.36*formant(146+z*186,89)
        edge=1.85*formant(425+2100*z,120+.08*(425+2100*z))+.46*formant(3900-1920*z,370)
    else:
        body=1.3*formant(215+z*96,81)
        edge=1.8*formant(1130-623*z,128)+1.75*formant(2770-1410*z,231)
    filt=.063+body+edge
    filt*=.15+.85*np.clip((freq[None,:]-85)/62,0,1)
    frames=np.fft.irfft(spectrum*filt,axis=1)*window
    result=np.zeros_like(padded)
    for k,part in enumerate(frames):result[k*hop:k*hop+n]+=part
    return result[n:-n]*2*hop/n


def low(b,n,length,level=.68,slide=0):
    t=timeline(length*beat)
    u=t/t[-1]
    f=root*2**((n+slide*u**3)/12)*(1+.074*np.exp(-41*t))
    phase=wave(f)
    raw=tone(phase)+.18*tone(phase*2-.19)+.08*tone(phase*3-.32)
    place(sub,b,np.tanh(1.34*raw)*gate(t,.005,min(.055,t[-1]*.23)),level)


def lurch(b,n,length,vowel,shape,gain=.6,slide=0,lowgain=.91,stops=0):
    t=timeline(length*beat)
    u=t/t[-1]
    z=np.interp(u,np.linspace(0,1,len(shape)),shape)
    z=.5-.5*np.cos(z*pi)
    pitch=n+.17*tone(4.39*t*tau+1)+slide*u**3
    f=root*2**(pitch/12)*(1+.30*np.exp(-123*t))
    p=wave(f)
    if lowgain:low(b,n,length,lowgain,slide)
    glottis=.64+.36*np.abs(np.cos(tau*(t*4.1+z*.11)))
    center=tone(2*p+.99*tone(p*3.004))+.57*tone(3.001*p+2.26*tone(p*5))
    def layer(side):
        ph=p*(1+side*.0047)
        carrier=tone(ph*2.0022+(.55+2.05*z)*tone(ph*3.002))
        reese=2*(ph/pi%1)-1+2*((p/pi*1.009+side*.18)%1)-1
        overdrive=tone(ph*2+tone(ph*(4.002 if vowel=='wire' else 3.007)+.36*carrier)*(3.2+z*7.1))
        teeth=tone(ph*7.001+3.08*tone(ph*4+z*3))
        raw=(.64*center+.69*carrier+.67*overdrive+.34*reese+.32*teeth)
        # The read head crosses a short comb delay, giving the metallic tearing edge.
        delay=sr*(.00051+.0032*(1-z)**1.3+.00012*side*tone(t*18))
        comb=np.interp(np.arange(len(t))-delay,np.arange(len(t)),raw,left=0)
        wet=hp(np.tanh(2.2*(raw-.73*comb)),100)
        wet=mouth(wet,z,vowel,side)
        driven=np.tanh(4.1*wet+.34*bp(noise(t),[1100,3700])*(.1+z*.43))
        driven=hp(lp(driven,7180),116)
        return unit(driven+.47*bp(driven,[131,480]),.52)
    y=sides(layer(-1),layer(1))
    envelope=gate(t,.0023,min(.036,t[-1]*.25))*(.67+.28*z+.14*glottis)
    if stops:envelope*=np.clip(1.3+1.42*np.cos(tau*stops*u),.05,1)
    place(bass,b,y*envelope[:,None],gain,room=.101)


def stab(b,n,beats=.42,gain=.13,pan=0):
    t=timeline(beats*beat)
    f=root*2**(n/12)
    p=wave(f*(1+.064*np.exp(-t*96)-.015*tone(t*17)))
    y=tone(p+2.1*tone(1.999*p))+.51*tone(p*1.498)+.33*tone(p*2.015)
    y=lp(hp(np.tanh(y*2.28),142),2800)*np.exp(-4*t/t[-1])*gate(t,.0009,.018)
    place(texture,b,y,gain,pan,.42)
    place(texture,b+.741,y,gain*.27,-pan,.72)
    place(texture,b+1.49,y,gain*.095,pan,.52)


def rim(b,g=.38,pan=0):
    t=timeline(.163)
    p=tau*(437+36*np.exp(-t*23))*t
    x=(tone(p)+.6*tone(2.064*p)+.47*tone(3.883*p))*np.exp(-t*55)
    x+=hp(noise(t),1690)*np.exp(-t*163)
    place(drums,b,np.tanh(x*1.38)*gate(t,.0004,.04),g,pan,.31)


def chop(b,g=.7,bend=1):
    t=timeline(.286)
    ph=wave(84+957*np.exp(-12*t)*bend+lp(noise(t),120)*374)
    x=np.tanh(1.7*tone(ph+.43*tone(ph*5.4))+.38*hp(noise(t),4200))
    place(impacts,b,hp(x,182)*np.exp(-t*11)*gate(t,.0006,.04),g,room=.22)


def skank(b,level=1,fill=False):
    # Eighth-note swing with a quicker ghost in front of the one.
    for i in range(8):
        at=b+i*.5+.041*(i%2)
        metal(at,level*(.158 if i%2 else .26),.062 if i%2 else .13,.35*(-1)**i)
    metal(b+1.74,.128*level,.08,-.54)
    metal(b+3.72,.11*level,.14,.34)
    if fill:
        for i in range(3):metal(b+3.5+i/6,.18*level,.056,-.28+i*.26)


def slam(b,pattern,level=1):
    for d in pattern:kick(b+abs(d),(.82 if d<0 else 1.03)*level,d<0)
    skank(b,level,True)
    snare(b+2,1.05*level)
    rim(b+2.032,.43*level,-.13)
    metal(b+2.01,.39*level,.264,.4,True)
    rim(b+3.76,.2*level,.43)

def held(b,beats,notes,gain=.09):
    t=timeline(beats*beat)
    def layer(side):
        s=np.zeros_like(t)
        for i,n in enumerate(notes):
            f=root*2**(n/12)
            p=tau*(f+side*rng.uniform(.14,.78))*t+.04*tone(t*rng.uniform(1,12))
            s+=(tone(p)+tone(p*2)*.17+.081*tone(p*4))/(i+1)**.32
        return s*gate(t,.46,.52)
    place(texture,b,sides(layer(1),layer(-1)),gain,room=.39)

def crash(at,gt=.83):
    metal(at,gt,1.6,-.51,True)
    metal(at+.015,gt*.81,1.15,.62,True)
    sweep(at,2.9,gt*.52,True)

# 01. Open mid-riff. Leave a hole on "interrupt".
boom(0,.5,1.04)
for b in [0,4]:
    kick(b,.84);snare(b+2,.69);skank(b,.57)
for b,n,l,v,z,amt,fall in [
 (0,0,1.84,'jaw',[1,.07,.81,.04],.45,-2),
 (2.05,0,1.23,'metal',[.19,.91,.16],.29,-6),
 (3.57,7,.35,'wire',[.75,.06],.32,-1),
 (4,0,1.42,'wire',[.06,.92,.3,.75],.41,-2),
 (5.5,0,.48,'metal',[.94,0],.24,-2),
 (6.18,3,1.57,'mouth',[.21,.73,.19],.29,-3)]:
    lurch(b,n,l,v,z,amt,fall,.63)
for b,n in [(0,24),(1.58,27),(3.61,31),(5,24),(6.54,31)]:stab(b,n,.51,.159,-.32)
chop(7.77,.42)
scrape(9.05,.94,.32)

# 02. The dry type clicks grow into a two-step rhythm.
for b in [10,14,18,22,26,30]:
    skank(b,.48,False)
    kick(b,.69,True)
    kick(b+1.72,.52,True)
    rim(b+2,.44,-.1)
    snare(b+2,.32,True)
    metal(b+2.58,.31,.22,.23,True)
    low(b,-1 if b==18 else 0,1.51,.52,-.7)
    low(b+2.62,3 if b<22 else 1,.93,.44,-2)
for b in [10.52,11.73,13.38,13.75,14.54,15.15,15.34,16.27,16.53,17.58,19.44,20.2,21.01,22.27,23.21,23.4,24.06]:
    rim(b,rng.uniform(.09,.206),rng.uniform(-.44,.44))
for b,n in [(10,24),(12.52,31),(14,27),(15.76,36),(18,24),(20.62,25),(22.55,19)]:
    stab(b,n,.67,.19,.23)
held(9.96,8,[12,19,27,34],.044)
held(17.95,6.7,[13,20,24,32],.058)
sweep(21.9,2.7,.29)
for i in range(6):coin(24.7+.33*i,.126,[-12,-9,-5,0,3,7][i],(i-2.5)*.14)
kick(24.65,.52);boom(24.65,.32,1)
held(24.68,8.7,[0,15,24,34,37],.067)
for b in [25.85,27.64,29.65,31.18]:lurch(b,0,.47,'mouth',[.09,.5,.04],.17,-4,.51)
chop(32.43,.34,.76)
bell(33.42,26,.12,1.46,.41)

# 03. Collapse the beat to a pulse when the learner gets lost.
held(35.71,6.6,[12,19,27,31,37],.079)
low(36,0,4.75,.41,0)
kick(36,.69);bell(36,36,.11,.9,-.36)
coin(38.48,.104,0,.59)
scrape(40.79,1.09,.25)
chop(41.9,.59)
boom(42,.64)
for b in [43.93,44.29,44.75,45.19,45.60,46.11,46.58,46.86,47.13,47.68,48.39]:
    rim(b,.19+.045*tone(b*8),rng.uniform(-.68,.65))
rim(48.65,.49);coin(49.29,.23,4)
held(49.23,8.9,[12,19,27,38],.062)
for b,n in [(49.57,15),(51.8,19),(53.51,22),(55.02,24),(56.71,27),(57.84,31)]:stab(b,n,.59,.119,-.34)
low(49.43,0,3.22,.414)
low(53.5,3,2.8,.37,-1)
sweep(55.1,3.26,.37)
rim(58.36,.46,-.15);coin(58.41,.26,-3);kick(58.54,.78)
for i in range(5):scrape(59.34+i*.395,.39,.24+.01*i,-.61+i*.29,True)
low(58.66,0,4.62,.56,-5)
sweep(61.12,2.83,.39)
for i in range(4):rim(62.01+.5*i,.22+.07*i,.28-.15*i)

# 04. Four discrete ticks become a snare roll. The bass waits for "just that part".
kick(64,.75);boom(64,.41)
held(64,7.3,[12,19,27,36],.058)
held(71.26,8,[8,20,27,34],.074)
for b,n in [(64.33,24),(66.06,31),(68.62,27),(71,36)]:bell(b,n,.17,.74,-.23)
for j in range(16):coin(72.15+j*.233,.049+.02*(j%4==0),[0,5,7,12][j%4],(j%4-1.5)*.46)
for j in range(4):coin(76.3+j*.423,.137,-3+j*3,(j-1.5)*.29)
for b in [64,68,72,76]:
    low(b,0,2.8,.47,-1)
    if b>64:kick(b,.65)
    rim(b+2,.26)
    skank(b,.367)
for j in range(8):snare(77.62+j*.498,.15+j*.047,True)
for j in range(6):snare(81.47+j*.159,.19+j*.042,True)
sweep(74.3,8,.258)
whine(77.27,5.12,.117)
chop(81.5,.29,.49)

# 05. First drop. A falling bass, a metallic answer, silence and a square triplet.
for at,pat in [(84,[0,-.76,1.5,2.8]),(88,[0,1.26,2.62,-3.52])]:slam(at,pat)
crash(84,.76)
for b,n,l,v,z,g,d,chops in [
 (84,0,1.47,'jaw',[1,.12,.83,.08],.92,-3,0),
 (85.49,0,.48,'wire',[.7,.15],.84,-4,0),
 (86.09,0,.61,'metal',[.07,1,.14],.83,3,0),
 (86.77,3,1.09,'mouth',[.76,.23,.87,.13],.86,-7,0),
 (88,0,1.19,'wire',[.03,.99,.24,.08],.94,0,0),
 (89.22,0,.63,'mouth',[1,.1],.82,-1,0),
 (90.12,5,.44,'metal',[.89,.15],.78,-4,0),
 (90.62,3,.98,'jaw',[.81,.12,.93],.78,-4,3)]:
    lurch(b,n,l,v,z,g,d,.96,chops)
sweep(91.24,.74,.38)
chop(91.72,.53)
boom(92,.49)
for b in [92.07,94.09]:rim(b,.22);stab(b,24,.6,.14)

# 06. Change the rule. Repeat the same motif one octave lower.
for b,n in [(96,0),(105,-12)]:
    kick(b,.73);low(b,0,3.68,.51,-1)
    held(b,7.74,[12,27,31,39],.062)
    for d,m in [(0,36),(1.52,43),(3.61,39),(4.52,36),(5.5,34)]:stab(b+d,n+m,.72,.122,.27)
    for j in range(2):skank(b+4*j,.427)
    for d in [2,6]:snare(b+d,.31,True)
    kick(b+4,.61,True)
    low(b+4,3,2.64,.49,-2)
    sweep(b+7.36,.68,.31)
scrape(104.21,.75,.22)
for i,b in enumerate([113.02,115.13,116.93,118]):
    kick(b,.59+.06*i,True)
    kick(b+.29,.49+.03*i,True)
for i in range(7):snare(116.09+i*.398,.14+i*.055,True)
for i in range(5):metal(118.31+i*.129,.31+i*.021,.095,-.26+i*.115)
whine(114.5,4.68,.155)
sweep(115.54,3.51,.36)
scrape(118.45,.64,.38)

# 07. Slower, deeper second drop. Sixteenth-note responses trade places
# with the downbeat. Duck the growls around the final spoken invitation.
for at,pat in [(120,[0,1.51,-2.78,3.54]),(124,[0,-.75,1.51,2.53,-3.54]),
               (128,[0,1.35,2.72,-3.44]),(132,[0,1.53,2.85])]:slam(at,pat,.96 if at<132 else .74)
crash(120,.79)
crash(128,.5)
for b,n,l,v,z,g,d,chops in [
 (120,0,1.47,'mouth',[.1,.96,.83,.06],1.03,-1,0),
 (121.5,0,.45,'jaw',[.96,.16],.92,0,0),
 (122.09,0,.62,'metal',[.88,.02],.95,-4,0),
 (122.75,0,1.12,'wire',[.25,1,.08,.75,.12],.97,-5,0),
 (124,0,.64,'metal',[1,.22],.9,-1,0),
 (124.74,3,.68,'metal',[1,.22],.94,0,0),
 (125.5,0,.48,'mouth',[.7,.12],.83,-4,0),
 (126.15,0,1.63,'jaw',[.08,.8,.21,1,.1],1,-6,4),
 (128,-2,1.28,'wire',[.1,.97,.11,.79],1.01,3,0),
 (129.38,0,.49,'jaw',[1,.12],.69,-2,0),
 (130.12,7,.57,'mouth',[.92,.05],.53,-6,0),
 (130.76,0,1.13,'jaw',[.92,.17,.6,.11],.43,-2,0),
 (132,0,1.46,'wire',[.12,.77,.08],.36,-1,0),
 (133.53,0,.44,'jaw',[.89,.1],.43,-1,0),
 (134.1,3,1.8,'mouth',[.05,.72,.21,.65],.42,-4,3)]:
    lurch(b,n,l,v,z,g,d,.95 if b<130 else .61,chops)
for b in [121.42,125.48,127.77,131.72]:chop(b,.28,.59)
for b,n in [(136,0),(137.44,7),(138.72,3),(140.1,0)]:
    kick(b,.72,True)
    lurch(b,n,.84,'mouth',[.05,.77,.05],.33,-5,.56)
    stab(b,n+24,.84,.16,-.16)
sweep(139.31,1.63,.33)
boom(141,.66,2.4)
bell(141,31,.14,2.4,-.39);bell(141.08,43,.1,1.32,.45)
held(140.81,6.73,[0,12,19,27,34],.068)
low(141,0,5.83,.49,0)
coin(146.82,.216,7)

def room_ir(d, early):
    t=timeline(d)
    field = (np.exp(-t*7/d)*np.minimum(1,t/.009))*noise(t)
    field[:round(early*sr)]=0
    field=bp(field,[250,6450])
    return field/(np.linalg.norm(field)+1e-10)

def echo(source):
    out=bus()
    for i in [0,1]:
        x=source[:,i]+.24*source[:,1-i]
        out[:,i]=fftconvolve(x,room_ir(1.08,.018+i*.006),mode='full')[:len(source)]
    return out

def saturate(x):
    return np.tanh(x*1.23)/1.12

ambience=echo(space)
music=(.93*saturate(drums)+sub*.77*duck[:,None]+
    bass*.99*(.25+.75*duck[:,None])+texture+impacts*.86+.46*ambience)
if args.remix:
    # Split off the lower mids for parallel distortion, leaving the sub
    # centered. Gate only the extra layer, so the original drums punch through.
    seconds = timeline(duration)
    beats = seconds / beat
    drive = np.zeros_like(beats)
    for start, end in [(84,91.72),(120,129.41)]:
        drive += np.interp(beats,[start-.005,start+.04,end-.22,end],[0,1,1,0])
    mid = sosfilt(butter(3,[100,620],btype='bandpass',fs=sr,output='sos'),bass,axis=0)
    grind = np.tanh(mid*6.2+np.roll(mid,151,axis=0)*2.5)
    grind = sosfilt(butter(2,[132,3250],btype='bandpass',fs=sr,output='sos'),grind,axis=0)
    gate_hz = np.where(beats < 88, 2, np.where(beats < 124, 3, 4))
    chatter = .68 + .32 * np.cos(tau*beats*gate_hz)
    music += (.46*grind*(chatter*duck)[:,None]+.13*drums+.1*sub)*drive[:,None]
music=lp(hp(music,28),18100)
timeline_s=timeline(duration)
# Audible negative space before both cuts.
gaps=[(8.21,8.67,.08),(32.93,33.29,.19),(82.64,83.98,.047),(91.73,91.99,.25),(119.11,119.98,.027)]
for a,b,d in gaps:
    cut=np.interp(timeline_s,[beat*a-.015,beat*a+.017,beat*b-.005,beat*b],[1,d,d,1])
    music*=cut[:,None]
music*=gate(timeline_s,.006,.34)[:,None]
music=np.tanh(music*1.11)
for first,last in [(0,10),(10,33),(36,42),(42,64),(64,83),(84,92),(92,120),(120,130),(130,140),(141,148)]:
    segment=music[round(sr*beat*first):round(sr*beat*last)]
    print(first,last,'rms',round(20*np.log10(rms(segment)),2))
sf.write(args.output/'score.wav',music*.875,sr,subtype='PCM_24')
