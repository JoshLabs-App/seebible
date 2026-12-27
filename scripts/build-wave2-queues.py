#!/usr/bin/env python3
"""
构建 Wave 2 全量囤库双队列（在今日云端免费额度窗口内把全部高价值资产一次性落盘）：
1. assets-source/sprint-raw/queue-audio-wave2.json (118 条待升维音频 -> Lyria 3.5)
2. assets-source/sprint-raw/queue-art-wave2.json   (555 张图片 -> gemini-nano-banana-2.1)
   - s1  (220 张 3:4 1K): 全书 1,189 章高频缺失独立立牌 Top 220（先别名去重）
   - s3a ( 78 张 16:9 2K): 12 大时代全景 + 66 卷代表名场面古典油画
   - s3b (137 张 16:9 1K): 137 处圣地地标历史复原全景
   - s3c (120 张 3:4 1K): 76 神迹 + 44 比喻专属故事插画卡
3. assets-source/sprint-raw/wave2-alias-map.json  (零成本直接对齐的既有资产别名表)
"""
import collections
import importlib.util
import json
import os
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / 'assets-source/sprint-raw'


def load_audio_labels(txt: str, var_name: str) -> dict[str, str]:
    m = re.search(rf'export const {var_name} = \{{([\s\S]*?)\n\}};', txt)
    if not m:
        return {}
    return dict(re.findall(r"([a-z0-9_]+):\s*'([^']+)'", m.group(1)))


