#!/usr/bin/env python3
"""
将 Lyria 3.5 生成的 46 条高清音频母带（21 BGM + 25 SFX）使用本机 FFmpeg 进行专业母带化入库：
- 21 首 BGM：小节裁剪 + acrossfade 4s 首尾三角交叉淡化无缝循环 + Two-Pass -18.0 LUFS + 44.1kHz Stereo 72k AAC (.m4a)
- 24 条 SFX：20Hz 高通去直流 + 15ms 防爆淡入 + 1.5s 对数淡出 + Two-Pass -14.0 LUFS + 44.1kHz Stereo 88k AAC (.m4a)
- 特例 SFX-25 seventh_seal_hush：7.0s~10.0s 严格归零绝对真空寂静（跳过 loudnorm 防抬底噪）
"""
import concurrent.futures
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_AUDIO = ROOT / 'assets-source/sprint-raw/audio-hd'
FFMPEG = '/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg'
FFPROBE = '/opt/homebrew/opt/ffmpeg-full/bin/ffprobe'
if not Path(FFMPEG).exists():
    FFMPEG = 'ffmpeg'
    FFPROBE = 'ffprobe'

BGM_SPECS = [
    # (id, rel_out, target_loop_sec)
    ('eden', 'public/audio/bgm/eden.m4a', 72.0),
    ('covenant', 'public/audio/bgm/covenant.m4a', 72.7),
    ('sinai', 'public/audio/bgm/sinai.m4a', 74.5),
    ('temple_psalms', 'public/audio/bgm/temple_psalms.m4a', 73.3),
    ('galilee_grace', 'public/audio/bgm/galilee_grace.m4a', 68.1),
    ('exile_lament', 'public/audio/bgm/exile_lament.m4a', 74.5),
    ('passion_vigil', 'public/audio/bgm/passion_vigil.m4a', 76.8),
    ('roman_voyage', 'public/audio/bgm/roman_voyage.m4a', 70.8),
    ('noah_rainbow', 'public/audio-bank/bgm/noah_rainbow.m4a', 74.5),
    ('moriah_altar', 'public/audio-bank/bgm/moriah_altar.m4a', 66.7),
    ('plagues_judgment', 'public/audio-bank/bgm/plagues_judgment.m4a', 69.5),
    ('red_sea_jubilee', 'public/audio-bank/bgm/red_sea_jubilee.m4a', 67.5),
    ('tabernacle_liturgy', 'public/audio-bank/bgm/tabernacle_liturgy.m4a', 69.7),
    ('shepherd_shadow', 'public/audio-bank/bgm/shepherd_shadow.m4a', 70.6),
    ('job_whirlwind', 'public/audio-bank/bgm/job_whirlwind.m4a', 77.1),
    ('isaiah_comfort', 'public/audio-bank/bgm/isaiah_comfort.m4a', 72.0),
    ('nativity_wonder', 'public/audio-bank/bgm/nativity_wonder.m4a', 72.0),
    ('upper_room_farewell', 'public/audio-bank/bgm/upper_room_farewell.m4a', 72.9),
    ('risen_dawn', 'public/audio-bank/bgm/risen_dawn.m4a', 72.7),
    ('pentecost_flame', 'public/audio-bank/bgm/pentecost_flame.m4a', 70.9),
    ('patmos_throne', 'public/audio-bank/bgm/patmos_throne.m4a', 76.0),
]

