import { useEffect, useState } from 'preact/hooks';
import { SfIcon } from '../../components/SfIcons';
import { SPECIAL_CHAPTER_CATALOG } from '../../data/specials/catalog';
import './sandbox.css';
import { CartridgeSandboxStage } from './CartridgeSandboxStage';
import { SceneSandboxStage } from './SceneSandboxStage';
import {
  getSandboxParamFromUrl,
  markSandboxReady,
  resolveSandboxPack,
  SANDBOX_CARTRIDGE_PACKS,
  SANDBOX_STRUCTURE_PACKS,
  type SandboxPackEntry,
} from './sandboxRegistry';
import type { SpecialChapterView as SpecialChapterViewType } from '../../features/special/SpecialChapterView';
import type { StructureSandboxStage as StructureSandboxStageType } from './StructureSandboxStage';

export interface SandboxHostProps {
  sandboxParam?: string;
  sandboxId?: string;
}

function readInitialTheme(): 'light' | 'dark' {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

export function SandboxHost({ sandboxParam, sandboxId }: SandboxHostProps) {
  const initialParam = sandboxParam ?? sandboxId;
  const [rawParam, setRawParam] = useState<string>(
    () => initialParam ?? getSandboxParamFromUrl() ?? 'list',
  );
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>(readInitialTheme);

  useEffect(() => {
    if (initialParam !== undefined) {
      setRawParam(initialParam);
    }
  }, [initialParam]);

  useEffect(() => {
    const onPopState = () => {
      setRawParam(getSandboxParamFromUrl() ?? 'list');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeMode);
  }, [themeMode]);

  const activePack = resolveSandboxPack(rawParam);
  const [StructureStageComp, setStructureStageComp] = useState<typeof StructureSandboxStageType | null>(null);
  const [SpecialStageComp, setSpecialStageComp] = useState<typeof SpecialChapterViewType | null>(null);
  const specialId = rawParam.startsWith('special:') ? rawParam.slice('special:'.length).trim() : '';

  useEffect(() => {
    if (!specialId || SpecialStageComp) return;
    let alive = true;
    void import('../../features/special/SpecialChapterView').then((mod) => {
      if (alive) setSpecialStageComp(() => mod.SpecialChapterView);
    });
    return () => {
      alive = false;
    };
  }, [specialId, SpecialStageComp]);

  useEffect(() => {
    if (rawParam === 'creation' || rawParam === 'genesis1') {
      window.location.href = '/creation';
    }
  }, [rawParam]);

  useEffect(() => {
    if (activePack?.kind !== 'structure' || StructureStageComp) return;
    let alive = true;
    void Promise.all([
      import('../../styles/architecture.css'),
      import('./StructureSandboxStage'),
    ]).then(([, mod]) => {
      if (alive) setStructureStageComp(() => mod.StructureSandboxStage);
    });
    return () => {
      alive = false;
    };
  }, [activePack?.kind, StructureStageComp]);

  useEffect(() => {
    if (!activePack) {
      markSandboxReady('list');
    }
  }, [activePack]);

  const navigateSandbox = (nextId: string) => {
    const nextUrl = `?sandbox=${encodeURIComponent(nextId)}`;
    window.history.pushState(null, '', nextUrl);
    setRawParam(nextId);
  };

  const toggleTheme = () => {
    setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  if (specialId) {
    const initialAudit =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('audit') === '1';
    return (
      <div className="sb-shell">
        {SpecialStageComp ? (
          <SpecialStageComp
            specialId={specialId}
            initialAuditMode={initialAudit}
            onBack={() => navigateSandbox('list')}
          />
        ) : null}
      </div>
    );
  }

  if (rawParam.startsWith('scene:')) {
    return <SceneSandboxStage sceneKey={rawParam.slice('scene:'.length)} />;
  }

  if (activePack?.kind === 'structure') {
    return (
      <div className="sb-shell">
        {StructureStageComp ? (
          <StructureStageComp
            pack={activePack}
            themeMode={themeMode}
            onToggleTheme={toggleTheme}
            onBackToList={() => navigateSandbox('list')}
          />
        ) : null}
      </div>
    );
  }

  if (activePack?.kind === 'cartridge') {
    return (
      <div className="sb-shell">
        <CartridgeSandboxStage
          pack={activePack}
          themeMode={themeMode}
          onToggleTheme={toggleTheme}
          onBackToList={() => navigateSandbox('list')}
        />
      </div>
    );
  }

  const renderPackCard = (entry: SandboxPackEntry) => (
    <a
      key={entry.id}
      href={`?sandbox=${encodeURIComponent(entry.id)}`}
      className="sb-pack-card"
      onClick={(e) => {
        e.preventDefault();
        navigateSandbox(entry.id);
      }}
    >
      <div className="sb-pack-head">
        <strong className="sb-pack-title">{entry.title}</strong>
        <span className="sb-badge">{entry.badgeText}</span>
      </div>
      <p className="sb-muted">{entry.subtitle}</p>
      <div className="sb-pack-foot">
        <span className="sb-pack-id">?sandbox={entry.id}</span>
        <SfIcon name="chevron-right" size={14} />
      </div>
    </a>
  );

  return (
    <div className="sb-shell">
      <div className="sb-stage-wrap">
        <header className="sb-topbar">
          <div className="sb-topbar-left">
            <div className="sb-title-block">
              <h1 className="sb-title">圣经世界 · 微包独立沙盒实验室</h1>
              <span className="sb-badge">0 地球 · 0 全书 · 极速单模块验证</span>
            </div>
          </div>

          <div className="sb-topbar-controls">
            <button
              type="button"
              className="sb-btn"
              aria-label="切换日夜主题"
              onClick={toggleTheme}
            >
              <SfIcon name={themeMode === 'dark' ? 'sun' : 'moon'} size={14} />
              <span>{themeMode === 'dark' ? '日间' : '夜间'}</span>
            </button>
            <a href="/" className="sb-btn sb-btn-primary">
              <SfIcon name="globe" size={13} />
              <span>返回完整世界</span>
            </a>
          </div>
        </header>

        <main className="sb-stage-body">
          <section className="sb-section" aria-label="创世记第一章三维互动圣殿">
            <div className="sb-section-head">
              <SfIcon name="sparkles" size={16} />
              <h2 className="sb-section-title">创世记第一章 · 三维互动圣殿</h2>
            </div>
            <div className="sb-grid">
              <a
                href="/creation"
                className="sb-pack-card"
              >
                <div className="sb-pack-head">
                  <strong className="sb-pack-title">创世记第一章 · 六日受造互动圣殿</strong>
                  <span className="sb-badge">Three.js HDR</span>
                </div>
                <p className="sb-muted">太初渊面 · 要有光 · 诸水穹苍 · 聚水露地 · 日月众星 · 巨鲸百鸟 · 百兽与始祖多指触控交互</p>
                <div className="sb-pack-foot">
                  <span className="sb-pack-id">?sandbox=creation</span>
                  <SfIcon name="chevron-right" size={14} />
                </div>
              </a>
            </div>
          </section>

          <section className="sb-section" aria-label="圣经特别章奇观剧场（全自动自审查过审样板）">
            <div className="sb-section-head">
              <SfIcon name="sparkles" size={16} />
              <h2 className="sb-section-title">圣经特别章奇观剧场（{SPECIAL_CHAPTER_CATALOG.length} · 含自审查模式）</h2>
            </div>
            <div className="sb-grid">
              {SPECIAL_CHAPTER_CATALOG.map((item) => (
                <a
                  key={item.id}
                  href={`?sandbox=${encodeURIComponent(`special:${item.id}`)}`}
                  className="sb-pack-card"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateSandbox(`special:${item.id}`);
                  }}
                >
                  <div className="sb-pack-head">
                    <strong className="sb-pack-title">{item.chapterLabel} · {item.title}</strong>
                    <span className="sb-badge">{item.actsCount} 幕过审</span>
                  </div>
                  <p className="sb-muted">{item.subtitle}</p>
                  <div className="sb-pack-foot">
                    <span className="sb-pack-id">?sandbox=special:{item.id}&audit=1</span>
                    <SfIcon name="chevron-right" size={14} />
                  </div>
                </a>
              ))}
            </div>
          </section>

          <section className="sb-section" aria-label="3D 圣经建筑微包">
            <div className="sb-section-head">
              <SfIcon name="mountain" size={16} />
              <h2 className="sb-section-title">3D 圣经建筑微包（{SANDBOX_STRUCTURE_PACKS.length}）</h2>
            </div>
            <div className="sb-grid">{SANDBOX_STRUCTURE_PACKS.map(renderPackCard)}</div>
          </section>

          <section className="sb-section" aria-label="章节剧本卡带微包">
            <div className="sb-section-head">
              <SfIcon name="book-open" size={16} />
              <h2 className="sb-section-title">章节剧本卡带微包（{SANDBOX_CARTRIDGE_PACKS.length}）</h2>
            </div>
            <div className="sb-grid">{SANDBOX_CARTRIDGE_PACKS.map(renderPackCard)}</div>
          </section>
        </main>
      </div>
    </div>
  );
}