# Custom acoustic prompt descriptors for rich, copyright-safe, authentic Lyria 3.5 prompts
CUSTOM_AUDIO_PROMPTS: dict[str, str] = {
    # 14 remaining BGMs (instrumental only, ancient Near East acoustic ensemble, loop-friendly)
    'eden_fall': 'Solemn sorrowful ancient Near Eastern acoustic instrumental lament, 75-second seamless score, no vocals, no lyrics. Lonely wooden Ney reed flute sighing over slow bowed cello drone and sparse plucked Kinnor lyre arpeggios in D Dorian, bittersweet dusk after innocence lost.',
    'patriarch_elegy': 'Tender melancholic ancient pastoral instrumental score, 75-second seamless loop, no vocals, no lyrics. Warm solo cello, gentle finger-picked oud and Kinnor lyre over distant soft wind resonance, reflective patriarchal pilgrimage tone.',
    'joseph_reunion': 'Warm emotional swelling ancient orchestral acoustic score, 75-second seamless loop, no vocals, no lyrics. Intimate Egyptian wood harp and Kinnor lyre blooming into luminous warm strings and soft gold percussion shimmer, tearful reconciliation and forgiveness.',
    'moab_testament': 'Dignified grave ancient wilderness choral-strings instrumental score (pure instruments, no singing), 75-second loop. Low warm brass horn pedal, deep viola melody, plucked Nevel harp, covenant memory at the plains of Moab.',
    'conquest_march': 'Steady heroic ancient bronze-age ceremonial processional instrumental, 75-second loop, no vocals, no lyrics. Measured frame-drum pulse, resonant shofar brass fifths, crisp plucked lyre ostinato and determined low strings.',
    'ruth_harvest': 'Sunlit warm pastoral Levantine folk-chamber instrumental score, 75-second loop, no vocals. Gentle acoustic shepherd flute, warm harp arpeggios, light tambourine brush, golden barley harvest fields at twilight.',
    'prophet_fire': 'Urgent austere prophetic desert-fire orchestral instrumental, 75-second loop, no vocals, no lyrics. Driving frame drums, low bowed bass ostinato, piercing ancient reed pipe and tense string tremolo, dramatic moral conviction.',
    'siege_lament': 'Deep elegiac ancient acoustic chamber lament, 75-second loop, no vocals, no lyrics. Slow weeping solo Armenian duduk and cello over muted Kinnor minor chords, ashes and distant smoke atmosphere.',
    'susa_return': 'Hopeful regal Persian-era dawn acoustic instrumental, 75-second loop, no vocals, no lyrics. Graceful hammered santoor and harp ascending into bright hopeful strings and subtle ankle bells, decree of restoration.',
    'psalm_shepherd': 'Serene sunlit pastoral shepherd meditation, 75-second seamless loop, no vocals. Gentle wooden shepherd pipe (ugab) and warm ten-string kinnor harp over soft warm string pads in gentle 6/8 sway, green pastures and still waters.',
    'hallel_cymbals': 'Joyful radiant temple festival praise instrumental, 75-second seamless loop, no vocals, no lyrics. Bright dancing kinnor lyres, shimmering bronze temple cymbals, jubilant wooden flutes and celebratory frame drums.',
    'wisdom_courtyard': 'Poised contemplative royal courtyard chamber instrumental, 75-second loop, no vocals. Measured Nevel bass harp, crystal santoor, warm oboe-like reed and pensive bowed strings in bright limestone courtyard light.',
    'eccl_reflection': 'Philosophical twilight chamber meditation, 75-second seamless loop, no vocals. Minimalist solo harp ostinato, muted solo viola phrases, deep breathing acoustic space like turning sand in an hourglass.',
    'song_springtime': 'Blossoming tender Mediterranean springtime pastoral duet, 75-second seamless loop, no vocals. Playful shepherd flute intertwined with warm harp and light acoustic lute over lush gentle strings, cedar blossoms and doves.',
    # 5 remaining plagues
    'plague_02_frogs': '12-second dense nocturnal Nile marshland frog chorus foley, no music. Hundreds of overlapping wet croaking amphibians echoing beside gentle lapping riverbank mud and rustling papyrus reeds.',
    'plague_03_lice_dust': '10-second dry desert dust storm micro-foley, no music. Crisp grit particles whipping across sandstone and dry linen robes with tiny dry buzzing insect texture.',
    'plague_04_flies_swarm': '11-second intense swarming winged insects sound effect, no music. Thick undulating cloud of buzzing desert flies sweeping densely across open courtyard air.',
    'plague_05_pestilence': '11-second somber distant ancient pasture twilight foley, no music. Hollow desert breeze whistling across dry scrubland, muffled distant distressed cattle lowing and weak rustling.',
    'plague_06_boils_soot': '10-second kiln ash and hot ember wind burst foley, no music. Sharp handful of fine white furnace soot tossed upward into gusting dry air with subtle crackling cinder hiss.',
    # 12 feast / ancient instruments
    'kinnor_harp_phrase': '8-second pure solo ancient 10-string wooden Kinnor lyre short ascending arpeggio phrase, warm gut strings, dry stone courtyard acoustic, no other instruments, no vocals.',
    'nevel_lyre_deep': '8-second pure solo ancient 12-string deep Nevel bass harp resonant chord cadence, warm rich wooden body resonance, stone sanctuary acoustic, no vocals.',
    'miriam_tof_timbrel': '10-second lively joyful rhythm on ancient goatskin frame drum and tiny bronze jingles (Tof), desert celebration energy, pure hand percussion, no melody, no singing.',
    'levite_cymbals_ring': '8-second bright ceremonial clash and long shimmering sustain of heavy spun-bronze Levitical temple cymbals in a vast stone courtyard, pure metal percussion, no music.',
    'shofar_tekiah_long': '7-second single pure authentic solo ram horn Shofar Tekiah blast: clear unbroken resonant brassy horn tone holding steady pitch and fading cleanly outdoors, no drums, no music.',
    'shofar_shevarim_wail': '7-second authentic solo ram horn Shofar Shevarim call: three distinct broken mournful rising-and-falling blasts echoing across rocky hills, solo horn only, no music.',
    'shofar_teruah_alarm': '7-second authentic solo ram horn Shofar Teruah alarm: nine rapid crisp staccato trumpet bursts warning from a city wall, solo ram horn only, no music.',
    'silver_trumpets_pair': '8-second stately ceremonial fanfare of two hammered silver ancient straight trumpets (Hatzotzerot) sounding a bright pure fifth unison call across temple courtyard, solo brass, no drums.',
    'ugab_shepherd_flute': '10-second pure solo wooden shepherd reed flute (Ugab) playing a gentle meditative Middle Eastern pentatonic melody outdoors in light breeze, solo woodwind, no accompaniment.',
    'sukkot_lulav_water': '9-second bright fresh water poured from bronze pitcher onto limestone altar mixed with crisp rhythmic shaking of palm fronds and willow branches, pure foley, no music.',
    'temple_coins_scatter': '7-second sharp metallic clatter and spinning rattle of ancient hammered silver shekel coins poured across smooth limestone temple pavement, crisp realistic foley.',
    'purim_scroll_joy': '8-second crisp parchment scroll unrolling followed by energetic wooden hand-ratchet noise-maker click bursts in warm indoor crowd murmur, pure historical foley, no speech.',
}


