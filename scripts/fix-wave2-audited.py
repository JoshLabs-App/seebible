#!/usr/bin/env python3
"""
根据 wave2-audit-report.json 的 164 项检出执行分级精准清洗：
- 一级（93 张纯横幅/故事卡四角伪签名）：等比裁边（上 2% / 下 6% / 左右各 4%），0 费用直接覆盖原 PNG；
- 二级（71 张需重绘）：去除 museum/artifact/archaeological 触发词，注入针对性修正指令 + audit reason/fixHint，
  输出 assets-source/sprint-raw/_qa/wave2-fix-queue.json 与全量 164 项复审清单 wave2-recheck-list.json。
"""
import json
import re
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / 'assets-source/sprint-raw'
QA_DIR = RAW_DIR / '_qa'
AUDIT_PATH = QA_DIR / 'wave2-audit-report.json'
QUEUE2_PATH = RAW_DIR / 'queue-art-wave2.json'

TRIGGER_WORDS_RE = re.compile(r'\b(archaeological|museum-grade|museum|artifact)\b', re.I)

SUBJECT_OVERRIDES = {
    'prop.stream_water': 'A clear winding desert wadi stream of flowing blue-silver water rippling over smooth pale limestone pebbles with small green reeds on bare banks (NOT a jar or pitcher)',
    'prop.brick_clay': 'A neat small stack of rough sun-dried ancient Egyptian mud clay bricks mixed with golden chopped straw sitting cleanly in the center (NOT a ceramic jug)',
    'prop.whirlwind': 'A towering swirling dust-and-cloud desert whirlwind vortex rising dramatically on a clean isolated pale background (NOT a bronze stand or pole)',
    'prop.basket_wicker': 'An authentic ancient woven palm-leaf and reed wicker basket with open braided rim (NOT pottery or ceramic jar)',
    'prop.chariot_fire': 'A dramatic glowing amber-crimson winged-flame ancient two-wheeled bronze war chariot ablaze with living golden fire (NOT a basin or brazier)',
    'prop.great_sheet': 'A large white woven linen sheet held up at four corners containing calm painted clean and unclean animals resting on the cloth (NOT a bronze metal plaque)',
    'prop.crown_gold': 'A low ancient Near Eastern hammered pure gold royal circlet crown resting flat and centered (NOT a cup, goblet, or display rod)',
    'prop.robe_king': 'A draped purple-and-crimson royal woven wool mantle cloak displayed cleanly on an invisible form with zero human face, statue, or head',
    'prop.ash_heap': 'A low smoldering conical mound of grey wood ash and pale potsherds on packed earth with subtle dying embers, completely isolated without labels or scale bars',
    'prop.frankincense': 'A small mound of translucent golden-white resin tears resting in a shallow unglazed terracotta bowl cleanly separated from solid pure #FFFFFF studio backdrop',
    'prop.dry_land': 'An isolated wedge diorama of cracked parched sun-baked ochre clay ground and dry pebbles cleanly separated from pure #FFFFFF studio backdrop',
    'person.ebed_melech.official': 'Full-body standing Cushite Ethiopian court official in crimson and linen ancient Near Eastern robe, completely bare unadorned wrists with zero wristwatch or jewelry',
    'person.zelophehad_daughters.manasseh': 'Exact group of FIVE ancient Israelite women standing together side by side in modest woven wool cloaks and headscarves (count exactly 5 women clearly visible)',
    'person.priscilla.tentmaker': '1st-century Judean/Roman woman tentmaker in plain olive-ochre woven tunic holding blank leather hide and ancient bronze iron spring wool-shears (NOT modern looped scissors)',
    'person.eliakim.official': 'Ancient Judah royal steward in warm cream-and-ochre embroidered woven tunic and dark wool sash standing cleanly with wide margin against solid flat pale sage-green (#D2DED2) backdrop so garment edges contrast sharply',
    'scene_jer': 'Wide biblical Old Testament panoramic painting of Jerusalem Mount Moriah with Solomon-era pale limestone walls, flat-roofed mudbrick houses, and stone altar smoke, strictly ZERO post-biblical Islamic domes and ZERO minarets',
    'scene_john': 'Wide 1st-century biblical panoramic painting of Herod-era Jerusalem Temple white limestone colonnades and Mount of Olives in morning light, strictly ZERO Islamic Dome of the Rock and ZERO minarets',
    'scene_rom': 'Wide 1st-century classical Roman Empire forum, stone triumphal arch, travertine colonnade, and distant brick aqueducts under warm sunlight, strictly ZERO Renaissance basilica domes',
    'miracle_mir_02': 'Noah flat-roofed pitch-dark rectangular cedar wooden chest Ark (Tebah) resting safely over receding floodwaters with dove flying above, strictly flat rectangular box hull and zero curved ship prow',
    'miracle_mir_31': 'Old Testament Levantine warriors in bronze-scale tunics and simple conical bronze caps (strictly ZERO Roman legionary segmented plate armor or red-crested helmets)',
    'miracle_mir_76': '1st-century wooden Roman Mediterranean twin-masted ancient grain cargo ship with square linen sails battered by storm waves (strictly ZERO post-medieval tall-ship rigging or cannons)',
    'parable_par_09': '1st-century Galilean clay pottery bowls and earthenware oil lamp on packed stone floor (strictly ZERO glass jars)',
    'parable_par_30': '1st-century Jerusalem limestone Temple outer courtyard colonnade where a Pharisee and a humble tax collector pray far apart (strictly NO modern backpack and NOT a dirt road)',
}


