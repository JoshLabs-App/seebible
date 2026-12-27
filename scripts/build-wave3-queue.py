#!/usr/bin/env python3
"""
构建 Wave 3 全量扫尾队列（经文溯源 + 五阶段衣冠硬绑定 + 神格/婴孩双硬拦截）：
- 从 origin/main:public/assetlib/catalog.json + Wave 2 s1 (220) + wave2-alias-map.json (25)
  反扫 origin/main:public/data/scenes/ 全部剩余缺口（340 -> 拦 2 神格 + 8 婴孩/少年 = 330 项）
- 输出：
  1. assets-source/sprint-raw/queue-art-wave3.json
  2. assets-source/sprint-raw/_qa/wave3-blocked-ids.json
"""
import collections
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / 'assets-source/sprint-raw'
QA_DIR = RAW_DIR / '_qa'

FORBIDDEN_DEITY_RE = re.compile(
    r'^person\.(god|yahweh|jehovah|lord_god|angel|seraph|cherub|holy_spirit|messenger_lord)\b'
)
FORBIDDEN_AGE_RE = re.compile(r'\b(child|infant|baby|boy|girl|toddler|newborn|youth)\b')

STAGE_NOTES = {
    'stage0_eden': (
        'Creation / pre-fall Eden era (Genesis 1-2): zero man-made masonry buildings, '
        'zero cities, zero iron tools, primeval lush mist-watered flora and raw natural earth'
    ),
    'stage1_early': (
        'Antediluvian & Post-Flood dawn (Genesis 3-11): rough unhewn stone altars, '
        'humble animal-skin or coarse undyed handspun wool tunics, flat-roofed pitched cedar wooden box Ark if boat, early mudbrick craftsmanship'
    ),
    'stage2_patriarch': (
        'Bronze Age Patriarchal semi-nomadic Levant (Genesis 12-50, Job): striped earth-tone woven wool robes, '
        'cloth headcloth with cord, leather sandals, black goat-hair tents, low circular fieldstone wells, NO Greco-Roman armor, NO medieval European gear'
    ),
    'stage3_exodus_sinai': (
        'Exodus & Sinai Wilderness era: Egyptian linen kilts/mudbrick for Egyptian figures, '
        'Israelite striped wool robes or Levitical pure white woven linen tunic/sash/cloth miter, acacia wood & dyed linen Tabernacle craft, NO Roman armor, NO Solomon domes'
    ),
    'stage4_kingdoms_exile': (
        'Iron Age Israelite Kingdoms / Assyrian-Babylonian Exile / Persian Return: '
        'Levantine dressed limestone, bronze/iron scale armor for soldiers (never Roman legionary plate), '
        'period-accurate Near Eastern royal wool/linen robes without medieval crowns or modern props'
    ),
    'stage5_nt_roman': (
        '1st-Century Judea & Roman Mediterranean: 1st-century Judean undyed linen/wool tunics and tallit mantles, '
        'authentic 1st-century Roman lorica/toga ONLY for Roman officials/soldiers, stone Galilean everyday craft, NO Gothic/Renaissance architecture'
    ),
}

STAGE_GROUPS = {
    'exod': 'stage3_exodus_sinai',
    'lev': 'stage3_exodus_sinai',
    'num': 'stage3_exodus_sinai',
    'deut': 'stage3_exodus_sinai',
    'matt': 'stage5_nt_roman',
    'mark': 'stage5_nt_roman',
    'luke': 'stage5_nt_roman',
    'john': 'stage5_nt_roman',
    'acts': 'stage5_nt_roman',
    'rom': 'stage5_nt_roman',
    '1cor': 'stage5_nt_roman',
    '2cor': 'stage5_nt_roman',
    'gal': 'stage5_nt_roman',
    'eph': 'stage5_nt_roman',
    'phil': 'stage5_nt_roman',
    'col': 'stage5_nt_roman',
    '1thess': 'stage5_nt_roman',
    '2thess': 'stage5_nt_roman',
    '1tim': 'stage5_nt_roman',
    '2tim': 'stage5_nt_roman',
    'titus': 'stage5_nt_roman',
    'phlm': 'stage5_nt_roman',
    'heb': 'stage5_nt_roman',
    'jas': 'stage5_nt_roman',
    '1pet': 'stage5_nt_roman',
    '2pet': 'stage5_nt_roman',
    '1john': 'stage5_nt_roman',
    '2john': 'stage5_nt_roman',
    '3john': 'stage5_nt_roman',
    'jude': 'stage5_nt_roman',
    'rev': 'stage5_nt_roman',
}