def build_audio_prompt(aid: str, rel_path: str, label_zh: str) -> str:
    if aid in CUSTOM_AUDIO_PROMPTS:
        return CUSTOM_AUDIO_PROMPTS[aid]
    cat = rel_path.strip('/').split('/')[1]
    clean_name = aid.replace('_', ' ')
    if cat == 'amb' or rel_path.startswith('/audio/amb/'):
        return (
            f'25-second seamless natural historical soundscape for "{clean_name}", pure realistic ambient audio, '
            f'no music, no melodies, no vocals, no speech. Authentic outdoor/ancient architectural acoustics '
            f'capturing {clean_name} with balanced natural room tone and subtle spatial depth.'
        )
    if cat == 'crowd':
        return (
            f'16-second realistic wordless ancient crowd atmosphere for "{clean_name}", no distinct words, no English speech, no music. '
            f'Organic distant acoustic footsteps on packed earth and sand plus natural wordless human murmur fitting {clean_name}.'
        )
    if cat == 'creatures':
        return (
            f'9-second pure wildlife field recording sound effect of {clean_name} in natural Levantine outdoor terrain, '
            f'clean close-to-mid authentic animal vocalization and natural movement foley, no music, no human voice.'
        )
    if cat == 'battle':
        return (
            f'10-second realistic Bronze/Iron Age historical battle sound effect for "{clean_name}", no music, no shouts. '
            f'Crisp tactile wood, bronze armor, chariot wheels, and dust impact acoustics on dry Levantine earth.'
        )
    if cat == 'miracles':
        return (
            f'11-second dramatic natural elements and historical sacred event sound design for "{clean_name}", no music, no vocals. '
            f'Deep acoustic sub-bass resonance, tactile natural forces (wind, fire, stone, water, bronze), realistic cinematic depth.'
        )
    return (
        f'9-second crisp tactile historical foley sound effect for "{clean_name}", pure real-world acoustic materials '
        f'(stone, linen, clay pottery, iron chains, bronze bells, olive wood, water), dry close mic clarity, no music, no speech.'
    )


def build_audio_queue() -> list[dict]:
    spec = importlib.util.spec_from_file_location('m', ROOT / 'scripts/master-audio-hd.py')
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    done_audio = {x[0] for x in m.BGM_SPECS} | {x[0] for x in m.SFX_SPECS} | {'seventh_seal_hush'}

    cat_txt = (ROOT / 'scripts/sound-script/catalog.mjs').read_text(encoding='utf-8')
    bgm_zh = load_audio_labels(cat_txt, 'BGM_LABELS_ZH')
    amb_zh = load_audio_labels(cat_txt, 'AMB_LABELS_ZH')
    pairs = re.findall(r"^\s+([a-z0-9_]+):\s*'(/audio[^']+)'", cat_txt, re.M)

    items = []
    for aid, rel_path in pairs:
        if aid in done_audio:
            continue
        parts = rel_path.strip('/').split('/')  # e.g. ['audio', 'amb', 'deep_ocean.m4a'] or ['audio-bank', 'feasts', ...]
        sub_dir = parts[1]
        label = bgm_zh.get(aid) or amb_zh.get(aid) or aid
        items.append({
            'id': aid,
            'subDir': sub_dir,
            'targetPublicPath': rel_path,
            'zh': label,
            'prompt': build_audio_prompt(aid, rel_path, label),
        })
    return items


