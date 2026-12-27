#!/usr/bin/env python3
"""
将 assets-source/sprint-raw/audio-hd/wave2/ 下已落盘的 .mp3 母带按规范压制入 public/audio*：
- bgm (14): acrossfade 4s 无缝循环 + Two-Pass -18.0 LUFS + 72k AAC (.m4a)
- amb / crowd: acrossfade 3s 无缝循环 + Two-Pass -20.0 LUFS + 64k AAC (.m4a)
- plagues / creatures / battle / feasts / miracles / foley: 20Hz highpass + Two-Pass -14.0 LUFS + 88k AAC (.m4a)
"""
import concurrent.futures
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_WAVE2 = ROOT / 'assets-source/sprint-raw/audio-hd/wave2'
QUEUE_PATH = ROOT / 'assets-source/sprint-raw/queue-audio-wave2.json'
FFMPEG = '/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg'
FFPROBE = '/opt/homebrew/opt/ffmpeg-full/bin/ffprobe'
if not Path(FFMPEG).exists():
    FFMPEG = 'ffmpeg'
    FFPROBE = 'ffprobe'


def detect_aac_args() -> list[str]:
    out = subprocess.check_output([FFMPEG, '-hide_banner', '-encoders'], text=True, stderr=subprocess.STDOUT)
    if re.search(r'\baac_at\b', out):
        return ['-c:a', 'aac_at', '-aac_at_mode', 'cbr']
    return ['-c:a', 'aac']


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [FFPROBE, '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', str(path)],
        text=True,
    )
    return float(out.strip())


def parse_loudnorm_stats(stderr_text: str) -> dict:
    matches = re.findall(r'\{[^{}]*"input_i"[^{}]*\}', stderr_text)
    if not matches:
        raise RuntimeError(f'无法解析 loudnorm JSON:\n{stderr_text[-300:]}')
    return json.loads(matches[-1])


def master_loop(in_file: Path, out_file: Path, target_i: float, tp: float, lra: int, target_dur: float, xfade: float, bitrate: str, aac_args: list[str]) -> str:
    raw_dur = probe_duration(in_file)
    ss = 2.0 if raw_dur > target_dur + xfade + 3.0 else (0.5 if raw_dur > 20.0 else 0.0)
    loop_dur = min(target_dur, max(12.0, round(raw_dur - ss - xfade - 0.3, 2)))
    slice_dur = round(loop_dur + xfade, 4)

    out_file.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as td:
        wav = Path(td) / 'looped.wav'
        fc = (
            '[0:a]aresample=44100,aformat=channel_layouts=stereo,asplit=2[head_raw][body_raw];'
            f'[head_raw]atrim=start={loop_dur}:duration={xfade},asetpts=PTS-STARTPTS[tail];'
            f'[body_raw]atrim=start=0:duration={loop_dur},asetpts=PTS-STARTPTS[body];'
            '[body]asplit=2[b_start][b_rest];'
            f'[b_start]atrim=start=0:duration={xfade},asetpts=PTS-STARTPTS[b_head];'
            f'[b_rest]atrim=start={xfade},asetpts=PTS-STARTPTS[b_tail];'
            f'[tail][b_head]acrossfade=d={xfade}:c1=tri:c2=tri[seamless_head];'
            '[seamless_head][b_tail]concat=n=2:v=0:a=1[out]'
        )
        subprocess.run(
            [FFMPEG, '-y', '-hide_banner', '-loglevel', 'error', '-ss', str(ss), '-t', str(slice_dur),
             '-i', str(in_file), '-filter_complex', fc, '-map', '[out]', '-c:a', 'pcm_f32le', str(wav)],
            check=True,
        )
        p1 = subprocess.run(
            [FFMPEG, '-hide_banner', '-i', str(wav), '-af', f'loudnorm=I={target_i}:TP={tp}:LRA={lra}:print_format=json', '-f', 'null', '-'],
            capture_output=True, text=True, check=True,
        )
        st = parse_loudnorm_stats(p1.stderr)
        af = (
            f"loudnorm=I={target_i}:TP={tp}:LRA={lra}:measured_I={st['input_i']}:measured_TP={st['input_tp']}:"
            f"measured_LRA={st['input_lra']}:measured_thresh={st['input_thresh']}:offset={st['target_offset']}:linear=true"
        )
        subprocess.run(
            [FFMPEG, '-y', '-hide_banner', '-loglevel', 'error', '-i', str(wav), '-af', af,
             '-ar', '44100', '-ac', '2', *aac_args, '-b:a', bitrate, '-movflags', '+faststart', str(out_file)],
            check=True,
        )
    return f'OK LOOP {in_file.stem} -> {out_file.relative_to(ROOT)} ({out_file.stat().st_size // 1024} KB)'


