#!/usr/bin/env python3
"""
使用 02selah.my 已验证可商用的真实现场自然录音母带（零 AI 配乐幻觉、零人声、零鼓点），
重制圣经世界全部 36 条环境循环声轨（12 核心 /audio/amb + 8 /audio-bank/amb + 6 crowd + 10 plagues）：
- 统一 28s 无缝循环（4.0s 三角交叉淡化 acrossfade，首尾零咔哒声）
- 帝国时代 II 级温润频段雕刻：110Hz 高通去浑浊低频 + 420Hz 微凹 -3.5dB 让位给器乐 BGM 与经文朗读人声 + 7.2kHz 柔化低通去毛刺
- Two-Pass -23.0 LUFS（TP -2.0 dB）+ 44.1kHz Stereo 56k AAC (.m4a)
"""
from __future__ import annotations

import concurrent.futures
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# 原片目录搬过家（02selah.my 现在在「商用软件」下），两处都认
SELAH_SCENES = next(
    (p for p in (
        Path('/Users/joshua/Desktop/APP/商用软件/02selah.my/apps/selah-mobile/assets/audio/scenes'),
        Path('/Users/joshua/Desktop/APP/02selah.my/apps/selah-mobile/assets/audio/scenes'),
    ) if p.exists()),
    Path('/Users/joshua/Desktop/APP/02selah.my/apps/selah-mobile/assets/audio/scenes'),
)
SELAH_NIGHT = Path('/Users/joshua/Desktop/APP/02selah.my/content/ambient/src/pixabay-sounds-of-the-forest-night-31858.mp3')

FFMPEG = '/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg'
if not Path(FFMPEG).exists():
    FFMPEG = 'ffmpeg'

SRC = {
    'birds': SELAH_SCENES / 'scene-birds-forest-810419.mp3',      # 187.3s
    'wind': SELAH_SCENES / 'scene-windstorm-60.mp3',              # 58.8s
    'water': SELAH_SCENES / 'scene-water-lake-120.mp3',           # 120.0s
    'waves': SELAH_SCENES / 'scene-waves-ocean.mp3',              # 132.1s
    'fire': SELAH_SCENES / 'scene-campfire-forest-452486.mp3',    # 144.0s
    'rain': SELAH_SCENES / 'scene-rain-drops-roof-ofs.mp3',       # 113.2s
    'thunder': SELAH_SCENES / 'scene-thunderstorm-28.mp3',        # 27.9s
    'night': SELAH_NIGHT,                                         # ~60s+
}