SFX_SPECS = [
    # (id, rel_out, dur_sec, fade_out_sec)
    ('fountains_great_deep', 'public/audio-bank/miracles/fountains_great_deep.m4a', 12.0, 1.5),
    ('brimstone_fire_rain', 'public/audio-bank/miracles/brimstone_fire_rain.m4a', 11.0, 1.5),
    ('plague_01_blood_nile', 'public/audio-bank/plagues/plague_01_blood_nile.m4a', 12.0, 1.5),
    ('plague_07_hail_fire', 'public/audio-bank/plagues/plague_07_hail_fire.m4a', 14.0, 1.8),
    ('plague_08_locust_wind', 'public/audio-bank/plagues/plague_08_locust_wind.m4a', 13.0, 1.6),
    ('plague_09_darkness_void', 'public/audio-bank/plagues/plague_09_darkness_void.m4a', 11.0, 1.5),
    ('plague_10_passover_wail', 'public/audio-bank/plagues/plague_10_passover_wail.m4a', 14.0, 1.8),
    ('sea_parting_walls', 'public/audio-bank/miracles/sea_parting_walls.m4a', 15.0, 2.0),
    ('chariot_mire_break', 'public/audio-bank/battle/chariot_mire_break.m4a', 10.0, 1.4),
    ('rock_struck_gush', 'public/audio-bank/miracles/rock_struck_gush.m4a', 11.0, 1.5),
    ('earth_split_korah', 'public/audio-bank/miracles/earth_split_korah.m4a', 12.0, 1.6),
    ('jericho_wall_collapse', 'public/audio-bank/battle/jericho_wall_collapse.m4a', 14.0, 1.8),
    ('gideon_jars_torches', 'public/audio-bank/battle/gideon_jars_torches.m4a', 10.0, 1.4),
    ('sling_whirl_stone', 'public/audio-bank/battle/sling_whirl_stone.m4a', 9.0, 1.2),
    ('fire_from_heaven', 'public/audio-bank/miracles/fire_from_heaven.m4a', 12.0, 1.6),
    ('horeb_still_small_voice', 'public/audio-bank/miracles/horeb_still_small_voice.m4a', 15.0, 2.0),
    ('whirlwind_chariot_fire', 'public/audio-bank/miracles/whirlwind_chariot_fire.m4a', 12.0, 1.6),
    ('isaiah_altar_live_coal', 'public/audio-bank/miracles/isaiah_altar_live_coal.m4a', 11.0, 1.5),
    ('ezekiel_dry_bones_rattle', 'public/audio-bank/miracles/ezekiel_dry_bones_rattle.m4a', 15.0, 2.0),
    ('pig_herd_rush', 'public/audio-bank/creatures/pig_herd_rush.m4a', 11.0, 1.5),
    ('tomb_stone_roll_open', 'public/audio-bank/foley/tomb_stone_roll_open.m4a', 10.0, 1.4),
    ('temple_veil_torn_quake', 'public/audio-bank/foley/temple_veil_torn_quake.m4a', 13.0, 1.8),
    ('pentecost_rushing_wind', 'public/audio-bank/foley/pentecost_rushing_wind.m4a', 11.0, 1.5),
    ('anchors_millstone_plunge', 'public/audio-bank/foley/anchors_millstone_plunge.m4a', 13.0, 1.6),
]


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
        raise RuntimeError(f'无法从 ffmpeg 输出解析 loudnorm JSON:\n{stderr_text[-400:]}')
    return json.loads(matches[-1])


def process_bgm(spec: tuple[str, str, float], aac_args: list[str]) -> str:
    aid, rel_out, target_dur = spec
    in_file = RAW_AUDIO / 'bgm' / f'{aid}.mp3'
    out_file = ROOT / rel_out
    out_file.parent.mkdir(parents=True, exist_ok=True)
    raw_dur = probe_duration(in_file)

    ss = 2.0 if raw_dur > 55.0 else 0.0
    xfade = 4.0
    loop_dur = min(target_dur, max(40.0, round(raw_dur - ss - xfade - 0.5, 2)))
    slice_dur = round(loop_dur + xfade, 4)

    with tempfile.TemporaryDirectory() as td:
        looped_wav = Path(td) / f'{aid}_looped.wav'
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
             '-i', str(in_file), '-filter_complex', fc, '-map', '[out]', '-c:a', 'pcm_f32le', str(looped_wav)],
            check=True,
        )
        p1 = subprocess.run(
            [FFMPEG, '-hide_banner', '-i', str(looped_wav), '-af', 'loudnorm=I=-18:TP=-1.5:LRA=8:print_format=json', '-f', 'null', '-'],
            capture_output=True, text=True, check=True,
        )
        st = parse_loudnorm_stats(p1.stderr)
        af = (
            f"loudnorm=I=-18:TP=-1.5:LRA=8:measured_I={st['input_i']}:measured_TP={st['input_tp']}:"
            f"measured_LRA={st['input_lra']}:measured_thresh={st['input_thresh']}:offset={st['target_offset']}:linear=true"
        )
        subprocess.run(
            [FFMPEG, '-y', '-hide_banner', '-loglevel', 'error', '-i', str(looped_wav), '-af', af,
             '-ar', '44100', '-ac', '2', *aac_args, '-b:a', '72k', '-movflags', '+faststart', str(out_file)],
            check=True,
        )
    return f'OK BGM {aid} -> {rel_out} ({out_file.stat().st_size // 1024} KB)'


