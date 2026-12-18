"""Extract the actual lesson frames for the launch cut. No network requests."""
import argparse
import json
from pathlib import Path
import subprocess
import shutil

parser=argparse.ArgumentParser()
parser.add_argument('only',nargs='*')
args=parser.parse_args()
stage=Path('.local/launch/stock')
release=Path('.local/release')
course=release/'elevenlabs'
# path, in-point, seconds, output fps
shots={
    'cents':(release/'four-cents.mp4',6,15,30),
    'begin':(course/'knobs.mp4',5.478,3.54,30),
    'trade':(course/'knobs.mp4',16.65,8.4,15),
    'grad':(course/'metric.mp4',110.12,9.62,30),
    'cell':(course/'heart.mp4',0,8,30),
    'chest':(course/'heart.mp4',34.0,13.45,8),
    'cut':(course/'heart.mp4',102.35,12.52,12),
    'pump':(course/'heart.mp4',250.55,11.6,7),
    'gear':(course/'gears.mp4',20.35,12.4,9),
    'turn':(course/'gears.mp4',142.5,8.3,12),
    'beam':(course/'levers.mp4',150,8.13,13),
    'forest':(course/'redwood.mp4',0,3.3,28),
    'leaf':(course/'redwood.mp4',5.4,5.5,12),
}
for key,(origin,start,duration,fps) in shots.items():
    if args.only and key not in args.only:continue
    target=stage/key
    manifest=target/'index.json'
    print(key,flush=True)
    meta={'start':start,'duration':duration,'fps':fps,'stamp':origin.stat().st_mtime_ns}
    if manifest.exists() and json.loads(manifest.read_text())['source']==meta:continue
    target.mkdir(parents=True,exist_ok=True)
    subprocess.run(['ffmpeg','-loglevel','error','-nostdin','-y','-ss',str(start),'-i',str(origin),'-t',str(duration),'-an','-sn','-vf','fps='+str(fps)+',scale=in_color_matrix=bt709:out_color_matrix=bt601:out_range=full','-threads','3','-q:v','1','-pix_fmt','yuvj444p','-start_number','0',str(target/'%04d.jpg')],check=True)
    count=0
    while (target/('%04d.jpg'%count)).exists():count+=1
    count=min(count,round(duration*fps))
    if count<2:raise Exception('Empty shot '+key)
    manifest.write_text(json.dumps({'source':meta,'frames':count}))