def master_sfx(in_file: Path, out_file: Path, dur: float, aac_args: list[str]) -> str:
    raw_dur = probe_duration(in_file)
    dur = min(dur, max(5.0, round(raw_dur - 1.0, 2)))
    ss = 1.0 if raw_dur > dur + 2.0 else 0.0
    fade_out = min(1.5, round(dur * 0.15, 2))
    fade_start = round(dur - fade_out, 3)

    out_file.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as td:
        wav = Path(td) / 'sfx.wav'
        prep = (
            f'aresample=44100,aformat=channel_layouts=stereo,highpass=f=20,'
            f'afade=t=in:st=0:d=0.015,afade=t=out:st={fade_start}:d={fade_out}:curve=log'
        )
        subprocess.run(
            [FFMPEG, '-y', '-hide_banner', '-loglevel', 'error', '-ss', str(ss), '-t', str(dur),
             '-i', str(in_file), '-af', prep, '-c:a', 'pcm_f32le', str(wav)],
            check=True,
        )
        p1 = subprocess.run(
            [FFMPEG, '-hide_banner', '-i', str(wav), '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json', '-f', 'null', '-'],
            capture_output=True, text=True, check=True,
        )
        st = parse_loudnorm_stats(p1.stderr)
        af = (
            f"loudnorm=I=-14:TP=-1.0:LRA=11:measured_I={st['input_i']}:measured_TP={st['input_tp']}:"
            f"measured_LRA={st['input_lra']}:measured_thresh={st['input_thresh']}:offset={st['target_offset']}:linear=true"
        )
        subprocess.run(
            [FFMPEG, '-y', '-hide_banner', '-loglevel', 'error', '-i', str(wav), '-af', af,
             '-ar', '44100', '-ac', '2', *aac_args, '-b:a', '88k', '-movflags', '+faststart', str(out_file)],
            check=True,
        )
    return f'OK SFX  {in_file.stem} -> {out_file.relative_to(ROOT)} ({out_file.stat().st_size // 1024} KB)'


def main():
    aac_args = detect_aac_args()
    q = json.loads(QUEUE_PATH.read_text(encoding='utf-8'))
    jobs = []
    for it in q['items']:
        in_file = RAW_WAVE2 / it['subDir'] / f"{it['id']}.mp3"
        if not in_file.exists() or in_file.stat().st_size <= 4096:
            continue
        out_file = ROOT / 'public' / it['targetPublicPath'].lstrip('/')
        jobs.append((it, in_file, out_file))

    print(f'Wave 2 音频母带化：已发现 {len(jobs)} 条源文件，使用 {aac_args}')
    ok_cnt = 0
    errors = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        futs = []
        for it, in_file, out_file in jobs:
            sub = it['subDir']
            if sub == 'bgm':
                futs.append(ex.submit(master_loop, in_file, out_file, -18.0, -1.5, 8, 70.0, 4.0, '72k', aac_args))
            elif sub in ('amb', 'crowd'):
                futs.append(ex.submit(master_loop, in_file, out_file, -20.0, -1.5, 8, 24.0, 3.0, '64k', aac_args))
            elif sub == 'plagues':
                futs.append(ex.submit(master_sfx, in_file, out_file, 12.0, aac_args))
            else:
                futs.append(ex.submit(master_sfx, in_file, out_file, 10.0, aac_args))

        for fut in concurrent.futures.as_completed(futs):
            try:
                print(fut.result())
                ok_cnt += 1
            except Exception as exc:
                errors.append(str(exc))
                print(f'ERROR: {exc}', file=sys.stderr)

    print(f'\nWave 2 音频母带化统计：成功 {ok_cnt} / 失败 {len(errors)}')
    if errors:
        sys.exit(1)


if __name__ == '__main__':
    main()