NATURE_BUILDING_RE = re.compile(
    r'\b(cave|mountain|plain|river|sea|coast|hillside|pool|road|garden|brook|valley|well)\b'
)
FEMALE_RE = re.compile(r'\b(queen|princess|prophetess|woman|widow|wife|mother|daughter|lady|maid|sister)\b')
ETHNIC_HINTS = [
    ('cush', 'ancient dark-skinned Kushite/Nubian royal heritage, crimson & gold woven mantle and bronze diadem'),
    ('sheba', 'ancient South Arabian Sabaean royal woman in richly embroidered crimson-and-saffron silk-linen robes and modest gold circlet'),
    ('egypt', 'ancient Egyptian royal/court linen garment, pleated white linen, and lapis-gold collar'),
    ('aram', 'ancient Aramean/Syrian royal wool cloak with patterned border and bronze circlet'),
    ('syria', 'ancient Syrian/Aramean court wool robe and bronze-iron period attire'),
    ('babylon', 'Neo-Babylonian fringed indigo/amber court robe and braided beard/headband'),
    ('persia', 'Achaemenid Persian royal fluted robe and modest gold headband'),
    ('philistine', 'Iron Age Aegean-Levantine Philistine bronze scale cuirass and feathered/crested period bronze helm if warrior'),
    ('roman', '1st-century Roman imperial toga or segmented lorica armor with crimson cloak'),
    ('greek', '1st-century Hellenistic Eastern Mediterranean chiton and himation mantle'),
]


def resolve_stage(book: str, chapter: int) -> str:
    if book == 'gen':
        if chapter <= 2:
            return 'stage0_eden'
        if chapter <= 11:
            return 'stage1_early'
        return 'stage2_patriarch'
    if book == 'job':
        return 'stage2_patriarch'
    return STAGE_GROUPS.get(book, 'stage4_kingdoms_exile')


