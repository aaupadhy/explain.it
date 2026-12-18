"""Make the upload copy, external captions and poster from the launch master."""
from pathlib import Path
import shutil
import subprocess as sp
import json

release = Path('.local/release')
master = release / 'explain-it-recut.mp4'
share = release / 'explain-it-launch.mp4'
transcode = ['ffmpeg', '-nostdin', '-y', '-v', 'error']
sp.run(transcode + ['-i', master, '-map', '0', '-map_metadata', '0', '-c:v', 'libx264',
        '-crf', '20', '-preset', 'slow', '-maxrate', '12500k', '-bufsize', '18000k',
        '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-c:s', 'copy', '-movflags', '+faststart',
        '-threads', '5', share], check=True)
shutil.copyfile(master.with_suffix('.vtt'), share.with_suffix('.vtt'))
sp.run(transcode + ['-ss', '0.64', '-i', master, '-frames:v', '1', '-q:v', '1',
                    release / 'explain-it-launch-cover.jpg'], check=True)
for movie in (master, share):
    streams = json.loads(sp.check_output(['ffprobe', '-v', 'error', '-show_streams',
                                          '-of', 'json', movie]))['streams']
    if [s['codec_name'] for s in streams] != ['h264', 'aac', 'mov_text']:
        raise ValueError(f'Check streams in {movie}')
    video, audio, _ = streams
    if ((video['width'], video['height'], int(video['nb_frames'])) != (1920, 1080, 1776)
            or any(abs(float(s['duration']) - 59.2) > 0.01 for s in (video, audio))):
        raise ValueError(f'Check dimensions and duration in {movie}')
    sp.run(transcode + ['-xerror', '-i', movie, '-f', 'null', '-'], check=True)
    print('Verified', movie)
