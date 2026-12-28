"""
场景大画面的摆放与镜头算法（Python 版），预览脚本和 check-tableaux 共用。
必须与网页 src/features/seamless/tableau/tableauLayout.ts 保持一致：
  - 图层框 box=[x0,y0,x1,y1]，单位 H（画面高度），x 从画面中线起算；
  - set 的位移 / 缩放以图层底边中点为原点；
  - 镜头推近 cam.s 随屏幕宽高比打折（宽屏少推一点，多看两边）：
      f = clamp(1 − (宽高比 − 0.6) × 0.35, 0.65, 1)，s' = 1 + (s − 1) × f
    再按图层深度打折：k = 1 + (s' − 1) × (0.55 + 0.45 × depth)，以世界点 (fx, fy) 为原点缩放，
    并把 fx 平移到屏幕正中（镜头看向 fx）：屏幕 x = W/2 + (x − fx) × k × H，屏幕 y = fy·H + (y − fy) × k × H。
"""

from __future__ import annotations


def cam_scale(cam: dict, W: float, H: float) -> float:
    a = W / H
    f = min(1.0, max(0.65, 1 - (a - 0.6) * 0.35))
    return 1 + (cam.get('s', 1) - 1) * f


def layer_k(layer: dict, beat: dict, W: float, H: float) -> float:
    return 1 + (cam_scale(beat.get('cam', {}), W, H) - 1) * (0.55 + 0.45 * layer['depth'])


def to_screen(layer: dict, beat: dict, W: float, H: float, x: float, y: float):
    """图层上一点（单位 H）在这一段、这个屏幕尺寸下的屏幕像素位置。"""
    x0, _, x1, y1 = layer['box']
    st = beat.get('set', {}).get(layer['id'], {})
    s = st.get('s', 1.0)
    cam = beat.get('cam', {})
    k = layer_k(layer, beat, W, H)
    ox, oy = W / 2 + (x0 + x1) / 2 * H, y1 * H
    px, py = W / 2 + x * H, y * H
    p1x = ox + (px - ox) * s + st.get('x', 0) * H
    p1y = oy + (py - oy) * s + st.get('y', 0) * H
    fx, fy = W / 2 + cam.get('fx', 0) * H, cam.get('fy', 0.3) * H
    return fx + (p1x - fx) * k - cam.get('fx', 0) * H, fy + (p1y - fy) * k


# 审片与门禁统一用这几种屏幕：手机竖屏、iPad 竖横、电脑横屏
SCREENS = [
    ('phone', '手机竖屏', 390, 844),
    ('ipad', 'iPad 竖屏', 820, 1180),
    ('ipadL', 'iPad 横屏', 1180, 820),
    ('desk', '电脑横屏', 1440, 860),
]


# ---------------------------------------------------------------------------
# 大画面打开时仍留在屏幕上的页面控件（沉浸模式下地图专用控件已淡出，见 chapter-tableau.css）。
# 数值照抄 CSS：tokens.css 的底栏 / 播放坞令牌、layout-hud.css 的顶部栏、stage-play.css 的顶部经文字幕、
# chapter-tableau.css 的 .ct-hud。改了那些 CSS 要同步这里，门禁和审片图都按这里算。
# ---------------------------------------------------------------------------

# 各屏幕的系统安全区（上, 下）：iPhone 47 / 34，iPad 24 / 20，电脑网页 0
SAFE_AREA = {'phone': (47, 34), 'ipad': (24, 20), 'ipadL': (24, 20), 'desk': (0, 0)}
GUTTER = 16                 # --screen-side-gutter
TABBAR_H = 58               # --floating-tabbar-height
STACK_GAP = 8               # --floating-stack-gap
PLAY_H = 112                # --stage-play-h 缺省（播放坞实测高度）
PLAY_W = 400                # .stage-play-card 宽 min(100%, 400px)
TOPBAR_H = 38               # 顶部栏一行（胶囊 36 / 圆钮 38）
VERSE_TOP = 50              # 顶部经文字幕从安全区下 50px 开始
VERSE_H = 4 + 3 * 18 * 1.65  # 最多 3 行，按最大字号 18px 算
VERSE_W = 560


def caption_size(beat: dict, W: float) -> tuple[float, float]:
    """段名框（.ct-caption）大约的宽高：经文出处 11.5px + 段名 14px + 「地点说明」11px，放不下就折成两行。"""
    close_w = 12.5 * 5 + 28           # 「回到地图」按钮
    room = min(420.0, W - 2 * GUTTER - close_w - 10)
    want = len(beat.get('ref', '')) * 7 + len(beat.get('title', '')) * 14 + 4 * 11 + 16 + 24
    return min(want, room), (34.0 if want <= room else 56.0)


def page_controls(key: str, W: float, H: float, beat: dict | None = None) -> list[tuple[str, float, float, float, float]]:
    """(名字, x0, y0, x1, y1) 屏幕像素。最后一项是大画面自己的段名框 + 回到地图。"""
    top, bottom = SAFE_AREA[key]
    t = max(12, top)
    clearance = TABBAR_H + max(10, bottom)
    tab_w = min(W - 2 * GUTTER, 436)
    play_w = min(W - 24, PLAY_W)
    verse_w = min(W - 32, VERSE_W)
    hud_bottom = H - (clearance + 2 * STACK_GAP + PLAY_H)
    _cw, ch = caption_size(beat or {}, W)
    return [
        ('顶部栏', GUTTER, t, W - GUTTER, t + TOPBAR_H),
        ('经文字幕', (W - verse_w) / 2, t + VERSE_TOP, (W + verse_w) / 2, t + VERSE_TOP + VERSE_H),
        ('播放坞', (W - play_w) / 2, H - clearance - STACK_GAP - PLAY_H, (W + play_w) / 2, H - clearance - STACK_GAP),
        ('底栏', (W - tab_w) / 2, H - clearance, (W + tab_w) / 2, H - max(10, bottom)),
        ('段名框', GUTTER, hud_bottom - ch, W - GUTTER, hud_bottom),
    ]


def free_band(key: str, W: float, H: float, beat: dict | None = None) -> tuple[float, float]:
    """顶部控件下沿到段名框上沿之间：主事件和名字标签只能落在这一段高度里。"""
    ctl = page_controls(key, W, H, beat)
    return max(c[4] for c in ctl[:2]) + 6, ctl[-1][2] - 6


def label_rect(text: str, px: float, py: float) -> tuple[float, float, float, float]:
    """名字标签胶囊（.ct-label-text：11.5px，左右各 8px，贴在锚点上方 4px）。"""
    w = len(text) * 11.5 + 16
    return px - w / 2, py - 4 - 20, px + w / 2, py - 4


def overlaps(a, b, pad: float = 2) -> bool:
    """两个矩形（可带名字在前）是否重叠，pad 是额外留的间隙。"""
    a, b = a[-4:], b[-4:]
    return a[0] < b[2] + pad and b[0] < a[2] + pad and a[1] < b[3] + pad and b[1] < a[3] + pad
