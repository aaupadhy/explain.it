"""Fit the voice edit to 148 beats. Build captions, stems and an AAC-safe stereo master."""
from pathlib import Path
import argparse
import numpy as np
import subprocess as sp
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, sosfilt
import soundfile as sf

options=argparse.ArgumentParser()
options.add_argument('--dialogue',action='store_true',help='Audition the spoken edit before scoring')
options.add_argument('--remix', action='store_true', help='Cut the alternate Brian reading against the same edit')
args=options.parse_args()
here=Path('.local/launch')
release=Path('.local/release')
source=release/'elevenlabs'
outdir=here/'remix' if args.remix else here
outdir.mkdir(parents=True, exist_ok=True)
studio=here/'spoken'
rate=48000
time=np.arange(round(59.2*rate))/rate
voice=np.zeros_like(time)
db=lambda x:10**(x/20)
to_db=lambda x:20*np.log10(np.maximum(1e-8,x))
track=[]

def dialogue(path, start, cut, length, target=-16.1,pace=1):
    samples=sp.check_output(['ffmpeg','-loglevel','error','-ss',str(cut),'-i',str(path),'-vn',
        '-af',f'atrim=duration={length},atempo={pace},aresample={rate}','-ac','1','-ar',str(rate),'-f','f32le','-'])
    x=np.frombuffer(samples,dtype=np.float32).astype(float)
    x=sosfilt(butter(2,86,btype='highpass',fs=rate,output='sos'),x)
    level=np.sqrt(np.maximum(0,uniform_filter1d(x*x,size=1440)))
    voiced=x[level>np.max(level)*.09]
    gain=target-to_db(np.sqrt(np.mean(voiced**2)))
    x=x*db(gain)
    tip=290
    x[:tip]*=np.linspace(0,1,tip)
    x[-tip:]*=np.linspace(1,0,tip)
    x=np.tanh(x*1.36)/1.25
    first=round(start*rate)
    end=first+len(x)
    if end>len(voice) or (track and first<track[-1][1]):
        raise RuntimeError(f'Overlapping edit at {start} for {path.stem} ending at {end/rate}')
    voice[first:end]=x
    track.append((first,end,path.stem))
    print(path.stem,round(start,2),round(end/rate,2),round(gain,2))

# River tells the story. Chris is heard only inside the actual lectures.
intro=release/'four-cents.mp4'
if args.remix:
    # The alternate read is one file. Preserve the silences at the question
    # and the two drops. The same lecture audio carries the worked example.
    lead=outdir/'brian.mp3'
    dialogue(lead,.055,0,1.046)
    dialogue(lead,1.108,1.248,2.756,-15.9,.967)
    dialogue(lead,4.09,4.373,3.27)
    dialogue(lead,7.69,7.896,2.406,-15.9,1.1)
    dialogue(lead,9.89,10.942,4.48,-15.9,1.015)
    dialogue(intro,14.40,6.46,2.39,-15.9)
    dialogue(lead,16.84,15.85,.86,-15.45)
    dialogue(lead,18.04,17.318,1.68,-15.45)
    dialogue(lead,19.76,19.28,3.47,-15.83)
    dialogue(lead,23.41,23.14,1.87,-15.83)
    dialogue(intro,25.61,13.47,7.00,-15.8,1.013)
    dialogue(lead,32.60,25.31,.86,-15.15)
    dialogue(lead,36.69,26.58,1.53,-15.62)
    dialogue(source/'knobs.mp4',38.50,5.481,3.394,-15.84)
    dialogue(source/'metric.mp4',42.013,18.417,3.166,-15.63)
    dialogue(lead,45.24,28.68,2.14,-15.2)
    dialogue(lead,51.80,31.015,2.46,-15.3)
    dialogue(lead,54.46,33.74,2.09,-15.6,1.025)
    dialogue(lead,56.51,36.13,3.22,-15.55,1.219)
else:
    dialogue(studio/'start.wav',.095,0,10.423,-15.85,1.074)
    dialogue(studio/'intro.wav',9.91,12.08,4.744,-15.85,1.096)
    dialogue(intro,14.40,6.46,2.39,-15.9)
    dialogue(here/'river.mp3',16.86,0,2.89,-15.55)
    dialogue(studio/'click.wav',19.85,0,5.776,-15.82,1.058)
    dialogue(intro,25.61,13.47,7.00,-15.8,1.013)
    dialogue(studio/'click.wav',32.59,5.84,1.055,-15.38,1.1)
    dialogue(studio/'depth.wav',36.715,0,1.795,-15.7,1.105)
    dialogue(source/'knobs.mp4',38.50,5.481,3.394,-15.84)
    dialogue(source/'metric.mp4',42.013,18.417,3.166,-15.63)
    dialogue(studio/'outro.wav',45.255,0,2.337,-15.26,1.061)
    dialogue(studio/'outro.wav',51.82,2.419,2.77,-15.34,1.108)
    dialogue(studio/'outro.wav',54.487,5.313,5.11,-15.75,1.122)

