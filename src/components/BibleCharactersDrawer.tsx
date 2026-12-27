/**
 * 圣经人物馆抽屉（BibleCharactersDrawer）
 *
 * 三大核心视图：
 * 1. 「人物足迹」：选一人走完一生，支持足迹进度条（上一站 / 下一站 / 站点直达）、所写诗篇书信与 4K 地球飞行联动；
 * 2. 「同代图谱」：按圣经时代分组展现同代人物关联网络，点击同代人物即时跳转对照；
 * 3. 「救赎家谱」：串联亚当至主耶稣的弥赛亚应许血脉主线。
 */

import '../styles/characters.css';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { SceneId } from '../cartridges/types';
import {
  loadBibleCharacters,
  REDEMPTION_LINEAGE_IDS,
  type BibleCharacterSpec,
} from '../data/bibleCharacters';
import {
  loadAskBibleFigures,
  type AskBibleFigureEntry,
} from '../data/askbibleFigures';
import { BIBLE_BOOKS_66, BIBLE_BOOK_BY_ID } from '../data/bibleBooks66';
import { BIBLE_ERAS } from '../data/bibleWorldTypes';
import { getPersonVariants, loadBookChapterCast } from '../data/personAssets';
import type { BookChapterCastMap } from '../data/personRegistryTypes';
import { IosGroup, IosRow, IosSegmented, IosSheet } from './IosSheet';
import { SfIcon } from './SfIcons';

type CharacterTabMode = 'footprints' | 'contemporaries' | 'lineage' | 'askbible' | 'chapters';
type CharacterTestamentFilter = 'all' | 'ot' | 'nt';

export interface BibleCharactersDrawerProps {
  open: boolean;
  isDarkTheme: boolean;
  selectedCharacterId: string | null;
  activeStopIndex: number;
  onSelectCharacter: (char: BibleCharacterSpec | null) => void;
  onSelectStop: (char: BibleCharacterSpec, stopIndex: number) => void;
  onSelectAskBibleFigure?: (figure: AskBibleFigureEntry) => void;
  onEnter3dScene: (sceneId: SceneId) => void;
  onClose: () => void;
}
import { ERA_LABEL_BY_ID } from './bibleCharacters/characterLabels';
import { CharacterFootprintsView } from './bibleCharacters/CharacterFootprintsView';