# Free alias rules from missing scene IDs -> existing asset IDs in origin/main:public/assetlib/catalog.json
EXACT_ALIAS_RULES: dict[str, str] = {
    'person.paul.apostle': 'person.paul_prime_tentmaker',
    'building.temple_jerusalem': 'building.temple_herod',
    'building.temple_solomon': 'building.temple_herod',
    'person.jeremiah.prophet': 'person.jeremiah_elder_lamenting',
    'person.ezekiel.priest': 'person.ezekiel_elder_temple_vision',
    'building.tabernacle_courtyard': 'building.tabernacle_curtain_entrance',
    'prop.scroll_epistle': 'prop.sealed_scroll',
    'prop.scroll_law': 'prop.scroll_reed_pen',
    'prop.scroll_scripture': 'prop.scroll_reed_pen',
    'prop.scroll_genealogy': 'prop.scroll_reed_pen',
    'prop.scroll_letter': 'prop.sealed_scroll',
    'prop.scroll_decree': 'prop.sealed_scroll',
    'prop.scroll_chronicles': 'prop.scroll_reed_pen',
    'prop.scroll_wisdom': 'prop.scroll_reed_pen',
    'person.korah_sons.placeholder': 'person.group_korah_sons',
    'person.israelite_elder': 'person.group_israel_tribes_elders',
    'person.esther.queen': 'person.esther_prime_scepter_plea',
    'person.daniel.elder': 'person.daniel_prime_window_prayer',
    'person.jonah.prophet': 'person.jonah_prime_nineveh_herald',
    'person.john_apostle.elder': 'person.john_prime_ephesus_apostle',
    'prop.coins_silver': 'prop.thirty_silver_coins',
    'prop.ephod_priest': 'prop.ephod_breastplate',
    'prop.staff_shepherd': 'prop.shepherd_staff',
    'prop.throne_heaven': 'prop.rev_throne_rainbow_glass_sea',
    'prop.four_living_creatures': 'prop.ezekiel_wheels_glory',
    'building.babel_tower': 'building.babel_city',
}

FORBIDDEN_DEITY_RE = re.compile(r'^person\.(god|yahweh|jehovah|lord_god|angel|seraph|cherub|holy_spirit|messenger_lord)\b')


def s1_prompt(asset_id: str) -> tuple[str, str]:
    """Return (backdrop, clean positive 3:4 prompt) for standalone scene sprite."""
    kind, *rest = asset_id.split('.')
    raw_name = '_'.join(rest).replace('_', ' ')
    if kind == 'person':
        backdrop = '#D2DED2'
        hint = 'ancient Near Eastern / Levantine biblical historical figure'
        if any(w in raw_name for w in ['king', 'monarch', 'pharaoh', 'herod', 'nebuchadnezzar', 'cyrus', 'artaxerxes', 'ahasuerus', 'darius']):
            hint = 'ancient Near Eastern royal monarch in authentic period woven wool robe and modest bronze-age/iron-age circlet headband'
        elif any(w in raw_name for w in ['priest', 'levite', 'jeshua', 'eleazar', 'eli', 'zadok']):
            hint = 'ancient Levitical priest in pure white woven linen tunic, woven sash, and cloth miter turban'
        elif any(w in raw_name for w in ['prophet', 'amos', 'hosea', 'micah', 'joel', 'haggai', 'zechariah', 'habakkuk', 'nahum', 'obadiah', 'malachi', 'zephaniah', 'eliphaz', 'bildad', 'zophar', 'job', 'elihu', 'baruch']):
            hint = 'ancient Hebrew prophet or elder sage in humble woven camel-hair or striped earth-tone wool cloak and leather sandals'
        elif any(w in raw_name for w in ['soldier', 'commander', 'warrior', 'captain', 'centurion', 'guard', 'johanan', 'joab', 'abner', 'naaman']):
            hint = 'ancient Levantine or bronze/iron-age military commander in scale tunic and simple leather belt'
        elif any(w in raw_name for w in ['apostle', 'deacon', 'silas', 'apollos', 'timothy', 'titus', 'barnabas', 'stephen', 'philip']):
            hint = '1st-century Mediterranean believer/traveler in simple undyed Roman-Judean wool tunic and mantle'
        elif any(w in raw_name for w in ['placeholder', 'group', 'choir', 'singers', 'elders', 'crowd', 'musician', 'sons', 'daughters']):
            hint = 'small tight cluster of 3 to 4 ancient Near Eastern historical figures standing calmly together in woven period robes'
        return backdrop, (
            f'Vertical 3:4 portrait museum-grade painterly historical storybook realism full-body standee of "{raw_name}" ({hint}), '
            f'realistic 7-to-7.5-head human proportions, bare unadorned head above hair or modest woven period headcloth, '
            f'authentic ancient Levantine sandals standing cleanly with generous margin on a completely flat uniform solid pale sage-green (#D2DED2) studio backdrop, completely unlettered blank canvas background.'
        )

    if kind == 'building':
        backdrop = '#FFFFFF'
        return backdrop, (
            f'Vertical 3:4 portrait museum-grade archaeological miniature architectural illustration of ancient Levantine "{raw_name}", '
            f'weathered dressed limestone masonry, cedar timber lintels, or woven black goat-hair tent craft accurate to biblical Bronze/Iron/1st-century Near East, '
            f'isolated cleanly centered with generous white margin on a completely blank uniform solid pure white (#FFFFFF) studio backdrop.'
        )

    if kind == 'fauna':
        backdrop = '#FFFFFF'
        return backdrop, (
            f'Vertical 3:4 portrait natural-history museum painterly realism illustration of Levantine "{raw_name}", '
            f'calm anatomical accuracy in full profile, isolated cleanly centered with wide pure white margins on a completely blank uniform solid pure white (#FFFFFF) studio backdrop.'
        )

    if kind == 'flora':
        backdrop = '#FFFFFF'
        return backdrop, (
            f'Vertical 3:4 portrait museum painterly realism illustration of Levantine plant "{raw_name}", '
            f'accurate Mediterranean foliage, bark, and fruit/grain detail floating cleanly in the center of a completely blank uniform solid pure white (#FFFFFF) studio backdrop.'
        )

    # prop
    backdrop = '#FFFFFF'
    return backdrop, (
        f'Vertical 3:4 portrait museum-grade historical artifact illustration of ancient Levantine "{raw_name}", '
        f'authentic hammered bronze, limestone, olive wood, woven linen, or hand-thrown terracotta craftsmanship, '
        f'centered clearly with generous margin on a completely blank uniform solid pure white (#FFFFFF) studio backdrop.'
    )