lines=[
 (.095,1.24,'Explain.it turns'),
 (1.24,2.912,'one prompt into a video course'),
 (2.912,4.015,'you can interrupt.'),
 (4.15,5.517,'I asked my AI agent'),
 (5.517,7.595,'to teach me convex optimization.'),
 (7.735,8.772,'I know calculus.'),
 (8.884,9.8,'Show me the proofs.'),
 (9.96,11.531,'I got six short lessons.'),
 (11.78,13.136,'Halfway through lesson two,'),
 (13.136,14.26,'I got lost.'),
 (14.46,16.67,'This time it’s just four cents.'),
 (16.86,19.74,'Wait, wait. Where did the four cents come from?'),
 (19.85,21.22,'It answers right here.'),
 (21.395,23.454,'I click “Show this in the video.”'),
 (23.56,25.258,'And it animates the missing step.'),
 (25.89,27.958,'Well, from ten down to six,'),
 (27.958,29.697,'we save four dollars.'),
 (29.765,31.176,'Take one percent of that.'),
 (31.208,32.37,'Four cents.'),
 (32.66,33.542,'Just that part.'),
 (33.603,36.64,'[Bass drops]'),
 (36.715,38.336,'I can change the level, too.'),
 (38.50,40.465,'The blue knob counts double.'),
 (40.465,41.795,'What’s my score?'),
 (42.013,44.077,'Cost is twice the first coordinate'),
 (44.077,45.163,'plus the second.'),
 (45.255,47.464,'My agent picks the tools for each shot.'),
 (47.985,51.756,'[Distorted bass and drums]'),
 (51.874,53.081,'I can bring my own models,'),
 (53.081,54.283,'and my own voices.'),
 (54.55,56.229,'Explain.it is open source.'),
 (56.549,57.647,'Give your agent the repo,'),
 (57.647,59.04,'and tell it what you want to learn.')]
def stamp(s):
    return '00:00:%06.3f'%s

release.mkdir(parents=True,exist_ok=True)
captions=outdir/'explain-it.vtt' if args.remix else release/'explain-it-recut.vtt'
if args.remix:
    lines[0:3]=[(.075,1.64,'Explain.it turns'),(1.64,3.06,'one prompt into a video course'),(3.06,3.96,'you can interrupt.')]
    lines[11:12]=[(16.86,17.61,'Wait, wait.'),(18.08,19.64,'Where did the four cents come from?')]
captions.write_text('WEBVTT\n\n'+'\n\n'.join(stamp(a)+' --> '+stamp(b)+'\n'+line for a,b,line in lines)+'\n')
sf.write(outdir/'dialogue.wav',voice,rate,subtype='PCM_24')
if args.dialogue:raise SystemExit

mix,actual=sf.read(outdir/'score.wav')
assert actual==rate and len(mix)==len(voice)
# Let the sub speak while River is talking. Duck the mouth of the bass
# and the cymbals more than the lows. The gaps before each drop are intentional.
keys=[(0,-6.4),(3.2,-7.4),(4,-8.6),(9.4,-9.7),(9.91,-7.2),(11.3,-8.1),
      (13.35,-9),(14.4,-8.6),(16.42,-7),(16.94,-9),(19.71,-8),(21.1,-9.2),
      (23.8,-8.6),(25.5,-8.1),(31.75,-9.6),(32.61,-6),(33.53,-4.7),(33.6,-4.4),
      (36.51,-4.5),(36.9,-8.8),(38.2,-8.6),(45,-9.1),(47.31,-7.3),(47.71,-4.8),
      (48,-4.44),(51.65,-4.44),(51.91,-8.8),(54.22,-9.0),(55.58,-8.3),
      (56.16,-7.5),(56.48,-9.9),(58.75,-9.9),(59.2,-6)]
fader=np.interp(time,*zip(*keys))
lows=sosfilt(butter(2,145,btype='lowpass',fs=rate,output='sos'),mix,axis=0)
envelope=uniform_filter1d(maximum_filter1d(np.abs(voice),round(rate*.13)),round(rate*.095))
active=np.clip(envelope/.18,0,1)
music=(mix+active[:,None]*lows*.21)*db(fader-1.8*active)[:,None]
for left,right,name in track:
    level=lambda x:round(to_db(np.sqrt(np.mean(x*x))),1)
    print(name,'spoken',level(voice[left:right]),'music',level(music[left:right]))
out=music+voice[:,None]
peak=maximum_filter1d(np.max(np.abs(out),axis=1),round(rate*.027))
limit=uniform_filter1d(np.minimum(1,db(-1.5)/np.maximum(peak,1e-5)),round(rate*.015))
out*=limit[:,None]
sf.write(outdir/'master.wav',out,rate,subtype='PCM_24')
sf.write(outdir/'phone-check.wav',sosfilt(butter(3,[340,6300],btype='bandpass',fs=rate,output='sos'),out.mean(axis=1)),rate,subtype='PCM_16')