export function BibleCharactersDrawer({
  open,
  isDarkTheme,
  selectedCharacterId,
  activeStopIndex,
  onSelectCharacter,
  onSelectStop,
  onSelectAskBibleFigure,
  onEnter3dScene,
  onClose,
}: BibleCharactersDrawerProps) {
  const [tab, setTab] = useState<CharacterTabMode>('footprints');
  const [testamentFilter, setTestamentFilter] = useState<CharacterTestamentFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedBookId, setSelectedBookId] = useState<string>('gen');
  const [selectedChapterNum, setSelectedChapterNum] = useState<number>(33);
  const [chapterCastMap, setChapterCastMap] = useState<BookChapterCastMap | null>(null);
  const [chapterCastLoading, setChapterCastLoading] = useState(false);
  const [expandedTipnrId, setExpandedTipnrId] = useState<string | null>(null);
  const [characters, setCharacters] = useState<BibleCharacterSpec[]>([]);
  const [askBibleFigures, setAskBibleFigures] = useState<AskBibleFigureEntry[]>([]);
  const [packLoading, setPackLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    if (characters.length === 0 || askBibleFigures.length === 0) {
      setPackLoading(true);
    }
    Promise.all([loadBibleCharacters(), loadAskBibleFigures()])
      .then(([chars, figs]) => {
        if (cancelled) return;
        setCharacters(chars);
        setAskBibleFigures(figs);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setPackLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const characterById = useMemo(
    () =>
      Object.fromEntries(characters.map((c) => [c.id, c])) as Record<
        string,
        BibleCharacterSpec
      >,
    [characters],
  );

  const filteredBooks = useMemo(
    () =>
      BIBLE_BOOKS_66.filter(
        (b) => testamentFilter === 'all' || b.testament === testamentFilter,
      ),
    [testamentFilter],
  );

  useEffect(() => {
    if (filteredBooks.length > 0 && !filteredBooks.some((b) => b.id === selectedBookId)) {
      setSelectedBookId(filteredBooks[0].id);
      setSelectedChapterNum(1);
    }
  }, [filteredBooks, selectedBookId]);

  useEffect(() => {
    if (!open || tab !== 'chapters') return;
    let cancelled = false;
    setChapterCastLoading(true);
    setExpandedTipnrId(null);
    loadBookChapterCast(selectedBookId)
      .then((map) => {
        if (!cancelled) setChapterCastMap(map);
      })
      .catch(() => {
        if (!cancelled) setChapterCastMap({});
      })
      .finally(() => {
        if (!cancelled) setChapterCastLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, tab, selectedBookId]);

  const activeBook = BIBLE_BOOK_BY_ID.get(selectedBookId) ?? filteredBooks[0] ?? BIBLE_BOOKS_66[0];
  const chapterCastList = useMemo(() => {
    if (!chapterCastMap) return [];
    const list = chapterCastMap[String(selectedChapterNum)] ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (item) =>
        item.zhName.toLowerCase().includes(q) ||
        item.enName.toLowerCase().includes(q) ||
        item.refsInChapter.some((r) => r.toLowerCase().includes(q)),
    );
  }, [chapterCastMap, selectedChapterNum, query]);

  const selectedChar = selectedCharacterId ? characterById[selectedCharacterId] ?? null : null;
  const [activeVariantIdx, setActiveVariantIdx] = useState(0);
  const selectedVariants = useMemo(
    () => (selectedChar ? getPersonVariants(selectedChar.id) : []),
    [selectedChar],
  );
  useEffect(() => {
    setActiveVariantIdx(0);
  }, [selectedCharacterId]);
  const activeVariant =
    selectedVariants[activeVariantIdx] ?? selectedVariants[0] ?? null;

  const filteredCharacters = useMemo(() => {
    const q = query.trim().toLowerCase();
    return characters.filter((char) => {
      if (testamentFilter !== 'all' && char.testament !== testamentFilter) return false;
      if (!q) return true;
      return (
        char.name.toLowerCase().includes(q) ||
        char.title.toLowerCase().includes(q) ||
        char.summary.toLowerCase().includes(q) ||
        char.writtenBooks.some((b) => b.toLowerCase().includes(q)) ||
        char.stops.some((s) => s.placeName.toLowerCase().includes(q))
      );
    });
  }, [characters, testamentFilter, query]);

  const eraGroups = useMemo(() => {
    return BIBLE_ERAS.map((era) => ({
      era,
      chars: filteredCharacters.filter((c) => c.eraId === era.id),
    })).filter((g) => g.chars.length > 0);
  }, [filteredCharacters]);

  const lineageNodes = useMemo(() => {
    return REDEMPTION_LINEAGE_IDS.map((id) => characterById[id]).filter(
      (c): c is BibleCharacterSpec => Boolean(c),
    );
  }, [characterById]);

  const filteredAskBible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return askBibleFigures.filter((fig) => {
      const book = BIBLE_BOOK_BY_ID.get(fig.primaryBookId);
      if (testamentFilter !== 'all' && book && book.testament !== testamentFilter) return false;
      if (!q) return true;
      return (
        fig.name.toLowerCase().includes(q) ||
        fig.englishName.toLowerCase().includes(q) ||
        fig.period.toLowerCase().includes(q) ||
        fig.summary.toLowerCase().includes(q) ||
        (book?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [askBibleFigures, testamentFilter, query]);

  if (!open) return null;

  const handlePickCharacter = (char: BibleCharacterSpec, jumpToFootprints = false) => {
    onSelectCharacter(char);
    onSelectStop(char, 0);
    if (jumpToFootprints) {
      setTab('footprints');
    }
  };

  const safeStopIndex = selectedChar
    ? Math.max(0, Math.min(activeStopIndex, selectedChar.stops.length - 1))
    : 0;
  const activeStop = selectedChar ? selectedChar.stops[safeStopIndex] : null;

  const isDetail = tab === 'footprints' && Boolean(selectedChar && activeStop);

  return (
    <IosSheet
      title={isDetail ? selectedChar!.name : '圣经人物馆'}
      subtitle={
        isDetail
          ? selectedChar!.title
          : `收录 ${characters.length || 30} 位核心人物 · 选一人走完一生`
      }
      ariaLabel="圣经人物馆：人物足迹、同代图谱与救赎家谱"
      darkSurface={isDarkTheme}
      dockSide="right"
      onClose={onClose}
      leadingAction={
        isDetail ? (
          <button
            type="button"
            className="ios-navbar-back"
            onClick={() => onSelectCharacter(null)}
          >
            <SfIcon name="chevron-left" size={16} />
            <span>列表</span>
          </button>
        ) : undefined
      }
      headerExtra={
        !isDetail ? (
          <>
            <IosSegmented<CharacterTabMode>
              label="人物馆视图"
              value={tab}
              options={[
                { value: 'footprints', label: '足迹' },
                { value: 'contemporaries', label: '同代' },
                { value: 'lineage', label: '家谱' },
                { value: 'askbible', label: '全表' },
                { value: 'chapters', label: '按章' },
              ]}
              onChange={setTab}
            />
            {tab !== 'lineage' && (
              <>
                <div className="ios-search-field">
                  <SfIcon name="search" size={15} />
                  <input
                    type="search"
                    className="ios-search-input"
                    placeholder="搜人物、地名、经卷或事件..."
                    value={query}
                    onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
                    aria-label="搜索圣经人物"
                  />
                  {query && (
                    <button
                      type="button"
                      className="ios-search-clear"
                      aria-label="清空搜索"
                      onClick={() => setQuery('')}
                    >
                      <SfIcon name="xmark" size={11} />
                    </button>
                  )}
                </div>
                <IosSegmented<CharacterTestamentFilter>
                  label="约别筛选"
                  value={testamentFilter}
                  options={[
                    { value: 'all', label: `全部 (${characters.length})` },
                    {
                      value: 'ot',
                      label: `旧约 (${characters.filter((c) => c.testament === 'ot').length})`,
                    },
                    {
                      value: 'nt',
                      label: `新约 (${characters.filter((c) => c.testament === 'nt').length})`,
                    },
                  ]}
                  onChange={setTestamentFilter}
                />
              </>
            )}
          </>
        ) : undefined
      }
    >
      {/* 视图 1：人物足迹 */}
      {tab === 'footprints' && (
        <CharacterFootprintsView
          selectedChar={selectedChar}
          selectedCharacterId={selectedCharacterId}
          activeStop={activeStop}
          safeStopIndex={safeStopIndex}
          selectedVariants={selectedVariants}
          activeVariant={activeVariant}
          activeVariantIdx={activeVariantIdx}
          setActiveVariantIdx={setActiveVariantIdx}
          characterById={characterById}
          filteredCharacters={filteredCharacters}
          characters={characters}
          packLoading={packLoading}
          handlePickCharacter={handlePickCharacter}
          onSelectCharacter={onSelectCharacter}
          onSelectStop={onSelectStop}
          onEnter3dScene={onEnter3dScene}
        />
      )}

      {/* 视图 2：同代人物图谱 */}
      {tab === 'contemporaries' && (
        <>
          {packLoading && characters.length === 0 ? (
            <IosGroup>
              <IosRow title="正在加载圣经人物档案…" />
            </IosGroup>
          ) : eraGroups.length === 0 ? (
            <IosGroup>
              <IosRow title="当前筛选条件下暂无同代人物" />
            </IosGroup>
          ) : (
            eraGroups.map(({ era, chars }) => (
              <IosGroup
                key={era.id}
                header={
                  <>
                    <span>{era.label}</span>
                    <span>{era.yearSpan}</span>
                  </>
                }
                footer={`同期世界：${era.worldAnchor}`}
              >
                {chars.map((char) => (
                  <div key={char.id} className="char-network-group-item">
                    <IosRow
                      selected={selectedCharacterId === char.id}
                      title={char.name}
                      value={char.yearSpan}
                      sub={char.title}
                      onClick={() => handlePickCharacter(char, true)}
                    />
                    {char.contemporaryIds.length > 0 && (
                      <div className="char-network-links">
                        <span className="char-network-link-label">同代交集：</span>
                        {char.contemporaryIds.map((cid) => {
                          const peer = characterById[cid];
                          if (!peer) return null;
                          return (
                            <button
                              key={`${char.id}-${cid}`}
                              type="button"
                              className="char-network-peer-pill"
                              onClick={() => handlePickCharacter(peer, true)}
                            >
                              {peer.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </IosGroup>
            ))
          )}
        </>
      )}

      {/* 视图 3：救赎家谱 */}
      {tab === 'lineage' && (
        <>
          {packLoading && characters.length === 0 ? (
            <IosGroup>
              <IosRow title="正在加载救赎家谱…" />
            </IosGroup>
          ) : (
            <IosGroup
              header={<span>亚当至主耶稣 · 救赎血脉</span>}
              footer="从创世记「女人的后裔」到道成肉身的主耶稣基督——点击任意代际节点可立即飞抵其核心圣地。"
            >
              {lineageNodes.map((node, idx) => {
                const isSelected = selectedCharacterId === node.id;
                const spouseOrBranch = node.id === 'boaz' ? characterById['ruth'] : null;
                return (
                  <div key={node.id} className="char-lineage-group-item">
                    <IosRow
                      selected={isSelected}
                      leading={<span className="ios-order-badge">{idx + 1}</span>}
                      title={node.name}
                      titleExtra={
                        <span className="ios-inline-pill">{ERA_LABEL_BY_ID[node.eraId]}</span>
                      }
                      sub={`${node.title} · ${node.stops[0]?.bookRef ?? ''} · ${node.stops[0]?.placeName ?? ''}`}
                      onClick={() => handlePickCharacter(node, true)}
                    />
                    {spouseOrBranch && (
                      <IosRow
                        icon="sparkles"
                        title={`并入救赎血脉：摩押女子 ${spouseOrBranch.name}`}
                        sub={spouseOrBranch.title}
                        onClick={() => handlePickCharacter(spouseOrBranch, true)}
                      />
                    )}
                  </div>
                );
              })}
            </IosGroup>
          )}
        </>
      )}

      {/* 视图 4：01AskBible 全量 104 位圣经人物总表 */}
      {tab === 'askbible' && (
        <>
          {packLoading && askBibleFigures.length === 0 ? (
            <IosGroup>
              <IosRow title="正在加载人物图鉴总表…" />
            </IosGroup>
          ) : filteredAskBible.length === 0 ? (
            <IosGroup>
              <IosRow title="暂无匹配人物" />
            </IosGroup>
          ) : (
            <IosGroup header={<span>人物图鉴总表（{filteredAskBible.length} 位）</span>}>
              {filteredAskBible.map((fig) => {
                const deepMatch =
                  characterById[fig.id] ??
                  characters.find((c) => c.name === fig.name || c.name.endsWith(fig.name));
                const book = BIBLE_BOOK_BY_ID.get(fig.primaryBookId);
                return (
                  <IosRow
                    key={fig.id}
                    title={fig.englishName ? `${fig.name} · ${fig.englishName}` : fig.name}
                    titleExtra={deepMatch ? <span className="ios-inline-pill">多站足迹</span> : undefined}
                    sub={`${book ? `${book.name} · ${book.placeName.split(' · ')[0]}` : fig.role} — ${fig.summary}`}
                    value={fig.period || book?.name || undefined}
                    onClick={() => {
                      if (deepMatch) {
                        handlePickCharacter(deepMatch, true);
                      } else {
                        onSelectAskBibleFigure?.(fig);
                      }
                    }}
                  />
                );
              })}
            </IosGroup>
          )}
        </>
      )}

      {/* 视图 5：全本 66 卷按章出场人物名录 */}
      {tab === 'chapters' && (
        <>
          <IosGroup header={<span>按书卷与章节筛选</span>}>
            <div className="chars-chapter-picker-ios">
              <select
                className="chars-chapter-select"
                aria-label="选择圣经书卷"
                value={selectedBookId}
                onChange={(e) => {
                  setSelectedBookId((e.target as HTMLSelectElement).value);
                  setSelectedChapterNum(1);
                }}
              >
                {filteredBooks.map((book) => (
                  <option key={book.id} value={book.id}>
                    {book.canonOrder}. {book.name}（{book.chapters}章）
                  </option>
                ))}
              </select>

              <select
                className="chars-chapter-select"
                aria-label="选择章节"
                value={selectedChapterNum}
                onChange={(e) =>
                  setSelectedChapterNum(Number((e.target as HTMLSelectElement).value))
                }
              >
                {Array.from({ length: activeBook?.chapters || 1 }, (_, i) => i + 1).map((ch) => (
                  <option key={ch} value={ch}>
                    第 {ch} 章
                  </option>
                ))}
              </select>
            </div>
          </IosGroup>

          {chapterCastLoading ? (
            <IosGroup>
              <IosRow title={`正在加载 ${activeBook?.name} 人物名录…`} />
            </IosGroup>
          ) : chapterCastList.length === 0 ? (
            <IosGroup>
              <IosRow title={`${activeBook?.name} 第 ${selectedChapterNum} 章暂无个体出场记录`} />
            </IosGroup>
          ) : (
            <IosGroup
              header={
                <>
                  <span>
                    {activeBook?.name} 第 {selectedChapterNum} 章
                  </span>
                  <span>{chapterCastList.length} 位</span>
                </>
              }
            >
              {chapterCastList.map((member) => {
                const deepMatch = characterById[member.personId];
                const askMatch = askBibleFigures.find(
                  (f) => f.id === member.personId || f.name === member.zhName,
                );
                const isExpanded = expandedTipnrId === member.tipnrId;
                const refsPreview =
                  member.refsInChapter.slice(0, 5).join(', ') +
                  (member.refsInChapter.length > 5
                    ? ` 等 ${member.refsInChapter.length} 处`
                    : '');
                return (
                  <div key={member.tipnrId} className="char-cast-group-item">
                    <IosRow
                      selected={isExpanded}
                      title={
                        member.enName && member.enName !== member.zhName
                          ? `${member.zhName} · ${member.enName}`
                          : member.zhName
                      }
                      titleExtra={<span className="ios-inline-pill">{member.tier}</span>}
                      sub={`出处：${refsPreview}`}
                      value={
                        deepMatch ? '多站足迹' : askMatch ? '图鉴直飞' : isExpanded ? '收起' : '档案'
                      }
                      onClick={() => {
                        if (deepMatch) {
                          handlePickCharacter(deepMatch, true);
                        } else if (askMatch) {
                          onSelectAskBibleFigure?.(askMatch);
                        } else {
                          setExpandedTipnrId(isExpanded ? null : member.tipnrId);
                        }
                      }}
                    />
                    {isExpanded && (
                      <div className="chars-cast-inline-detail">
                        <div>
                          身份：{member.isNamed ? '具名个体' : '无名剧情人物'} · 原型：{member.archetypeRole} · 时代：{member.eraStage}
                        </div>
                        <div>全部出现经节：{member.refsInChapter.join('、')}</div>
                      </div>
                    )}
                  </div>
                );
              })}
            </IosGroup>
          )}
        </>
      )}
    </IosSheet>
  );
}