ERA_PANORAMAS = [
    ('era_01_creation', '创世与伊甸黎明', 'Primordial golden-amber sunrise breaking over lush misty Edenic river valleys, ancient cedars, fig groves, and crystal mist rising from the four headwaters before any stone city existed'),
    ('era_02_flood', '方舟洪涛与虹约', 'Towering dark deluge storm clouds parting at dawn over receding vast waters, a massive flat-roofed pitch-dark cedar rectangular ark vessel resting atop snowy Ararat ridges beneath a luminous seven-hued covenant rainbow'),
    ('era_03_patriarchs', '列祖帐棚与古商道', 'Golden late-afternoon sunlight across Canaanite limestone hills near Hebron oaks, black goat-hair nomadic family tents, stone well, grazing sheep flocks, and winding dusty ancient caravan ridge trail'),
    ('era_04_egypt_exodus', '埃及红海与云火柱', 'Dramatic split dawn between Egyptian mudbrick river granaries and the parted emerald-teal water walls of the Red Sea illuminated by a towering vertical pillar of amber fire and glowing cloud'),
    ('era_05_sinai_wilderness', '西奈圣山与旷野会幕', 'Rugged red-granite Sinai mountain plateau framing the acacia-and-linen Tabernacle courtyard surrounded by organized dark tribal tent encampments beneath an awe-inspiring radiant cloud'),
    ('era_06_conquest_judges', '约旦渡口与士师时期', 'Sunlit Jordan River valley, high fortified stone walls of Jericho overlooking date palms, terraced Judean hill orchards, and olive-tree watchtowers along ancient ridge paths'),
    ('era_07_united_kingdom', '大卫所罗门荣耀王国', 'Golden-hour panorama of Jerusalem’s Mount Moriah gleaming with white dressed limestone walls, copper roofs, cedar colonnades of Solomon’s Temple, terraced vineyards, and busy stone courtyard steps'),
    ('era_08_divided_kingdom', '双国先知与迦密烈火', 'Dramatic olive-wooded limestone ridge of Mount Carmel overlooking the Kishon valley and sparkling distant Mediterranean sea under storm-parting golden sunbeams'),
    ('era_09_exile', '被掳巴比伦河畔', 'Twilight along the Euphrates river willows outside towering lapis-blue glazed brick walls and stepped mudbrick ziggurat terraces of ancient Babylon under amber sunset haze'),
    ('era_10_return_restoration', '归回重筑耶路撒冷', 'Crisp hopeful morning mist rising above newly raised pale limestone city walls, timber scaffolding, and rebuilt Second Temple courtyard terraces across Jerusalem’s hills'),
    ('era_11_gospels', '加利利海与耶路撒冷福音', 'Serene sapphire Sea of Galilee framed by basalt Capernaum fishing boats, olive groves on the Mount of Olives, and ancient Jerusalem’s sunlit limestone arches in warm early-morning glow'),
    ('era_12_apostles_revelation', '保罗宣教航路与拔摩启示', 'First-century Roman-era Mediterranean stone harbor colonnade at Ephesus or Caesarea with wooden twin-masted grain ship setting sail toward distant rocky volcanic Patmos cliffs bathed in amber celestial horizon light'),
]