def trim_banner_corners(png_path: Path) -> None:
    with Image.open(png_path) as im:
        w, h = im.size
        # Crop 8% height (2% top, 6% bottom where AI puts signatures) + 4% left + 4% right -> exact same aspect ratio!
        nx = int(round(w * 0.04))
        ny = int(round(h * 0.02))
        nw = int(round(w * 0.92))
        nh = int(round(h * 0.92))
        cropped = im.crop((nx, ny, nx + nw, ny + nh)).resize((w, h), Image.Resampling.LANCZOS)
        cropped.save(png_path, 'PNG')


def build_fix_prompt(item: dict, audit_rec: dict) -> str:
    aid = item['id']
    base = item.get('prompt', '')
    base_clean = TRIGGER_WORDS_RE.sub('hand-painted classical', base)
    cats = set(audit_rec.get('categories', []))
    reason = audit_rec.get('reason', '')
    fix_hint = audit_rec.get('fixHint', '')

    extra = []
    if aid in SUBJECT_OVERRIDES:
        extra.append(SUBJECT_OVERRIDES[aid])
    if 'deity_or_halo' in cats or aid.startswith('miracle_') or aid.startswith('parable_'):
        extra.append('CRITICAL RULE: completely ordinary bare unadorned human heads with ZERO halo, ZERO nimbus, ZERO circular glow around any head')
    if 'text_or_signature' in cats:
        extra.append('CRITICAL RULE: strictly ZERO letters, ZERO labels, ZERO measurement scale bars, ZERO museum placards, ZERO artist signature in all four corners')
    if 'style_drift' in cats:
        extra.append('CRITICAL STYLE: rich hand-painted classical oil-on-canvas brushstroke texture (strictly NOT a photograph, NOT a tabletop diorama, NOT a modern display stand)')
    if 'sprite_cutout_or_anatomy' in cats:
        extra.append('CRITICAL FRAMING: complete unclipped head-to-toe / whole-object silhouette centered with generous empty margin on flat solid uniform studio background')
    if fix_hint and aid not in SUBJECT_OVERRIDES:
        extra.append(f'Targeted correction: {fix_hint}')
    elif reason and aid not in SUBJECT_OVERRIDES:
        extra.append(f'Avoid previous flaw: {reason}')

    return f"{base_clean} {' '.join(extra)}".strip()


def main() -> None:
    report = json.loads(AUDIT_PATH.read_text(encoding='utf-8'))
    q2 = json.loads(QUEUE2_PATH.read_text(encoding='utf-8'))
    q2_by_id = {it['id']: it for it in q2['items']}

    trimmed = []
    fix_queue = []
    recheck_list = []

    for rec in report['failedItems']:
        aid = rec['id']
        orig = q2_by_id.get(aid)
        if not orig:
            raise KeyError(f'Missing in queue2: {aid}')
        cats = set(rec.get('categories', []))
        is_sprite = rec['webpRel'].startswith('public/sprites/')
        recheck_list.append(aid)

        if cats == {'text_or_signature'} and not is_sprite and rec.get('severity') == 'minor':
            png_path = RAW_DIR / orig['outRel']
            trim_banner_corners(png_path)
            trimmed.append(aid)
        else:
            new_item = dict(orig)
            new_item['prevReason'] = rec.get('reason', '')
            new_item['prevCategories'] = rec.get('categories', [])
            new_item['prompt'] = build_fix_prompt(orig, rec)
            fix_queue.append(new_item)

    (QA_DIR / 'wave2-fix-queue.json').write_text(
        json.dumps({'total': len(fix_queue), 'trimmedCount': len(trimmed), 'trimmedIds': trimmed, 'items': fix_queue}, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
    )
    (QA_DIR / 'wave2-recheck-list.json').write_text(
        json.dumps(recheck_list, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
    )
    print(f'Wave 2 清洗就绪：零成本等比裁边 {len(trimmed)} 张（已完成 PNG 覆盖），待重绘 {len(fix_queue)} 张，待复审合计 {len(recheck_list)} 张')


if __name__ == '__main__':
    main()