def process_sfx(spec: tuple[str, str, float, float], aac_args: list[str]) -> str:
    aid, rel_out, dur, fade_out = spec
    in_file = RAW_AUDIO / 'sfx' / f'{aid}.mp3'
    out_file = ROOT / rel_out
    out_file.parent.mkdir(parents=True, exist_ok=True)
    raw_dur = probe_duration(in_file)
    ss = 1.0 if raw_dur > dur + 2.0 else 0.0
    fade_start = round(dur - fade_out, 3)

    with tempfile.TemporaryDirectory() as td:
        tmp_wav = Path(td) / f'{aid}_prep.wav'
        prep_af = (
            f'aresample=44100,aformat=channel_layouts=stereo,highpass=f=20,'
            f'afade=t=in:st=0:d=0.015,afade=t=out:st={fade_start}:d={fade_out}:curve=log'
        )
        subprocess.run(
            [FFMPEG, '-y', '-hide_banner', '-loglevel', 'error', '-ss', str(ss), '-t', str(dur),
             '-i', str(in_file), '-af', prep_af, '-c:a', 'pcm_f32le', str(tmp_wav)],
            check=True,
        )
        p1 = subprocess.run(
            [FFMPEG, '-hide_banner', '-i', str(tmp_wav), '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json', '-f', 'null', '-'],
            capture_output=True, text=True, check=True,
        )
        st = parse_loudnorm_stats(p1.stderr)
        af = (
            f"loudnorm=I=-14:TP=-1.0:LRA=11:measured_I={st['input_i']}:measured_TP={st['input_tp']}:"
            f"measured_LRA={st['input_lra']}:measured_thresh={st['input_thresh']}:offset={st['target_offset']}:linear=true"
        )
        subprocess.run(
            [FFMPEG, '-y', '-hide_banner', '-loglevel', 'error', '-i', str(tmp_wav), '-af', af,
             '-ar', '44100', '-ac', '2', *aac_args, '-b:a', '88k', '-movflags', '+faststart', str(out_file)],
            check=True,
        )
    return f'OK SFX {aid} -> {rel_out} ({out_file.stat().st_size // 1024} KB)'


def process_seventh_seal_hush(aac_args: list[str]) -> str:
    in_file = RAW_AUDIO / 'sfx' / 'seventh_seal_hush.mp3'
    rel_out = 'public/audio-bank/miracles/seventh_seal_hush.m4a'
    out_file = ROOT / rel_out
    out_file.parent.mkdir(parents=True, exist_ok=True)
    af = (
        "aresample=44100,aformat=channel_layouts=stereo,highpass=f=20,volume=0.85,"
        "afade=t=in:st=0:d=0.02,afade=t=out:st=4.5:d=2.5:curve=log,"
        "volume='if(gte(t,7.0),0,1)':eval=frame"
    )
    subprocess.run(
        [FFMPEG, '-y', '-hide_banner', '-loglevel', 'error', '-t', '10.0', '-i', str(in_file),
         '-af', af, '-ar', '44100', '-ac', '2', *aac_args, '-b:a', '80k', '-movflags', '+faststart', str(out_file)],
        check=True,
    )
    return f'OK HUSH seventh_seal_hush -> {rel_out} ({out_file.stat().st_size // 1024} KB)'


def main():
    aac_args = detect_aac_args()
    print(f'FFmpeg={FFMPEG} AAC={aac_args}')
    tasks = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        for s in BGM_SPECS:
            tasks.append(ex.submit(process_bgm, s, aac_args))
        for s in SFX_SPECS:
            tasks.append(ex.submit(process_sfx, s, aac_args))
        tasks.append(ex.submit(process_seventh_seal_hush, aac_args))

        errors = []
        ok_cnt = 0
        for fut in concurrent.futures.as_completed(tasks):
            try:
                msg = fut.result()
                ok_cnt += 1
                print(msg)
            except Exception as exc:
                errors.append(str(exc))
                print(f'ERROR: {exc}', file=sys.stderr)

    print(f'\n音频母带化完成：成功 {ok_cnt} / 失败 {len(errors)}')
    if errors:
        sys.exit(1)


if __name__ == '__main__':
    main()