# Each recipe is (rel_out_path, layers)
# layer = (src_key, start_sec, volume, extra_filter)
RECIPES: list[tuple[str, list[tuple[str, float, float, str]]]] = [
    # ── 12 核心随包自然声景 (/audio/amb/*.m4a) ──
    ('public/audio/amb/deep_ocean.m4a', [
        ('waves', 12.0, 1.0, 'lowpass=f=5200'),
    ]),
    ('public/audio/amb/river_brook.m4a', [
        ('water', 10.0, 0.96, 'lowpass=f=6400'),
    ]),
    ('public/audio/amb/forest_birds.m4a', [
        ('birds', 12.0, 1.0, 'lowpass=f=6800'),
    ]),
    ('public/audio/amb/desert_wind.m4a', [
        # 使用清晨森林录音中的稳态自然微风低频底气（gustiness=0.10，拒绝冬日狂风呼啸）
        ('birds', 150.0, 0.85, 'highpass=f=110,lowpass=f=780'),
        ('wind', 6.0, 0.22, 'highpass=f=120,lowpass=f=950'),
    ]),
    ('public/audio/amb/hearth_fire.m4a', [
        ('fire', 14.0, 1.0, 'highpass=f=130,lowpass=f=5600'),
    ]),
    ('public/audio/amb/rain_deluge.m4a', [
        ('rain', 14.0, 1.0, 'lowpass=f=6200'),
    ]),
    ('public/audio/amb/storm_thunder.m4a', [
        ('thunder', 0.0, 0.92, 'lowpass=f=3800'),
        ('rain', 50.0, 0.75, 'lowpass=f=5600'),
    ]),
    ('public/audio/amb/night_crickets.m4a', [
        ('night', 6.0, 0.85, 'lowpass=f=4800'),
        ('birds', 140.0, 0.35, 'lowpass=f=720'),
    ]),
    ('public/audio/amb/ancient_city_gate.m4a', [
        # 稳态干燥古城石门微风（零林鸟鸣叫，防止普通城池到处叽叽喳喳）
        ('wind', 6.0, 0.72, 'highpass=f=110,lowpass=f=920'),
    ]),
    ('public/audio/amb/caravan_footsteps.m4a', [
        ('wind', 16.0, 0.78, 'highpass=f=120,lowpass=f=1050'),
    ]),
    ('public/audio/amb/ship_creak_sail.m4a', [
        ('waves', 56.0, 0.92, 'lowpass=f=4800'),
        ('wind', 14.0, 0.24, 'lowpass=f=1150'),
    ]),
    ('public/audio/amb/sanctuary_courtyard.m4a', [
        # 摩利亚山圣殿院宇：极轻高地暖风 + 微弱远火坛暖意（零林鸟）
        ('wind', 12.0, 0.58, 'highpass=f=110,lowpass=f=760'),
        ('fire', 42.0, 0.16, 'highpass=f=180,lowpass=f=1400'),
    ]),

    # ── 8 扩展空间声景 (/audio-bank/amb/*.m4a) ──
    ('public/audio-bank/amb/bazaar_workshops.m4a', [
        ('wind', 10.0, 0.68, 'highpass=f=120,lowpass=f=1020'),
    ]),
    # 海港在海边：用海浪原片（2026-12-19 前误用湖水原片，徒 10 约帕 / 该撒利亚听起来是水流声，O-69）
    ('public/audio-bank/amb/harbor_dockside.m4a', [
        ('waves', 96.0, 0.90, 'lowpass=f=4400'),
    ]),
    ('public/audio-bank/amb/pasture_flock_loop.m4a', [
        ('wind', 18.0, 0.64, 'highpass=f=110,lowpass=f=850'),
    ]),
    ('public/audio-bank/amb/cave_tomb_echo.m4a', [
        ('wind', 6.0, 0.68, 'lowpass=f=420'),
        ('water', 66.0, 0.40, 'lowpass=f=1350'),
    ]),
    ('public/audio-bank/amb/babel_brick_kiln.m4a', [
        ('fire', 54.0, 0.84, 'highpass=f=130,lowpass=f=5200'),
        ('wind', 10.0, 0.40, 'lowpass=f=1050'),
    ]),
    ('public/audio-bank/amb/fiery_furnace_roar.m4a', [
        ('fire', 92.0, 1.0, 'highpass=f=110,lowpass=f=5400'),
        ('wind', 20.0, 0.62, 'lowpass=f=850'),
    ]),
    ('public/audio-bank/amb/whale_belly_abyss.m4a', [
        ('waves', 82.0, 1.0, 'lowpass=f=460'),
    ]),
    ('public/audio-bank/amb/crystal_sea_heaven.m4a', [
        ('water', 74.0, 0.85, 'highpass=f=180,lowpass=f=5800'),
        ('wind', 12.0, 0.26, 'lowpass=f=960'),
    ]),

    # ── 6 旷野与城邑群体自然空间场 (/audio-bank/crowd/*.m4a，去 AI 假人声与非森林鸟鸣) ──
    ('public/audio-bank/crowd/crowd_pilgrim_walk.m4a', [
        ('wind', 10.0, 0.72, 'lowpass=f=1180'),
    ]),
    ('public/audio-bank/crowd/crowd_hushed_awe.m4a', [
        ('wind', 8.0, 0.75, 'lowpass=f=960'),
    ]),
    ('public/audio-bank/crowd/crowd_weeping_lament.m4a', [
        ('wind', 14.0, 0.85, 'lowpass=f=880'),
        ('rain', 36.0, 0.35, 'lowpass=f=3600'),
    ]),
    ('public/audio-bank/crowd/crowd_joy_hosanna.m4a', [
        ('wind', 6.0, 0.68, 'highpass=f=120,lowpass=f=1100'),
    ]),
    ('public/audio-bank/crowd/crowd_uproar_tumult.m4a', [
        ('wind', 22.0, 0.95, 'lowpass=f=1600'),
    ]),
    ('public/audio-bank/crowd/crowd_ezra_weep_shout.m4a', [
        ('wind', 12.0, 0.72, 'lowpass=f=1120'),
    ]),

    # ── 10 埃及十灾自然环境声 (/audio-bank/plagues/*.m4a，纯物理自然元素，零配乐混入) ──
    ('public/audio-bank/plagues/plague_01_blood_nile.m4a', [
        ('water', 30.0, 0.95, 'lowpass=f=2400'),
        ('wind', 6.0, 0.38, 'lowpass=f=900'),
    ]),
    ('public/audio-bank/plagues/plague_02_frogs.m4a', [
        ('night', 18.0, 0.85, 'lowpass=f=3600'),
        ('water', 20.0, 0.55, 'lowpass=f=3200'),
    ]),
    ('public/audio-bank/plagues/plague_03_lice_dust.m4a', [
        ('wind', 18.0, 1.0, 'highpass=f=220,lowpass=f=2200'),
    ]),
    ('public/audio-bank/plagues/plague_04_flies_swarm.m4a', [
        ('wind', 20.0, 0.95, 'highpass=f=180,lowpass=f=1900'),
    ]),
    ('public/audio-bank/plagues/plague_05_pestilence.m4a', [
        ('wind', 12.0, 1.0, 'lowpass=f=920'),
    ]),
    ('public/audio-bank/plagues/plague_06_boils_soot.m4a', [
        ('fire', 36.0, 0.82, 'lowpass=f=4200'),
        ('wind', 14.0, 0.58, 'lowpass=f=1200'),
    ]),
    ('public/audio-bank/plagues/plague_07_hail_fire.m4a', [
        ('thunder', 0.0, 0.95, 'lowpass=f=4200'),
        ('rain', 72.0, 0.85, 'lowpass=f=6000'),
        ('fire', 68.0, 0.50, 'lowpass=f=4800'),
    ]),
    ('public/audio-bank/plagues/plague_08_locust_wind.m4a', [
        ('wind', 22.0, 1.0, 'highpass=f=140,lowpass=f=2400'),
    ]),
    ('public/audio-bank/plagues/plague_09_darkness_void.m4a', [
        ('wind', 4.0, 1.0, 'lowpass=f=560'),
    ]),
    ('public/audio-bank/plagues/plague_10_passover_wail.m4a', [
        ('night', 14.0, 0.65, 'lowpass=f=3800'),
        ('wind', 16.0, 0.62, 'lowpass=f=980'),
    ]),
]