def build_prompt(asset_id: str, occs: list[dict]) -> tuple[str, str, str, str]:
    """Return (stage, backdrop, context_zh, prompt)."""
    primary = occs[0]
    book = primary['book']
    chapter = int(primary['ch'] or 1)
    stage = resolve_stage(book, chapter)
    stage_note = STAGE_NOTES[stage]

    kind, *rest = asset_id.split('.')
    raw_name = ' '.join(rest).replace('_', ' ')
    place_zh = primary.get('placeZh') or ''
    action_zh = primary.get('action') or ''
    ref = primary.get('ref') or f'{book} {chapter}'
    context_summary = f'{ref} | {place_zh} | {action_zh}'.strip(' |')
    clean_guard = (
        'No letters, no captions, no measurement scale bars, no artist signature in any corner, '
        'no picture frame, hand-painted classical oil-on-canvas storybook illustration with rich visible warm brushstrokes, '
        'never a photograph, never a display stand or placard'
    )

    if kind == 'person':
        backdrop = '#D2DED2'
        gender_hint = (
            'historical woman in modest draped period veil/headscarf and full ankle-length woven mantle'
            if FEMALE_RE.search(raw_name)
            else 'historical Near Eastern adult figure (female if biblically female, otherwise bearded or clean-shaven male per role)'
        )
        ethnic_hint = ''
        for kw, desc in ETHNIC_HINTS:
            if kw in raw_name:
                ethnic_hint = desc
                break
        role_hint = ethnic_hint or gender_hint
        if 'king' in raw_name or 'prince' in raw_name:
            role_hint += ', regal embroidered period cloak and simple metallic headband'
        elif 'priest' in raw_name or 'levite' in raw_name:
            role_hint = 'Levitical priest in clean white woven linen tunic, woven patterned girdle sash, and soft folded white cloth miter'
        elif 'scribe' in raw_name or 'counselor' in raw_name or 'official' in raw_name:
            role_hint += ', fine woven linen court robe holding blank unrolled parchment without text'
        elif 'prophet' in raw_name or 'prophetess' in raw_name:
            role_hint += ', humble coarse woven camel-hair/wool mantle, bare unadorned head or simple cloth wrap (no glowing halo)'

        prompt = (
            f'Vertical 3:4 full-body isolated character standee painting of "{raw_name}" ({ref}). '
            f'Role & heritage: {role_hint}. Era fidelity: {stage_note}. '
            f'Realistic 7-to-7.5-head proportions, calm dignified standing pose, full head-to-sandal silhouette centered with generous top/bottom/side margin '
            f'on a completely flat uniform pale sage-green (#D2DED2) studio backdrop, completely bare unadorned head with zero glowing halo. {clean_guard}.'
        )
        return stage, backdrop, context_summary, prompt

    backdrop = '#FFFFFF'
    if kind == 'building':
        if NATURE_BUILDING_RE.search(raw_name):
            prompt = (
                f'Vertical 3:4 isolated historical terrain diorama painting of biblical geographical feature "{raw_name}" ({ref}). '
                f'Era fidelity: {stage_note}. Pure natural limestone rocks, dry gravel, river water, palm/olive scrub or cave mouth with zero modern roads and zero medieval towers, '
                f'isolated cleanly centered with generous pure white (#FFFFFF) margin around every edge. {clean_guard}.'
            )
        else:
            prompt = (
                f'Vertical 3:4 isolated historical architectural oil painting of ancient Near Eastern structure "{raw_name}" ({ref}). '
                f'Era fidelity: {stage_note}. Weathered dressed limestone, mudbrick, cedar beams, or woven black goat-hair tent craft, '
                f'isolated cleanly centered with generous pure white (#FFFFFF) margin around every edge. {clean_guard}.'
            )
        return stage, backdrop, context_summary, prompt

    if kind == 'fauna':
        prompt = (
            f'Vertical 3:4 isolated natural-history oil painting of Levantine animal "{raw_name}" ({ref}). '
            f'Calm anatomical profile, accurate historical breed, isolated cleanly centered with wide pure white (#FFFFFF) margin on all four sides. {clean_guard}.'
        )
        return stage, backdrop, context_summary, prompt

    if kind == 'flora':
        prompt = (
            f'Vertical 3:4 isolated botanical oil painting of Levantine plant "{raw_name}" ({ref}). '
            f'Authentic Mediterranean/Near Eastern foliage, branches, and grain/fruit floating cleanly centered with wide pure white (#FFFFFF) margin. {clean_guard}.'
        )
        return stage, backdrop, context_summary, prompt

    # prop
    prop_notes = ''
    if 'iron_horns' in raw_name:
        prop_notes = 'pair of forged dark hammered iron bull horns carried as prophetic emblem (1 Kings 22:11), '
    elif 'ark' in raw_name and 'covenant' not in raw_name:
        prop_notes = 'flat-roofed pitch-coated cedar rectangular wooden box vessel (Tebah), never curved medieval galleon, '
    elif 'scroll' in raw_name or 'book' in raw_name:
        prop_notes = 'blank aged sheepskin scroll rolled on olive-wood spindles with zero legible letters, '
    elif 'well' in raw_name:
        prop_notes = 'low circular ancient fieldstone well ring, never European wooden roof crank well, '

    prompt = (
        f'Vertical 3:4 isolated painted object study on canvas of biblical item "{raw_name}" ({ref}). '
        f'{prop_notes}Era fidelity: {stage_note}. Authentic hammered bronze, iron, olive wood, linen, limestone, or unglazed terracotta craft, '
        f'entire object centered cleanly with generous pure white (#FFFFFF) margin on all four edges. {clean_guard}.'
    )
    return stage, backdrop, context_summary, prompt