def build_art_queue() -> tuple[list[dict], dict[str, str]]:
    cat = json.loads(subprocess.check_output(['git', 'show', 'origin/main:public/assetlib/catalog.json'], text=True))
    reg_ids = set(cat['assets'].keys()) | set(cat['aliases'].keys())
    reg_assets = set(cat['assets'].keys())

    # Validate alias targets actually exist in origin/main catalog
    alias_map: dict[str, str] = {}
    for src_id, dst_id in EXACT_ALIAS_RULES.items():
        if src_id not in reg_ids and dst_id in reg_ids:
            alias_map[src_id] = dst_id

    files = subprocess.check_output(['git', 'ls-tree', '-r', '--name-only', 'origin/main', 'public/data/scenes'], text=True).splitlines()
    scene_files = [f for f in files if f.endswith('.json') and not f.endswith('index.json')]
    proc = subprocess.Popen(['git', 'cat-file', '--batch'], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    out, _ = proc.communicate(''.join(f'origin/main:{f}\n' for f in scene_files).encode())
    miss = collections.Counter()
    pos = 0
    while pos < len(out):
        nl = out.find(b'\n', pos)
        if nl == -1:
            break
        sz = int(out[pos:nl].decode().split()[2])
        pos = nl + 1
        d = json.loads(out[pos:pos + sz])
        pos += sz + 1
        for el in d.get('elements', []):
            aid = el.get('asset')
            if not aid or aid in reg_ids or aid in alias_map:
                continue
            if FORBIDDEN_DEITY_RE.match(aid):
                continue
            miss[aid] += 1

    # S1: Top 220 truly missing standalone scene sprites (3:4 1K)
    art_items: list[dict] = []
    seen_targets: set[str] = set()
    s1_count = 0
    for aid, freq in miss.most_common():
        if s1_count >= 220:
            break
        kind, *rest = aid.split('.')
        folder_map = {'person': 'persons', 'building': 'buildings', 'prop': 'props', 'fauna': 'fauna', 'flora': 'flora'}
        folder = folder_map.get(kind, 'props')
        slug = '_'.join(rest)
        rel_out = f'wave2-sprites/{folder}/{slug}.png'
        if rel_out in seen_targets:
            # Map colliding slug (e.g. different age suffix) as alias rather than duplicating image
            alias_map[aid] = aid
            continue
        seen_targets.add(rel_out)
        backdrop, prompt = s1_prompt(aid)
        art_items.append({
            'id': aid,
            'group': 's1',
            'aspect': '3:4',
            'size': '1K',
            'backdrop': backdrop,
            'freq': freq,
            'outRel': rel_out,
            'prompt': prompt,
        })
        s1_count += 1

    # S3A: 12 Eras + 66 Book Panoramas (78 items, 16:9 2K)
    for eid, zh, desc in ERA_PANORAMAS:
        art_items.append({
            'id': eid,
            'group': 's3a',
            'aspect': '16:9',
            'size': '2K',
            'zh': zh,
            'outRel': f'eras-2k/{eid}.png',
            'prompt': (
                f'Widescreen 16:9 panoramic 2K museum classical fine-art oil landscape painting: {desc}. '
                f'Rich warm museum oil brushwork, atmospheric golden-hour perspective, expansive unlettered sky and natural ground extending seamlessly to all four edges.'
            ),
        })

    guides = json.loads((ROOT / 'public/data/packs/bible-66books-guides.json').read_text(encoding='utf-8'))
    for b in guides['books']:
        bid = b['id']
        places = ', '.join(b.get('keyPlaces') or []) or b.get('writingLocation') or 'ancient Holy Land'
        theme = b.get('theme', '')
        era = b.get('dateSpan', '')
        art_items.append({
            'id': f'scene_{bid}',
            'group': 's3a',
            'aspect': '16:9',
            'size': '2K',
            'zh': f"{b['zh']}全景",
            'outRel': f'book-scenes-2k/{bid}.png',
            'prompt': (
                f'Widescreen 16:9 panoramic 2K classical museum fine-art oil painting illustrating ancient historical scenery around {places} ({era}), '
                f'capturing atmosphere of ({b["en"]} era heritage: {theme[:160]}). '
                f'Pure borderless fine-art oil landscape with open unlettered painted sky and authentic ancient architecture extending edge to edge.'
            ),
        })

    # S3B: 137 Bible Landmarks Historical Panoramas (16:9 1K)
    lm_data = json.loads((ROOT / 'public/data/packs/bible-landmarks-encyclopedia.json').read_text(encoding='utf-8'))
    lm_list = lm_data['landmarks'] if isinstance(lm_data, dict) and 'landmarks' in lm_data else lm_data
    for lm in lm_list:
        lid = lm['id']
        geo = (lm.get('geography') or '')[:140]
        hist = (lm.get('eraHistory') or '')[:140]
        art_items.append({
            'id': f'lm_{lid}',
            'group': 's3b',
            'aspect': '16:9',
            'size': '1K',
            'zh': lm['zh'],
            'outRel': f'landmarks-16x9/{lid}.png',
            'prompt': (
                f'Widescreen 16:9 historical archaeological reconstruction oil painting of biblical site {lm["en"]} in {lm.get("region", "Levant")} '
                f'during Bronze/Iron/1st-century antiquity: {geo} {hist}. '
                f'Warm golden Levantine sunlight, authentic ancient stonework and natural terrain, pure borderless painting with open sky and empty foreground.'
            ),
        })

    # S3C: 76 Miracles + 44 Parables Story Cards (120 items, 3:4 1K)
    for mir in guides['miracles']:
        mid = mir['id']
        place = mir.get('placeZh') or mir.get('book') or 'Holy Land'
        art_items.append({
            'id': f'miracle_{mid}',
            'group': 's3c',
            'aspect': '3:4',
            'size': '1K',
            'zh': mir['zh'],
            'outRel': f'stories-3x4/miracles/{mid}.png',
            'prompt': (
                f'Vertical 3:4 classical museum fine-art oil painting depicting biblical event "{mir["zh"]}" ({mir.get("ref", "")}) set at {place}, '
                f'authentic ancient Near Eastern environment, dramatic divine light beams through natural sky clouds, '
                f'bare unadorned human heads, pure fine-art canvas with completely open unlettered sky and margins edge to edge.'
            ),
        })

    for par in guides['parables']:
        pid = par['id']
        place = par.get('settingPlace') or 'Galilee'
        core = (par.get('corePoint') or '')[:120]
        art_items.append({
            'id': f'parable_{pid}',
            'group': 's3c',
            'aspect': '3:4',
            'size': '1K',
            'zh': par['zh'],
            'outRel': f'stories-3x4/parables/{pid}.png',
            'prompt': (
                f'Vertical 3:4 warm museum pastoral fine-art oil painting depicting 1st-century Judean/Galilean scene "{par["zh"]}" ({place}): {core}. '
                f'Authentic olive groves, stone threshing floor, terracotta jars, and humble wool garments in golden Mediterranean light, '
                f'pure borderless oil canvas completely blank of any letters or borders.'
            ),
        })

    return art_items, alias_map


def main():
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    audio_items = build_audio_queue()
    art_items, alias_map = build_art_queue()

    (RAW_DIR / 'queue-audio-wave2.json').write_text(
        json.dumps({'total': len(audio_items), 'items': audio_items}, ensure_ascii=False, indent=2),
        encoding='utf-8',
    )
    (RAW_DIR / 'queue-art-wave2.json').write_text(
        json.dumps({'total': len(art_items), 'items': art_items}, ensure_ascii=False, indent=2),
        encoding='utf-8',
    )
    (RAW_DIR / 'wave2-alias-map.json').write_text(
        json.dumps(alias_map, ensure_ascii=False, indent=2),
        encoding='utf-8',
    )

    grp_counts = collections.Counter(x['group'] for x in art_items)
    out_paths = [x['outRel'] for x in art_items]
    assert len(out_paths) == len(set(out_paths)), 'Duplicate output paths found!'
    print(f'queue-audio-wave2.json: {len(audio_items)} items')
    print(f'queue-art-wave2.json  : {len(art_items)} items -> {dict(grp_counts)}')
    print(f'wave2-alias-map.json  : {len(alias_map)} free alias mappings')


if __name__ == '__main__':
    main()