def detect_aac_args() -> list[str]:
    out = subprocess.check_output([FFMPEG, '-hide_banner', '-encoders'], text=True, stderr=subprocess.STDOUT)
    if re.search(r'\baac_at\b', out):
        return ['-c:a', 'aac_at', '-aac_at_mode', 'cbr']
    return ['-c:a', 'aac']


def parse_loudnorm_stats(stderr_text: str) -> dict:
    matches = re.findall(r'\{[^{}]*"input_i"[^{}]*\}', stderr_text)
    if not matches:
        raise RuntimeError(f'无法解析 loudnorm JSON:\n{stderr_text[-350:]}')
    return json.loads(matches[-1])


def render_recipe(recipe: tuple[str, list[tuple[str, float, float, str]]], aac_args: list[str]) -> str:
    rel_out, layers = recipe
    out_file = ROOT / rel_out
    out_file.parent.mkdir(parents=True, exist_ok=True)

    loop_dur = 28.0
    xfade = 4.0
    slice_dur = loop_dur + xfade  # 32.0s raw needed

    input_args: list[str] = []
    filter_parts: list[str] = []
    mix_labels: list[str] = []

    for idx, (src_key, start_sec, vol, extra_af) in enumerate(layers):
        src_path = SRC[src_key]
        if not src_path.exists():
            raise FileNotFoundError(f'缺少源录音: {src_path}')
        # -stream_loop -1 ensures short files (like 27.9s thunder) seamlessly cover 32.0s
        input_args.extend(['-stream_loop', '-1', '-ss', str(start_sec), '-t', str(slice_dur), '-i', str(src_path)])
        chain = f'[{idx}:a]aresample=44100,aformat=channel_layouts=stereo'
        if extra_af:
            chain += f',{extra_af}'
        chain += f',volume={vol}[L{idx}]'
        filter_parts.append(chain)
        mix_labels.append(f'[L{idx}]')

    if len(mix_labels) == 1:
        filter_parts.append(f'{mix_labels[0]}anull[mixed_raw]')
    else:
        filter_parts.append(f"{''.join(mix_labels)}amix=inputs={len(mix_labels)}:normalize=0[mixed_raw]")

    # AoE2 warm EQ carving + 4.0s triangular acrossfade seamless loop
    filter_parts.extend([
        '[mixed_raw]highpass=f=110,equalizer=f=420:t=q:w=1.2:g=-3.5,lowpass=f=7200,asplit=2[head_raw][body_raw]',
        f'[head_raw]atrim=start={loop_dur}:duration={xfade},asetpts=PTS-STARTPTS[tail]',
        f'[body_raw]atrim=start=0:duration={loop_dur},asetpts=PTS-STARTPTS[body]',
        '[body]asplit=2[b_start][b_rest]',
        f'[b_start]atrim=start=0:duration={xfade},asetpts=PTS-STARTPTS[b_head]',
        f'[b_rest]atrim=start={xfade},asetpts=PTS-STARTPTS[b_tail]',
        f'[tail][b_head]acrossfade=d={xfade}:c1=tri:c2=tri[seamless_head]',
        '[seamless_head][b_tail]concat=n=2:v=0:a=1[out]',
    ])
    fc = ';'.join(filter_parts)

    with tempfile.TemporaryDirectory() as td:
        wav = Path(td) / 'loop.wav'
        subprocess.run(
            [FFMPEG, '-y', '-hide_banner', '-loglevel', 'error', *input_args,
             '-filter_complex', fc, '-map', '[out]', '-c:a', 'pcm_f32le', str(wav)],
            check=True,
        )
        p1 = subprocess.run(
            [FFMPEG, '-hide_banner', '-i', str(wav),
             '-af', 'loudnorm=I=-23.0:TP=-2.0:LRA=9:print_format=json', '-f', 'null', '-'],
            capture_output=True, text=True, check=True,
        )
        st = parse_loudnorm_stats(p1.stderr)
        af = (
            f"loudnorm=I=-23.0:TP=-2.0:LRA=9:measured_I={st['input_i']}:measured_TP={st['input_tp']}:"
            f"measured_LRA={st['input_lra']}:measured_thresh={st['input_thresh']}:offset={st['target_offset']}:linear=true"
        )
        subprocess.run(
            [FFMPEG, '-y', '-hide_banner', '-loglevel', 'error', '-i', str(wav), '-af', af,
             '-ar', '44100', '-ac', '2', *aac_args, '-b:a', '56k', '-movflags', '+faststart', str(out_file)],
            check=True,
        )
    return f'OK {rel_out} ({out_file.stat().st_size // 1024} KB)'


def main() -> None:
    aac_args = detect_aac_args()
    print(f'开始母带化 36 条真实现场自然环境声轨 (AAC={aac_args})...')
    errors: list[str] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        # --only harbor_dockside,deep_ocean：只重做点名的几条（其余成品不动）
        only = next((a.split('=', 1)[1].split(',') for a in sys.argv[1:] if a.startswith('--only=')), None)
        todo = [r for r in RECIPES if not only or Path(r[0]).stem in only]
        futs = [ex.submit(render_recipe, r, aac_args) for r in todo]
        for fut in concurrent.futures.as_completed(futs):
            try:
                print(fut.result())
            except Exception as exc:
                errors.append(str(exc))
                print(f'FAIL: {exc}', file=sys.stderr)
    if errors:
        sys.exit(1)
    print(f'全部 {len(RECIPES)} 条真实现场自然环境声轨重制完成！')


if __name__ == '__main__':
    main()