def main() -> None:
    QA_DIR.mkdir(parents=True, exist_ok=True)
    cat = json.loads(subprocess.check_output(['git', 'show', 'origin/main:public/assetlib/catalog.json'], text=True))
    reg_ids = set(cat['assets'].keys()) | set(cat['aliases'].keys())
    q2 = json.loads((RAW_DIR / 'queue-art-wave2.json').read_text(encoding='utf-8'))
    w2_s1 = {it['id'] for it in q2['items'] if it['group'] == 's1'}
    am = json.loads((RAW_DIR / 'wave2-alias-map.json').read_text(encoding='utf-8'))
    known = reg_ids | w2_s1 | set(am.keys())

    files = subprocess.check_output(
        ['git', 'ls-tree', '-r', '--name-only', 'origin/main', 'public/data/scenes'], text=True
    ).splitlines()
    scene_files = [f for f in files if f.endswith('.json') and not f.endswith('index.json')]
    proc = subprocess.Popen(['git', 'cat-file', '--batch'], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    out, _ = proc.communicate(''.join(f'origin/main:{f}\n' for f in scene_files).encode())

    occurrences: dict[str, list[dict]] = collections.defaultdict(list)
    pos = 0
    while pos < len(out):
        nl = out.find(b'\n', pos)
        if nl == -1:
            break
        sz = int(out[pos:nl].decode().split()[2])
        pos = nl + 1
        d = json.loads(out[pos:pos + sz])
        pos += sz + 1
        bk, ch = d.get('book', ''), d.get('chapter', 1)
        place = d.get('place') or {}
        place_zh = place.get('zh', '') if isinstance(place, dict) else str(place)
        for el in d.get('elements', []):
            aid = el.get('asset')
            if aid and aid not in known:
                occurrences[aid].append({
                    'book': bk,
                    'ch': ch,
                    'placeZh': place_zh,
                    'action': el.get('action', ''),
                    'ref': el.get('ref', ''),
                })

    blocked_deity = []
    blocked_age = []
    items = []
    seen_out = set()
    folder_map = {'person': 'persons', 'building': 'buildings', 'prop': 'props', 'fauna': 'fauna', 'flora': 'flora'}

    for aid in sorted(occurrences):
        if FORBIDDEN_DEITY_RE.match(aid):
            blocked_deity.append({'id': aid, 'reason': 'deity_or_angel', 'refs': [o['ref'] for o in occurrences[aid][:3]]})
            continue
        if FORBIDDEN_AGE_RE.search(aid.replace('.', ' ').replace('_', ' ')):
            blocked_age.append({'id': aid, 'reason': 'infant_or_child_stage_rule', 'refs': [o['ref'] for o in occurrences[aid][:3]]})
            continue

        kind, *rest = aid.split('.')
        folder = folder_map.get(kind, 'props')
        slug = '_'.join(rest)
        out_rel = f'wave3-sprites/{folder}/{slug}.png'
        if out_rel in seen_out:
            out_rel = f'wave3-sprites/{folder}/{slug}_{kind}.png'
        seen_out.add(out_rel)

        stage, backdrop, ctx, prompt = build_prompt(aid, occurrences[aid])
        items.append({
            'id': aid,
            'group': 'w3_s1',
            'kind': kind,
            'stage': stage,
            'aspect': '3:4',
            'size': '1K',
            'backdrop': backdrop,
            'context': ctx,
            'refs': [o['ref'] for o in occurrences[aid][:3] if o['ref']],
            'outRel': out_rel,
            'prompt': prompt,
        })

    (RAW_DIR / 'queue-art-wave3.json').write_text(
        json.dumps({'total': len(items), 'items': items}, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
    )
    (QA_DIR / 'wave3-blocked-ids.json').write_text(
        json.dumps(
            {
                'blockedDeityCount': len(blocked_deity),
                'blockedAgeCount': len(blocked_age),
                'blockedDeity': blocked_deity,
                'blockedAge': blocked_age,
            },
            ensure_ascii=False,
            indent=2,
        ) + '\n',
        encoding='utf-8',
    )
    by_kind = collections.Counter(it['kind'] for it in items)
    by_stage = collections.Counter(it['stage'] for it in items)
    print(f'Wave 3 queue built: {len(items)} items -> byKind={dict(by_kind)}')
    print(f'By stage: {dict(by_stage)}')
    print(f'Blocked: deity={len(blocked_deity)}, infant/child={len(blocked_age)}')


if __name__ == '__main__':
    main()
