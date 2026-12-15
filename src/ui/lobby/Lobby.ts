/**
 * PR-D: V2 shared chrome/camp, menu, and view-only new-game speed. Subpanels remain G-3.
 * 로비 (G-3, docs/UI.md 12장): 부팅 뒤 첫 화면 — 예전 타이틀 자리 (타이틀 그림은 Phaser Boot 장면이 뒤에 그대로 깐다).
 *
 * 구성
 *  - 위 띠: 계정 문장 + Lv + 경험치 바, 💰 골드, 💎 보석(게임 안에서만 얻음), 🔥 불꽃(V2.0 PR-A, 영웅 레벨업에만). ⚙ 설정은 위 띠가 아니라 전투 탭 오른쪽 줄
 *  - 가운데: 탭 화면 (아래 메뉴로 바꿈)
 *    · [전투] (기본): 로고, 왼쪽 [퀘스트]·[영웅 모집], 오른쪽 [📜 기록]·[⚙], 세로 '웨이브 길'(최고 웨이브 + 10웨이브마다 보상),
 *      큰 [빠른 시작](무한 모드) — 이어 할 판이 있으면 [이어 하기 · n단계] + [새 게임](확인 창)
 *    · [영웅]: 영웅 카드 격자 (탭 [영웅]/[리미티드], [⬆ 모두 레벨업 N], 정렬 [등급 순]/[레벨 순]/[레벨업 가능]), 누르면 상세 창(능력치·특색·레벨업)
 *    · [상점]: 게임 안 화폐로 카드 묶음·상자·조각·골드 (실제 돈 상품 없음)
 *    · [도감]: 리미티드(히든) 영웅 조각 모으기 + 해방, 조합 재료
 *    · [캠페인]: 계정 레벨로 열리는 모드 자리 (열리면 테마 1)
 *  - 아래 메뉴 5칸: 상점 · 영웅 · 전투 · 도감 · 캠페인 (320px에서도 한 줄)
 *
 * ART-2: 재화·아래 메뉴·옆 버튼·상점 상품·받은 보상 칩의 아이콘은 V2 힉스필드 그림(src/ui/uiIcons.ts). 글자 라벨·aria-label은 그대로.
 * 창은 모두 <dialog> → 안드로이드 뒤로 가기는 nativeBack이 맨 위 창부터 닫고, 그다음 `back()`이 [전투] 탭으로, 그다음 앱 종료.
 * 예전 타이틀 선택자(`data-screen="title"`, `data-action="start"`·`resume-match`·`new-game`·`campaign`·`records`)는 그대로 둔다
 * — E2E 도우미(e2e/title.ts clickStart)·기존 스펙이 같은 버튼을 누른다.
 * 화면은 저장소(ProgressStore)의 동작을 부르고, 바뀌면 구독으로 다시 그린다. sim은 건드리지 않는다.
 */
import { h } from '../dom';
import { GRADE_NAMES } from '../../data/grades';
import { assetUrl } from '../../assets';
import '../design-system/popupV2.css';
import { createButton, createNotificationDot, createGradeCard, createNumberBadge, createPopup, createUpgradeArrow, createCurrencyBar, createIcon, createProgress, formatCompactNumber, loadDesignFont, type DesignIcon } from '../design-system';
import { availableSpeeds, nextSpeed } from '../hud/speed';
import './lobbyV2.css';
import './heroesV2.css';
import './detailsV2.css';
import './v3.css';
import { newMilestones } from '../../meta/v3/milestones';
import { mountRelicDialog } from './RelicDialog';
import { mountExploreDialog } from './ExploreDialog';
import { exploreReady } from '../../meta/v3/progression';
import { KEY_ART, relicBadge, RELIC_ART } from './relicModel';
import { heroCollectionSummary } from './heroCollectionModel';
import { SHOP_ICONS, uiIcon, type UiIconId } from '../uiIcons';
import type { UiView } from '../root';
import type { GameData } from '../../data/load';
import type { ProgressStore } from '../../meta/progressStore';
import { achievementQuests, claimableQuests, dailyBonusReady, dailyQuests, modeUnlocked, type Grant, type QuestView } from '../../meta/progress';
import { createRecordsDialog, type BattleRecordsView } from '../screens/BattleRecordsDialog';
import { feedbackButton, type FeedbackDialogView } from '../screens/FeedbackDialog';
import { EFFECTS_LABEL, effectsOffFromSwitch, fancyEffectsOn, matchResetLabel } from '../screens/PauseMenu';
import { MATCH_SETTING_GROUPS, type MatchSettingGroupId } from '../../meta/settings';
import {
  fragmentRows,
  grantLine,
  grantView,
  heroDetail,
  heroGrid,
  heroesReady,
  codexReady,
  recruitDialogModel,
  recruitReady,
  recruitResultText,
  rewardText,
  topBar,
  waveRoad,
  type GrantView,
  type HeroCardModel,
  type HeroSort,
  type HeroTab,
} from './lobbyModel';

export type LobbyTab = 'shop' | 'heroes' | 'battle' | 'codex' | 'locked';
export const LOBBY_TABS: readonly LobbyTab[] = ['shop', 'heroes', 'battle', 'codex', 'locked'];

export interface LobbySavedMatch {
  stage: string;
  dev: boolean;
  onResume: () => void;
}

export interface LobbySettings {
  effectVolume: number;
  onEffectVolume: (v: number) => void;
  onPreviewAudio?: () => void;
  screenShake: boolean;
  onScreenShake: (on: boolean) => void;
  tapMerge: boolean;
  onTapMerge: (on: boolean) => void;
  /** 피드백 #75 저장값 effectsOff (일시정지 메뉴와 같은 계정 설정). 화면 스위치 '✨ 화려한 효과'는 반대로 보인다 (결정 M). 없으면 줄도 없다 */
  effectsOff?: boolean;
  onEffectsOff?: (off: boolean) => void;
  /** 💬 피드백 보내기 창 (FB-1) — 설정 창에 [💬 피드백 보내기] 버튼, 창은 로비 끝에 붙인다 */
  feedback?: FeedbackDialogView;
  /** 사용자 결정 R: '새 판을 시작하면 기본값으로' 묶음별 체크 (true = 새 판마다 기본값). 없으면 칸도 없다 */
  matchReset?: Readonly<Record<MatchSettingGroupId, boolean>>;
  onMatchReset?: (id: MatchSettingGroupId, on: boolean) => void;
}

/** 앱 안 업데이트(U-1)의 '새 버전' 표시 — [나중에]로 닫은 새 버전이 있으면 메뉴 단추에 빨간 점 + 메뉴 맨 위 항목 (V2 마무리) */
export interface LobbyUpdateNotice {
  /** 닫았던 새 버전 ('0.1.24') · 없으면 null */
  pending(): string | null;
  /** 업데이트 상태가 바뀌면 부른다 → 표시를 다시 그림. 돌려준 함수로 그만 듣는다 */
  subscribe(fn: () => void): () => void;
  /** 업데이트 창을 다시 연다 */
  open(): void;
}

export interface LobbyOptions {
  version: string;
  /** 안드로이드 앱(자바 다리가 있을 때)만 — 브라우저는 없음 */
  update?: LobbyUpdateNotice;
  data: GameData;
  progress: ProgressStore;
  keyArt?: boolean;
  /** [빠른 시작] → 무한 모드 */
  onStart: (speed?: number) => void;
  /** 캠페인 테마 1 (캠페인 탭이 열렸을 때 · 개발자 [캠페인 1]) */
  onCampaign: () => void;
  /** 개발자 모드: [캠페인 1 (디버그)]·[🛠 +재화] */
  debug?: boolean;
  saved?: LobbySavedMatch;
  records?: BattleRecordsView;
  settings?: LobbySettings;
  /** 영웅 초상 그림 주소 (없으면 null → 이름 글자 머리) */
  portraitOf: (towerId: string) => string | null;
  toast: (text: string, ms?: number) => void;
  /** 처음 열 탭 (기본 전투) */
  tab?: LobbyTab;
}

export interface LobbyView extends UiView {
  tab(): LobbyTab;
  select(tab: LobbyTab): void;
  /** 안드로이드 뒤로 가기 (열린 창은 nativeBack이 먼저 닫는다): 전투 탭이 아니면 전투로 → true, 전투 탭이면 false(앱 종료) */
  back(): boolean;
}

const NAV: Record<LobbyTab, { icon: DesignIcon; art: UiIconId; glyph: string; label: string }> = {
  shop: { icon: 'shop', art: 'nav-shop', glyph: '🛒', label: '상점' },
  heroes: { icon: 'heroes', art: 'nav-heroes', glyph: '🦸', label: '영웅' },
  battle: { icon: 'battle', art: 'nav-battle', glyph: '⚔️', label: '전투' },
  codex: { icon: 'codex', art: 'nav-codex', glyph: '📖', label: '도감' },
  locked: { icon: 'campaign', art: 'nav-campaign', glyph: '🔒', label: '캠페인' },
};

const fmt = (n: number): string => n.toLocaleString('ko-KR');

function dialogShell(id: string, title: string, testid: string, ...body: (Node | null)[]): { dialog: HTMLDialogElement; body: HTMLElement; title: HTMLElement } {
  const close = createButton({ label: '닫기', variant: 'close', icon: 'close' });
  close.classList.add('lobby-close');
  close.dataset.testid = `${testid}-close`;
  const titleEl = h('h2', { attrs: { id }, text: title });
  const content = h('div', { class: 'lobby-dialog-body' }, ...body);
  const dialog = h('dialog', { class: 'rtd-v2 title-dialog lobby-dialog lobby-popup-v2', attrs: { 'aria-labelledby': id, 'data-testid': testid } }, h('header', { class: 'lobby-dialog-head' }, titleEl, close), content);
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (ev) => {
    if (ev.target === dialog) dialog.close();
  });
  return { dialog, body: content, title: titleEl };
}

/** 사용자 결정 R 체크 박스 testid */
const MATCH_RESET_TESTID: Readonly<Record<MatchSettingGroupId, string>> = { ult: 'lobby-reset-ult', autoSell: 'lobby-reset-autosell', autoMerge: 'lobby-reset-automerge' };

/**
 * 사용자 결정 R: '새 판을 시작하면 기본값으로' — 판 안 스위치 묶음(필살기 자동 · 자동 판매 · 자동 승급)마다 진짜 체크 박스.
 * 체크 = 새 판마다 기본값(피드백 #62 동작), 해제 = 지난 판에서 고른 값이 다음 새 판에도 남는다. 줄 전체가 눌리는 곳(44px 이상).
 */
function matchResetBox(initial: Readonly<Record<MatchSettingGroupId, boolean>>, onChange: (id: MatchSettingGroupId, on: boolean) => void): HTMLElement {
  return h(
    'fieldset',
    { class: 'lobby-reset', attrs: { 'data-testid': 'lobby-match-reset' } },
    h('legend', { class: 'lobby-reset-title', text: '새 판을 시작하면 기본값으로' }),
    ...MATCH_SETTING_GROUPS.map((g) => {
      const box = h('input', { attrs: { type: 'checkbox', 'data-testid': MATCH_RESET_TESTID[g.id] } });
      box.checked = initial[g.id];
      box.addEventListener('change', () => onChange(g.id, box.checked));
      return h('label', { class: 'lobby-reset-row' }, box, h('span', { text: matchResetLabel(g.id) }));
    }),
    h('p', { class: 'lobby-reset-note', text: '끄면 지난 판에서 고른 값이 다음 판에도 남아요' }),
  );
}

function badge(n: number): HTMLElement | null {
  return n > 0 ? h('span', { class: 'lobby-badge', text: n > 9 ? '9+' : String(n), attrs: { 'aria-hidden': 'true' } }) : null;
}

export function createLobbyScreen(opts: LobbyOptions): LobbyView {
  const { data, progress } = opts;
  const pd = progress.pd;
  progress.refresh();
  let tab: LobbyTab = opts.tab ?? 'battle';
  let heroTab: HeroTab = 'heroes';
  let heroSort: HeroSort = 'grade';
  let detailId: string | null = null;
  /** V3 P1: 상세에서 고른 마일스톤 칸 (null = 다음 목표 또는 마지막 달성) · 방금 레벨업으로 새로 달성한 마일스톤 글 */
  let detailMs: number | null = null;
  let detailMsNews: string[] = [];
  let questTab: 'daily' | 'achievements' = 'daily';
  let selectedSpeed = 1;
  const speeds = availableSpeeds(data.game.speeds, progress.state.level, opts.debug, data.game.devSpeeds);
  void loadDesignFont().catch(() => { /* System font remains usable offline if the bundled font fails. */ });
  const startButtons: HTMLButtonElement[] = [];
  const lockAll = (): void => {
    for (const b of startButtons) b.disabled = true;
  };

  // ---------- 창들 ----------
  const growthCopy = h('div', { class: 'hero-growth-copy' });
  const growthHelp = createPopup({ title: '영웅 성장 안내', variant: 'pinned', content: growthCopy, primaryLabel: '확인', onPrimary: () => growthHelp.close() });
  growthHelp.el.dataset.testid = 'hero-growth-info';
  growthHelp.el.classList.add('hero-growth-dialog');

  const grantDlg = dialogShell('lobby-grant-title', '받았어요', 'grant-dialog');
  const detailDlg = dialogShell('hero-detail-title', '영웅', 'hero-detail');
  detailDlg.dialog.classList.add('hero-detail-dialog');
  detailDlg.dialog.addEventListener('close', () => {
    detailId = null;
  });
  const questDlg = dialogShell('quest-title', '퀘스트', 'quest-dialog');
  const recruitDlg = dialogShell('recruit-title', '영웅 모집', 'recruit-dialog');
  // V3 P2 유물 진열장
  const relicDlg = dialogShell('relic-title', '유물 진열장', 'relic-dialog');
  const relicUi = mountRelicDialog(relicDlg, { progress, data, toast: (t, ms) => opts.toast(t, ms ?? 1800) });
  // V3 P3 탐험 (보급 상자·성장 선택·도장·패스·꾸러미·비밀 코드)
  const exploreDlg = dialogShell('explore-title', '탐험', 'explore-dialog');
  const exploreUi = mountExploreDialog(exploreDlg, { progress, data, toast: (t, ms) => opts.toast(t, ms ?? 1800) });
  const settingsDlg = opts.settings ? dialogShell('lobby-settings-title', '설정', 'settings-dialog') : null;
  const recordsDialog = opts.records ? createRecordsDialog(opts.records) : null;

  function portrait(id: string, name: string, cls = 'hero-portrait'): HTMLElement {
    const url = opts.portraitOf(id);
    if (url) return h('img', { class: cls, attrs: { src: url, alt: '', loading: 'lazy', draggable: 'false' } });
    return h('span', { class: `${cls} is-text`, text: name.slice(0, 1), attrs: { 'aria-hidden': 'true' } });
  }

  function showGrant(title: string, g: Grant | null): void {
    if (!g) return;
    const v = grantView(g, data);
    grantDlg.title.textContent = title;
    grantDlg.body.replaceChildren(grantBody(v));
    if (!grantDlg.dialog.open) grantDlg.dialog.showModal();
    // 화면 읽기 프로그램용 한 줄 (창이 알림 층을 덮으므로 보이는 알림은 띄우지 않는다)
    grantDlg.dialog.setAttribute('aria-description', grantLine(v));
  }

  function grantBody(v: GrantView, testid = 'grant-body'): HTMLElement {
    const chips: HTMLElement[] = [];
    const coin = (icon: UiIconId, n: number, testid: string): HTMLElement =>
      h('span', { class: 'go-chip', attrs: { 'data-testid': testid } }, uiIcon(icon, { className: 'go-chip-icon' }), `+${fmt(n)}`);
    if (v.gold) chips.push(coin('cur-gold', v.gold, 'grant-gold'));
    if (v.gems) chips.push(coin('cur-gems', v.gems, 'grant-gems'));
    if (v.flame) chips.push(coin('cur-flame', v.flame, 'grant-flame'));
    if (v.xp) chips.push(h('span', { class: 'go-chip', text: `⭐ +${fmt(v.xp)}` }));
    if (v.levelUps.length) chips.push(h('span', { class: 'go-chip', text: `계정 Lv ${v.levelUps[v.levelUps.length - 1]}` }));
    return h(
      'div',
      { class: 'grant-body', attrs: { 'data-testid': testid } },
      chips.length ? h('div', { class: 'go-chips' }, ...chips) : null,
      v.cards.length
        ? h(
            'div',
            { class: 'grant-cards' },
            ...v.cards.map((c) =>
              h(
                'div',
                { class: 'grant-card', attrs: { style: `--grade-color:${c.color}`, 'data-hero': c.id } },
                portrait(c.id, c.name, 'grant-portrait'),
                h('span', { class: 'grant-name', text: c.name }),
                h('span', { class: 'grant-n', text: `×${c.n}` }),
                c.isNew ? h('span', { class: 'go-card-new', text: 'NEW' }) : null,
              ),
            ),
          )
        : null,
      v.fragments.length ? h('p', { class: 'grant-frags' }, uiIcon('shop-fragments'), v.fragments.map((f) => `${f.name} +${f.n}`).join(' · ')) : null,
    );
  }

  // ---------- 위 띠 ----------
  const top = h('header', { class: 'lobby-top', attrs: { 'data-testid': 'lobby-top' } });
  function wallet(kind: 'gold' | 'diamond', label: string, value: number, testid: string): HTMLElement {
    const bar = createCurrencyBar({ kind, label, value });
    bar.dataset.testid = testid;
    bar.setAttribute('role', 'group');
    bar.querySelector('.rtd-currency-value')?.setAttribute('aria-hidden', 'true');
    bar.setAttribute('aria-label', `${label} ${value.toLocaleString('ko-KR')}`);
    return bar;
  }
  function renderTop(): void {
    const t = topBar(progress.state, pd);
    top.replaceChildren(
      h(
        'div',
        { class: 'lobby-profile', attrs: { 'data-testid': 'lobby-profile', role: 'group', 'aria-label': `계정 레벨 ${t.level}, 경험치 ${t.xp}/${t.xpNeed}` } },
        h('span', { class: 'lobby-avatar', attrs: { 'aria-hidden': 'true' } }, portrait('miner', '광부', 'lobby-avatar-art'), h('span', { class: 'lobby-avatar-lv', text: String(t.level) })),
        h(
          'span',
          { class: 'lobby-xp' },
          h('span', { class: 'lobby-profile-name', text: '원정대' }),
          h('span', { class: 'lobby-xp-text', text: `Lv ${t.level}`, attrs: { 'data-testid': 'lobby-level' } }),
          createProgress(t.xpRatio * 100, `계정 경험치 ${t.xp}/${t.xpNeed}`, 'experience'),
          h('span', { class: 'lobby-xp-num', text: `${fmt(t.xp)}/${fmt(t.xpNeed)}` }),
        ),
      ),
      h(
        'div',
        { class: 'lobby-wallet' },
        wallet('gold', '골드', t.gold, 'lobby-gold'),
        wallet('diamond', '보석', t.gems, 'lobby-gems'),
        // PR-A 🔥 불꽃 (영웅 레벨업에만 씀): PR-B 재화 바 API는 없으니 같은 자리 모양 + ART-2 힉스필드 그림(못 읽으면 🔥)
        h('span', { class: 'lobby-coin is-flame', attrs: { 'data-testid': 'lobby-flame', role: 'group', 'aria-label': `불꽃 ${t.flame}` } }, uiIcon('cur-flame', { className: 'lobby-coin-icon', fallback: '🔥' }), h('span', { class: 'lobby-flame-value', text: formatCompactNumber(t.flame), attrs: { 'aria-hidden': 'true' } })),
      ),
    );
  }

  // ---------- 전투 탭 ----------
  let confirmNew: HTMLDialogElement | null = null;
  const saved = opts.saved;
  if (saved) {
    const cancel = h('button', { class: 'btn', text: '취소', attrs: { type: 'button', 'data-testid': 'new-game-cancel' } });
    const ok = h('button', { class: 'btn btn-primary', text: '새 게임 시작', attrs: { type: 'button', 'data-testid': 'new-game-ok' } });
    confirmNew = h(
      'dialog',
      { class: 'rtd-v2 rtd-popup-v2 title-dialog title-confirm', attrs: { 'aria-labelledby': 'new-game-title', 'data-testid': 'new-game-dialog' } },
      h('header', { class: 'rtd-popup-head' }, h('h2', { attrs: { id: 'new-game-title' }, text: '새 게임을 시작할까요?' })),
      h(
        'div',
        { class: 'title-dialog-body rtd-popup-body' },
        h('p', { text: `이어 하던 판(${saved.stage})은 지워져요.` }),
        h('div', { class: 'title-confirm-actions' }, cancel, ok),
      ),
    );
    const dialog = confirmNew;
    cancel.addEventListener('click', () => dialog.close());
    ok.addEventListener('click', () => {
      if (ok.disabled) return;
      ok.disabled = true;
      lockAll();
      dialog.close();
      opts.onStart(selectedSpeed);
    });
  }

  const start = saved
    ? h(
        'button',
        {
          class: 'btn btn-primary btn-start btn-resume lobby-start',
          attrs: { type: 'button', 'data-action': 'resume-match', 'aria-label': `이어 하기 ${saved.stage}${saved.dev ? ' (개발자 판)' : ''}` },
          on: {
            click: () => {
              lockAll();
              saved.onResume();
            },
          },
        },
        h('span', { class: 'btn-icon', text: '▶', attrs: { 'aria-hidden': 'true' } }),
        h('span', { text: '이어 하기' }),
        h('small', { class: 'title-save-stage', text: saved.stage }),
        saved.dev ? h('small', { class: 'title-save-dev', text: '🛠 개발자 판' }) : null,
      )
    : h(
        'button',
        {
          class: 'btn btn-primary btn-start lobby-start',
          attrs: { type: 'button', 'data-action': 'start', 'aria-label': '빠른 시작' },
          on: {
            click: () => {
              lockAll();
              opts.onStart(selectedSpeed);
            },
          },
        },
        h('span', { class: 'btn-icon', text: '▶', attrs: { 'aria-hidden': 'true' } }),
        h('span', { text: '빠른 시작!' }),
        h('small', { class: 'lobby-start-note', text: '무한 모드' }),
      );
  startButtons.push(start);
  const below: HTMLButtonElement[] = [];
  let debugCampaign: HTMLButtonElement | null = null;
  if (confirmNew) {
    const b = h('button', {
      class: 'btn btn-campaign btn-new-game',
      text: '새 게임',
      attrs: { type: 'button', 'data-action': 'new-game', 'aria-haspopup': 'dialog' },
      on: { click: () => confirmNew?.showModal() },
    });
    below.push(b);
    startButtons.push(b);
  }
  if (opts.debug) {
    const b = h(
      'button',
      {
        class: 'btn btn-campaign',
        attrs: { type: 'button', 'data-action': 'campaign', 'aria-label': '캠페인 1 (디버그)' },
        on: {
          click: () => {
            lockAll();
            opts.onCampaign();
          },
        },
      },
      h('span', { class: 'btn-icon', text: '🏰', attrs: { 'aria-hidden': 'true' } }),
      h('span', { text: '캠페인 1 (디버그)' }),
    );
    debugCampaign = b;
    startButtons.push(b);
  }

  const nextHint = h('p', { class: 'lobby-next', attrs: { 'data-testid': 'wave-next' } });
  const road = h('div', { class: 'wave-road', attrs: { 'data-testid': 'wave-road', role: 'list', 'aria-label': '웨이브 길' } });
  const bestLabel = h('div', { class: 'wave-best', attrs: { 'data-testid': 'wave-best' } });
  const side = h('div', { class: 'lobby-side lobby-side-left' });
  const sideR = h('div', { class: 'lobby-side lobby-side-right' });

  function renderRoad(): void {
    const m = waveRoad(progress.state, pd);
    bestLabel.replaceChildren(h('span', { class: 'wave-best-label', text: '최고 웨이브' }), h('strong', { text: String(m.best) }));
    const nextNode = m.nodes.find((n) => n.wave === m.next);
    nextHint.textContent = m.ready > 0 ? `받을 웨이브 보상 ${m.ready}개!` : nextNode ? `다음 보상 ${nextNode.wave}웨이브 · ${nextNode.reward}` : '웨이브 길 보상을 모두 받았어요';
    const nodes = [...m.nodes].reverse();
    const out: HTMLElement[] = [];
    for (const n of nodes) {
      const passed = m.best >= n.wave;
      let action: HTMLElement;
      if (n.state === 'ready') {
        action = h('button', {
          class: 'btn btn-primary wave-claim',
          text: '받기',
          attrs: { type: 'button', 'data-testid': `wave-claim-${n.wave}`, 'aria-label': m.ready > 1 ? `웨이브 보상 ${m.ready}개 모두 받기` : `${n.wave}웨이브 보상 받기` },
          // 피드백 #57: [받기] 하나로 받을 수 있는 웨이브 보상을 모두 받는다
          on: {
            click: () => {
              const r = progress.claimAllMilestones();
              showGrant(r && r.waves.length > 1 ? `웨이브 보상 ${r.waves.length}개` : `${r?.waves[0] ?? n.wave}웨이브 보상`, r?.grant ?? null);
            },
          },
        });
      } else if (n.state === 'claimed') action = h('span', { class: 'wave-done', text: '✓ 받음' });
      else action = h('span', { class: 'wave-lock', text: '🔒' });
      out.push(
        h(
          'div',
          { class: `wave-node is-${n.state}${passed ? ' is-passed' : ''}`, attrs: { role: 'listitem', 'data-wave': String(n.wave) } },
          h('span', { class: 'wave-num', text: String(n.wave) }),
          // 보상 글자는 칸이 좁아(🔥가 더해진 3~4가지 보상은 어느 폭에서나) 두 줄이 된다 — 항목('💰 2,000')마다 끊기지 않는 묶음이라
          // '🃏 / 12'처럼 아이콘과 숫자가 갈리지 않고 항목 사이에서만 줄이 바뀐다 (글자 내용은 그대로, 칸 높이 44px 안)
          h('span', { class: 'wave-reward' }, ...n.reward.split(' · ').flatMap((part, i) => [...(i > 0 ? [' · '] : []), h('span', { class: 'wave-chunk', text: part })])),
          action,
        ),
      );
      // 지금 최고 기록 위치 표시 (이 이정표 아래·다음 이정표 위)
      const lowerWave = nodes[nodes.indexOf(n) + 1]?.wave ?? 0;
      if (m.best < n.wave && m.best >= lowerWave) out.push(h('div', { class: 'wave-here', attrs: { 'data-testid': 'wave-here', role: 'listitem' } }, h('span', { text: `▲ 지금 ${m.best}웨이브` })));
    }
    road.replaceChildren(...out);
    // 지금 위치가 보이게
    queueMicrotask(() => {
      // 무대(#stage)·페이지는 움직이지 않게 길 상자만 (scrollIntoView는 바깥까지 굴린다)
      const here = road.querySelector<HTMLElement>('.is-ready') ?? road.querySelector<HTMLElement>('.wave-here');
      if (here) road.scrollTop = Math.max(0, here.offsetTop - road.clientHeight / 2 + here.offsetHeight / 2);
    });
  }

  function rail(icon: DesignIcon, art: UiIconId, label: string, detail: string, action: string, onClick: () => void, count = 0): HTMLButtonElement {
    const b = createButton({ label, variant: 'icon', icon, iconArt: art, onClick });
    b.classList.add('lobby-side-btn');
    b.dataset.action = action;
    b.setAttribute('aria-label', `${label} · ${detail}${count > 0 ? ` · 받을 항목 ${count}개` : ''}`);
    if (action === 'quests' || action === 'recruit') b.setAttribute('aria-haspopup', 'dialog');
    b.append(h('small', { class: 'lobby-rail-detail', text: detail }));
    const notice = badge(count);
    if (notice) b.append(notice);
    return b;
  }

  function renderSide(): void {
    const s = progress.state;
    const quests = claimableQuests(s, pd, progress.today());
    // 피드백 #76: 게이지 글자·빨간 점은 recruitDialogModel/recruitReady 한 곳 (여러 번 받을 수 있으면 그 수)
    const rm = recruitDialogModel(s, pd);
    const recruit = rail('heroes', 'side-recruit', '영웅 모집', rm.progressText, 'recruit', () => openRecruit(), recruitReady(s, pd));
    recruit.querySelector('.lobby-rail-detail')?.setAttribute('data-testid', 'recruit-gauge');
    side.replaceChildren(
      rail('quests', 'side-quests', '퀘스트', '일일 · 업적', 'quests', () => openQuests(), quests),
      recruit,
    );
    renderRelicPill();
    renderExplorePill();
    sideR.replaceChildren(
      rail('codex', 'nav-codex', GRADE_NAMES.hidden, '조각 수집', 'open-codex', () => select('codex'), codexReady(s, pd, data)),
      rail('shop', 'nav-shop', '카드 상점', '골드 · 보석', 'open-shop', () => select('shop')),
    );
  }

  // Menu uses a native dialog so Escape/Android back and modal focus retain the existing behavior.
  const menuDlg = dialogShell('lobby-menu-title', '원정 메뉴', 'lobby-menu');
  menuDlg.dialog.classList.add('lobby-menu-dialog');
  const menuButton = createButton({ label: '메뉴', variant: 'pill', icon: 'menu', onClick: () => {
    menuButton.setAttribute('aria-expanded', 'true');
    menuDlg.dialog.showModal();
  } });
  menuButton.dataset.action = 'lobby-menu';
  menuButton.setAttribute('aria-haspopup', 'dialog');
  menuButton.setAttribute('aria-controls', 'lobby-menu-dialog');
  menuButton.setAttribute('aria-expanded', 'false');
  menuDlg.dialog.id = 'lobby-menu-dialog';
  menuDlg.dialog.addEventListener('close', () => { menuButton.setAttribute('aria-expanded', 'false'); if (!el.querySelector('dialog[open]')) menuButton.focus(); });
  const menuItems: HTMLElement[] = [];
  // 앱 안 업데이트: [나중에]로 닫은 새 버전 → 메뉴 단추 빨간 점 + 메뉴 맨 위 '새 버전' 항목 (누르면 업데이트 창을 다시 연다)
  const updateDot = createNotificationDot(false);
  menuButton.append(updateDot);
  const updateItem = opts.update
    ? createButton({ label: '새 버전 받기', icon: 'upgrade', variant: 'primary', onClick: () => { menuDlg.dialog.close(); opts.update?.open(); } })
    : null;
  if (updateItem) {
    updateItem.dataset.action = 'app-update';
    updateItem.setAttribute('aria-haspopup', 'dialog');
    menuItems.push(updateItem);
  }
  function renderUpdateNotice(): void {
    const v = opts.update?.pending() ?? null;
    updateDot.hidden = v === null;
    menuButton.setAttribute('aria-label', v === null ? '메뉴' : `메뉴 · 새 버전 v${v}`);
    if (!updateItem) return;
    updateItem.hidden = v === null;
    const label = updateItem.querySelector('.rtd-button-label');
    if (label) label.textContent = v === null ? '새 버전 받기' : `새 버전 v${v} 받기`;
    updateItem.setAttribute('aria-label', v === null ? '새 버전 받기' : `새 버전 v${v} 받기`);
  }
  renderUpdateNotice();
  const unsubscribeUpdate = opts.update?.subscribe(renderUpdateNotice) ?? null;
  function menuItem(icon: DesignIcon, label: string, action: string, onClick: () => void, iconArt?: UiIconId): void {
    const button = createButton({ label, icon, iconArt, variant: 'secondary', onClick: () => { menuDlg.dialog.close(); onClick(); } });
    button.dataset.action = action;
    button.setAttribute('aria-haspopup', 'dialog');
    menuItems.push(button);
  }
  if (recordsDialog) menuItem('stats', '기록', 'records', () => recordsDialog.showModal(), 'side-records');
  if (settingsDlg) menuItem('settings', '설정', 'settings', () => settingsDlg.dialog.showModal());
  if (opts.debug) {
    const debug = createButton({ label: '+재화', variant: 'pill', onClick: () => progress.devGrant() });
    debug.dataset.action = 'dev-grant';
    menuItems.push(debug);
  }
  menuDlg.body.replaceChildren(...menuItems);
  // V3 P2: 유물 진열장 입구 — 머리줄 '메뉴' 옆 알약 (🗝️ 열쇠 수 32px · 배지 = 지금 강화 가능 + 첫 유물 선택권, 실제로 할 수 있을 때만).
  // 320×640에서도 레일·시작 버튼을 가리지 않게 레일 대신 머리줄에 둔다.
  const relicPill = h('button', { class: 'btn lobby-relic-pill', attrs: { type: 'button', 'data-action': 'relics', 'aria-haspopup': 'dialog' }, on: { click: () => relicUi.open() } });
  function renderRelicPill(): void {
    const s = progress.state;
    const n = relicBadge(s, pd, data);
    relicPill.replaceChildren(
      h('img', { class: 'lobby-relic-pill-art', attrs: { src: assetUrl(RELIC_ART['relic-whetstone'] as string), alt: '', 'aria-hidden': 'true' } }),
      h('span', { class: 'lobby-relic-pill-label', text: '유물' }),
      h('span', { class: 'lobby-relic-pill-keys', attrs: { 'data-testid': 'relic-rail-keys' } }, h('img', { attrs: { src: assetUrl(KEY_ART), alt: '', 'aria-hidden': 'true' } }), h('span', { text: s.v3.keys.toLocaleString('ko-KR') })),
      ...(n > 0 ? [badge(n) as HTMLElement] : []),
    );
    relicPill.setAttribute('aria-label', `유물 진열장 · 탐험 열쇠 ${s.v3.keys.toLocaleString('ko-KR')}개${n > 0 ? ` · 할 수 있는 것 ${n}개` : ''}`);
  }
  // V3 P3: 탐험 입구 (🧭 · 빨간 점 = 실제로 받을 수 있는 상자·도장·패스·성장 선택·첫 영웅 선택권)
  const explorePill = h('button', { class: 'btn lobby-relic-pill lobby-explore-pill', attrs: { type: 'button', 'data-action': 'explore', 'aria-haspopup': 'dialog' }, on: { click: () => exploreUi.open() } });
  function renderExplorePill(): void {
    const n = exploreReady(progress.state, pd);
    explorePill.replaceChildren(h('span', { class: 'lobby-explore-pill-icon', attrs: { 'aria-hidden': 'true' }, text: '🧭' }), h('span', { class: 'lobby-relic-pill-label', text: '탐험' }), ...(n > 0 ? [badge(n) as HTMLElement] : []));
    explorePill.setAttribute('aria-label', `탐험 · ${n > 0 ? `받을 수 있는 보상 ${n}개` : '받을 보상 없음'}`);
  }
  const toolbar = h('div', { class: 'lobby-toolbar' }, h('span', { class: 'lobby-location', text: '원정대 야영지' }), explorePill, relicPill, menuButton);
  const speedButton = createButton({ label: '새 게임 배속 ×1', variant: 'pill', onClick: () => {
    selectedSpeed = nextSpeed(selectedSpeed, speeds);
    const label = `새 게임 배속 ×${selectedSpeed}`;
    speedButton.querySelector('.rtd-button-label')!.textContent = label;
    speedButton.setAttribute('aria-label', label);
  } });
  speedButton.dataset.action = 'lobby-speed';
  speedButton.setAttribute('aria-describedby', 'lobby-speed-hint');
  const auxiliaries = h('div', { class: 'lobby-aux' },
    createButton({ label: '영웅 준비', variant: 'pill', onClick: () => select('heroes') }),
    createButton({ label: '웨이브 보상', variant: 'pill', onClick: () => {
      const target = road.querySelector<HTMLElement>('.is-ready') ?? road.querySelector<HTMLElement>('.wave-here');
      if (target) road.scrollTop = Math.max(0, target.offsetTop - road.clientHeight / 2 + target.offsetHeight / 2);
      road.focus({ preventScroll: true });
    } }),
  );
  auxiliaries.append(...below);
  road.tabIndex = 0;
  const camp = h('div', { class: 'lobby-camp', attrs: { 'aria-hidden': 'true' } },
    h('span', { class: 'lobby-camp-halo' }), portrait('miner', '광부', 'lobby-camp-hero'),
    h('span', { class: 'lobby-camp-caption', text: '오늘도 한 걸음 더!' }));

  const battlePanel = h(
    'section',
    { class: 'lobby-panel lobby-battle', attrs: { 'data-panel': 'battle', 'aria-label': '전투' } },
    h(
      'div',
      { class: 'title-logo lobby-logo' },
      h('span', { class: 'title-crest', attrs: { 'aria-hidden': 'true' } }),
      h('h1', { class: 'title-name', text: '운빨 디펜스' }),
      h('span', { class: 'title-crest title-crest-right', attrs: { 'aria-hidden': 'true' } }),
    ),
    h('div', { class: 'lobby-middle' }, side, h('div', { class: 'wave-column' }, camp, bestLabel, road), sideR),
    // Saved/new-game controls share the auxiliary row; the primary keeps the same position.
    h('div', { class: 'title-actions lobby-actions' }, auxiliaries, start,
      nextHint, h('div', { class: `lobby-followup${debugCampaign ? ' has-debug' : ''}` }, speedButton, debugCampaign), h('small', { class: 'lobby-speed-hint', attrs: { id: 'lobby-speed-hint' }, text: saved ? '이어 하기는 저장된 배속을 사용해요' : '입장 비용 없이 바로 출발해요' })),
  );

  // ---------- 영웅 탭 ----------
  const heroesPanel = h('section', { class: 'lobby-panel lobby-heroes heroes-v2', attrs: { 'data-panel': 'heroes', 'aria-label': '영웅' } });

  function heroCardEl(c: HeroCardModel): HTMLElement {
    const count = c.max ? 'MAX' : c.need !== null ? `${formatCompactNumber(c.cards)}/${formatCompactNumber(c.need)}` : c.owned ? formatCompactNumber(c.cards) : '미보유';
    const exactCount = c.need !== null ? `${fmt(c.cards)}/${fmt(c.need)}` : fmt(c.cards);
    const progressLabel = c.max ? `${c.name} 최고 레벨` : c.locked ? `${c.name} 조각 ${exactCount}` : `${c.name} 카드 ${exactCount}`;
    const card = createGradeCard({ grade: c.grade, name: c.name, level: c.level, owned: c.owned,
      portrait: opts.portraitOf(c.id), progress: c.need ? c.cards / c.need * 100 : c.max ? 100 : 0,
      progressLabel, progressText: count, onClick: () => openDetail(c.id) });
    card.classList.add('hero-card', `grade-${c.grade}`);
    card.classList.toggle('is-ready', c.ready);
    card.classList.toggle('is-locked', c.locked);
    card.dataset.hero = c.id;
    card.dataset.level = String(c.level);
    card.setAttribute('aria-label', `${c.name} · ${c.gradeName} · ${c.owned ? `Lv ${c.level}` : c.locked ? '잠김' : '보유하지 않음'} · ${progressLabel}${c.ready ? c.locked ? ' · 해방 가능' : ' · 레벨업 가능' : ''}`);
    card.querySelector('.rtd-card-portrait')?.classList.add('hero-portrait');
    const level = card.querySelector('.rtd-card-level');
    level?.classList.add('hero-card-lv');
    if (c.locked && level) level.textContent = '잠김';
    card.querySelector('.rtd-card-count')?.classList.add('hero-card-num');
    card.querySelector('.rtd-card-name')?.classList.add('hero-card-name');
    if (c.ready) {
      const arrow = createUpgradeArrow(c.locked ? '해방 가능' : '레벨업 가능');
      arrow.classList.add('hero-up');
      arrow.dataset.testid = 'hero-up';
      arrow.setAttribute('aria-hidden', 'true');
      card.querySelector('.rtd-card-face')?.append(arrow);
    }
    return card;
  }

  function renderHeroes(): void {
    const g = heroGrid(progress.state, pd, data, heroTab, heroSort);
    const summary = heroCollectionSummary(progress.state, pd, data);
    growthCopy.replaceChildren(
      h('p', { text: `영웅 종합 레벨은 계정에 기록된 영웅 레벨의 합계예요. 지금은 ${fmt(summary.levelSum)}입니다.` }),
      h('p', { text: `공격력 보너스는 영웅마다 따로 적용돼요. 레벨이 1 오를 때 그 영웅의 공격력이 ${summary.perLevel} 증가해요.` }),
      h('p', { text: `현재 보유 영웅의 전투 적용 범위는 ${summary.bonusRange}예요. 종합 레벨이 모든 영웅에게 같은 공격력 보너스를 주지는 않아요.` }),
      h('p', { text: '초록 화살표는 기존 카드·불꽃 조건을 만족한 레벨업 또는 조각이 모인 리미티드 해방을 뜻해요. 필요한 수치는 영웅 상세에서 확인할 수 있어요.' }),
    );
    const tabBtn = (id: HeroTab, label: string): HTMLElement => {
      const b = createButton({ label, variant: 'pill', selected: heroTab === id, onClick: () => { heroTab = id; renderHeroes(); } });
      b.classList.add('lobby-seg'); b.classList.toggle('is-on', heroTab === id); b.dataset.heroTab = id;
      return b;
    };
    const sortBtn = (id: HeroSort, label: string): HTMLElement => {
      const b = createButton({ label, variant: 'pill', selected: heroSort === id, onClick: () => { heroSort = id; renderHeroes(); } });
      b.classList.add('lobby-seg'); b.classList.toggle('is-on', heroSort === id); b.dataset.sort = id;
      return b;
    };
    // 피드백 #31: 지금 탭의 보유 영웅을 보이는 순서대로 모두 레벨업 (돌아가며 한 레벨씩)
    const levelAll = createButton({
      label: g.canLevel > 0 ? `⬆ 모두 레벨업 ${g.canLevel}` : '⬆ 모두 레벨업', variant: 'secondary', disabled: g.canLevel === 0,
      onClick: () => { const r = progress.levelUpAll(g.owned.map(c => c.id)); if (r.ups.length > 0) opts.toast(`⬆ 영웅 ${r.ups.length}명 레벨업 · 🃏 ${r.cards} · 🔥 ${fmt(r.flame)} 사용`, 2200); },
    });
    levelAll.classList.add('hero-levelup-all'); levelAll.dataset.testid = 'hero-levelup-all';
    if (g.canLevel > 0) levelAll.querySelector('.rtd-button-label')?.replaceChildren('⬆ 모두 레벨업 ', createNumberBadge(g.canLevel));
    const info = createButton({ label: '성장 보너스 안내', variant: 'close', icon: 'info', onClick: () => growthHelp.open() });
    info.dataset.testid = 'hero-growth-open'; info.setAttribute('aria-haspopup', 'dialog');
    heroesPanel.replaceChildren(
      h('div', { class: 'lobby-panel-head' }, h('h2', { class: 'lobby-panel-title', text: '영웅 수집' }), h('div', { class: 'lobby-segs' }, tabBtn('heroes', '영웅'), tabBtn('mythic', `신·${GRADE_NAMES.hidden}`))),
      h('section', { class: 'hero-summary', attrs: { role: 'group', 'aria-label': '영웅 성장 요약' } },
        h('div', {}, h('p', { class: 'hero-summary-level' }, '영웅 종합 레벨 ', h('strong', { text: fmt(summary.levelSum), attrs: { 'data-testid': 'hero-level-sum' } })),
          h('p', { class: 'hero-summary-bonus' }, '영웅별 공격력 ', h('strong', { text: summary.bonusRange, attrs: { 'data-testid': 'hero-bonus-range' } }))), info),
      h('div', { class: 'lobby-sortbar' }, h('span', { class: 'lobby-count', text: `보유 ${g.owned.length}/${g.owned.length + g.unowned.length}` }), levelAll),
      h('div', { class: 'lobby-sortbar hero-sorts' }, h('div', { class: 'lobby-segs' }, sortBtn('grade', '등급 순'), sortBtn('level', '레벨 순'), sortBtn('ready', '레벨업 가능'))),
      h(
        'div',
        { class: 'lobby-scroll' },
        h('div', { class: 'hero-grid', attrs: { 'data-testid': 'hero-grid-owned' } }, ...g.owned.map(heroCardEl)),
        g.unowned.length > 0
          ? h(
              'div',
              { class: 'hero-unowned' },
              h('h3', { class: 'hero-section-title', text: heroTab === 'mythic' ? '잠김 · 보유하지 않음' : '보유하지 않음' }),
              h('div', { class: 'hero-grid', attrs: { 'data-testid': 'hero-grid-unowned' } }, ...g.unowned.map(heroCardEl)),
            )
          : null,
        h('p', { class: 'lobby-note', text: '영웅 레벨이 오르면 전투에서 그 영웅의 공격력이 올라요. 카드는 전투 보상·상점·퀘스트에서 얻어요.' }),
      ),
    );
  }

  function openDetail(id: string): void {
    if (detailId !== id) {
      detailMs = null;
      detailMsNews = [];
    }
    detailId = id;
    renderDetail();
    if (!detailDlg.dialog.open) detailDlg.dialog.showModal();
  }

  function renderDetail(): void {
    if (!detailId) return;
    const d = heroDetail(progress.state, pd, data, detailId);
    if (!d) return;
    detailDlg.title.textContent = d.name;
    const why: Record<string, string> = { notOwned: '보유하지 않은 영웅이에요', max: '최고 레벨이에요', cards: '카드가 모자라요', flame: '🔥 불꽃이 모자라요 (판을 하면 모여요)', ok: '' };
    let action: HTMLElement;
    if (d.locked) {
      action = h(
        'button',
        {
          class: `btn btn-primary hero-unlock${d.canUnlock ? '' : ' is-short'}`,
          attrs: { type: 'button', 'data-testid': 'hero-unlock', ...(d.canUnlock ? {} : { disabled: '' }) },
          on: {
            click: () => {
              if (progress.unlock(d.id) === 'ok') opts.toast(`🔓 ${d.name} 해방!`, 2000);
            },
          },
        },
        `🔓 해방 (🧩 ${d.cards}/${d.need ?? 0})`,
      );
    } else if (d.cost) {
      action = h(
        'button',
        {
          // V2-R21 (#80 검토 🟠10): 카드·불꽃이 모자라서 못 누를 때만 빨간 글자(.is-short), 그 밖의 비활성은 차분한 글자
          class: `btn btn-primary hero-levelup${d.check === 'cards' || d.check === 'flame' ? ' is-short' : ''}`,
          attrs: { type: 'button', 'data-testid': 'hero-levelup', 'aria-label': `레벨업 카드 ${d.cost.cards} 불꽃 ${d.cost.flame}`, ...(d.check === 'ok' ? {} : { disabled: '' }) },
          on: {
            click: () => {
              const from = d.level;
              detailMsNews = [];
              const r = progress.levelUp(d.id);
              if (typeof r === 'number') {
                // V3 P1: 바뀐 수치(전투 공격력)는 상세가 다시 그리고, 새로 달성한 마일스톤은 띠 위에 함께 보여 준다
                const news = newMilestones(data, d.id, from, r);
                detailMsNews = news.map((m) => `Lv${m.level} 달성 — ${m.detail.replace(' (기존 레벨 효과에 더해요)', '')}`);
                if (news.length > 0) detailMs = (news[news.length - 1] as { level: number }).level;
                opts.toast(news.length > 0 ? `⬆ ${d.name} Lv ${r}! ✨ 마일스톤 달성` : `⬆ ${d.name} Lv ${r}!`, 1800);
                // 저장 알림이 이미 상세를 다시 그렸다 → 새 마일스톤 글을 넣어 한 번 더
                renderDetail();
              }
            },
          },
        },
        h('span', { text: '레벨업' }),
        h('small', { text: `🃏 ${d.cost.cards} · 🔥 ${fmt(d.cost.flame)}` }),
      );
    } else action = h('p', { class: 'hero-detail-why', text: d.owned ? '최고 레벨이에요' : '카드를 얻으면 영입돼요' });
    detailDlg.body.replaceChildren(
      h(
        'div',
        { class: `hero-detail grade-${d.grade}`, attrs: { style: `--grade-color:${d.color}`, 'data-hero': d.id, 'data-grade': d.grade } },
        h(
          'div',
          { class: 'hero-detail-top' },
          h('span', { class: 'hero-detail-art' }, portrait(d.id, d.name, 'hero-detail-portrait')),
          h(
            'div',
            { class: 'hero-detail-info' },
            h('span', { class: 'hero-detail-grade', text: d.gradeName }),
            h('strong', { class: 'hero-detail-lv', attrs: { 'data-testid': 'hero-detail-level' }, text: d.owned ? `Lv ${d.level}` : d.locked ? '잠김' : '보유하지 않음' }),
            h('span', { class: 'hero-detail-cards', attrs: { 'data-testid': 'hero-detail-cards' }, text: d.locked ? `🧩 조각 ${d.cards}/${d.need}` : d.need !== null ? `🃏 카드 ${d.cards}/${d.need}` : `🃏 카드 ${d.cards}` }),
            d.owned ? h('span', { class: 'hero-detail-bonus', attrs: { 'data-testid': 'hero-detail-bonus' }, text: `전투 공격력 ${d.bonus}${d.nextBonus ? ` → ${d.nextBonus}` : ''}` }) : null,
            d.inDeck ? h('span', { class: 'hero-detail-deck', text: '⚔ 전투 덱' }) : null,
          ),
        ),
        h('p', { class: 'hero-detail-lore', text: d.lore }),
        h('dl', { class: 'hero-stats' }, ...d.stats.flatMap((s) => [h('dt', { text: s.label }), h('dd', { text: s.value })])),
        milestoneBand(d),
        d.ability ? h('p', { class: 'hero-detail-ability' }, h('strong', { text: '특색 ' }), d.ability) : null,
        d.awaken ? h('p', { class: 'hero-detail-ability' }, h('strong', { text: '각성 ' }), d.awaken) : null,
        d.recipe.length ? h('p', { class: 'hero-detail-ability' }, h('strong', { text: '조합 ' }), d.recipe.join(' + ')) : null,
        h('p', { class: 'hero-detail-role', text: d.role }),
        h('div', { class: 'hero-detail-actions' }, action, d.cost && d.check !== 'ok' ? h('span', { class: 'hero-detail-why', text: why[d.check] ?? '' }) : null),
      ),
    );
  }

  /** V3 P1 마일스톤 띠 (ui-contract P1): 5칸 고정, 잠김 = 🔒 + 필요 Lv, 달성 = ✓ + 적용됨. 자세한 효과는 고른 칸 아래 */
  function milestoneBand(d: NonNullable<ReturnType<typeof heroDetail>>): HTMLElement {
    const items = d.milestones;
    const next = items.find((m) => !m.reached);
    const reached = items.filter((m) => m.reached);
    const selLevel = detailMs ?? next?.level ?? reached[reached.length - 1]?.level ?? items[0]?.level ?? 0;
    const sel = items.find((m) => m.level === selLevel) ?? items[0];
    return h(
      'section',
      { class: 'hero-ms', attrs: { 'data-testid': 'hero-milestones', 'aria-label': '레벨 마일스톤' } },
      detailMsNews.length > 0 ? h('p', { class: 'hero-ms-new', attrs: { 'data-testid': 'hero-ms-new', role: 'status' } }, ...detailMsNews.map((t) => h('span', { text: `✨ ${t}` }))) : null,
      h(
        'div',
        { class: 'hero-ms-band', attrs: { role: 'group' } },
        ...items.map((m) =>
          h(
            'button',
            {
              class: `hero-ms-cell${m.reached ? ' is-reached' : ' is-locked'}${m.level === sel?.level ? ' is-selected' : ''}`,
              attrs: {
                type: 'button',
                'data-level': String(m.level),
                'aria-pressed': m.level === sel?.level ? 'true' : 'false',
                'aria-label': `Lv${m.level} ${m.short} · ${m.reached ? '적용됨' : `잠김, Lv${m.level} 필요`}`,
              },
              on: {
                click: () => {
                  detailMs = m.level;
                  renderDetail();
                },
              },
            },
            h('span', { class: 'hero-ms-mark', attrs: { 'aria-hidden': 'true' }, text: m.reached ? '✓' : '🔒' }),
            h('strong', { text: `Lv${m.level}` }),
            h('small', { text: m.short }),
          ),
        ),
      ),
      sel
        ? h(
            'p',
            { class: 'hero-ms-detail', attrs: { 'data-testid': 'hero-ms-detail' } },
            h('strong', { text: sel.reached ? `Lv${sel.level} ✓ 적용됨 ` : `Lv${sel.level} 🔒 잠김 ` }),
            sel.detail,
          )
        : null,
    );
  }

  // ---------- 상점 탭 ----------
  const shopPanel = h('section', { class: 'lobby-panel lobby-shop', attrs: { 'data-panel': 'shop', 'aria-label': '상점' } });
  /** ART-2 (피드백 #16): 상품 id → V2 아이콘. 표에 없는 새 상품은 데이터의 icon 이모지 그대로 */
  const shopIcon = (id: string, glyph: string): HTMLElement => {
    const icon = SHOP_ICONS[id];
    return icon ? uiIcon(icon, { className: 'shop-icon', fallback: glyph }) : h('span', { class: 'shop-icon', text: glyph, attrs: { 'aria-hidden': 'true' } });
  };
  function renderShop(): void {
    const s = progress.state;
    shopPanel.replaceChildren(
      h('div', { class: 'lobby-panel-head' }, h('h2', { class: 'lobby-panel-title', text: '상점' })),
      h('p', { class: 'lobby-note', text: '게임에서 얻은 골드와 보석으로만 살 수 있어요.' }),
      h(
        'div',
        { class: 'lobby-scroll shop-list' },
        ...pd.shop.map((it) => {
          const gold = it.price.gold;
          const gems = it.price.gems;
          const afford = gold !== undefined ? s.gold >= gold : s.gems >= (gems ?? 0);
          return h(
            'div',
            { class: 'shop-item', attrs: { 'data-item': it.id } },
            shopIcon(it.id, it.icon),
            h('span', { class: 'shop-text' }, h('strong', { text: it.name }), h('small', { text: it.desc })),
            h(
              'button',
              {
                class: `btn ${afford ? 'btn-primary' : 'is-short'} shop-buy`,
                attrs: { type: 'button', 'data-testid': `shop-buy-${it.id}`, 'aria-label': `${it.name} 사기`, ...(afford ? {} : { disabled: '' }) },
                on: {
                  click: () => {
                    const r = progress.buy(it.id);
                    if (typeof r === 'string') opts.toast(r === 'gold' ? '골드가 모자라요' : r === 'gems' ? '보석이 모자라요' : '살 수 없어요');
                    else showGrant(it.name, r);
                  },
                },
              },
              uiIcon(gold !== undefined ? 'cur-gold' : 'cur-gems'),
              gold !== undefined ? fmt(gold) : fmt(gems ?? 0),
            ),
          );
        }),
      ),
    );
  }

  // ---------- 도감/카드 탭 ----------
  const codexPanel = h('section', { class: 'lobby-panel lobby-codex', attrs: { 'data-panel': 'codex', 'aria-label': '도감' } });
  function renderCodex(): void {
    const rows = fragmentRows(progress.state, pd, data);
    const unlocked = rows.filter((r) => r.unlocked).length;
    codexPanel.replaceChildren(
      h('div', { class: 'lobby-panel-head' }, h('h2', { class: 'lobby-panel-title', text: '리미티드 도감' }), h('span', { class: 'lobby-count', attrs: { 'data-testid': 'codex-count' }, text: `해방 ${unlocked}/${rows.length}` })),
      h('p', { class: 'lobby-note', text: `리미티드 영웅은 조각 ${pd.hidden.unlockFragments}개를 모아 해방해야 전투에서 조합할 수 있어요. 조각은 보스 처치·웨이브 길·퀘스트·상점에서 얻어요.` }),
      h(
        'div',
        { class: 'lobby-scroll codex-list' },
        ...rows.map((r) =>
          h(
            'div',
            { class: `codex-row${r.unlocked ? ' is-unlocked' : ''}${r.canUnlock ? ' is-ready' : ''}`, attrs: { 'data-hero': r.id } },
            h('span', { class: 'codex-art' }, portrait(r.id, r.name, 'codex-portrait')),
            h(
              'span',
              { class: 'codex-text' },
              h('strong', { text: r.name }),
              h('small', { class: 'codex-recipe', text: r.recipe.length ? `조합: ${r.recipe.join(' + ')}` : '' }),
              r.unlocked
                ? h('span', { class: 'codex-state', text: '🔓 해방됨' })
                : h(
                    'span',
                    { class: 'codex-frag' },
                    h('span', { class: 'hero-card-bar' }, h('span', { class: 'hero-card-fill', attrs: { style: `width:${Math.min(100, Math.round((r.have / r.need) * 100))}%` } })),
                    h('span', { class: 'codex-frag-num', attrs: { 'data-testid': `codex-frag-${r.id}` }, text: `🧩 ${r.have}/${r.need}` }),
                  ),
            ),
            r.unlocked
              ? h('button', { class: 'btn btn-chip codex-open', text: '보기', attrs: { type: 'button' }, on: { click: () => openDetail(r.id) } })
              : h('button', {
                  class: `btn btn-chip ${r.canUnlock ? 'btn-primary' : 'is-short'} codex-unlock`,
                  text: '해방',
                  attrs: { type: 'button', 'data-testid': `codex-unlock-${r.id}`, 'aria-label': `${r.name} 해방`, ...(r.canUnlock ? {} : { disabled: '' }) },
                  on: {
                    click: () => {
                      if (progress.unlock(r.id) === 'ok') opts.toast(`🔓 ${r.name} 해방!`, 2000);
                    },
                  },
                }),
          ),
        ),
      ),
    );
  }

  // ---------- 잠긴 모드 탭 ----------
  const lockedPanel = h('section', { class: 'lobby-panel lobby-locked', attrs: { 'data-panel': 'locked', 'aria-label': '캠페인' } });
  function renderLocked(): void {
    lockedPanel.replaceChildren(
      h('div', { class: 'lobby-panel-head' }, h('h2', { class: 'lobby-panel-title', text: '새 모드' })),
      ...pd.modes.map((m) => {
        const open = modeUnlocked(progress.state, m);
        return h(
          'div',
          { class: `mode-card${open ? ' is-open' : ''}`, attrs: { 'data-mode': m.id } },
          h('span', { class: 'mode-icon', text: open ? '🏰' : '🔒', attrs: { 'aria-hidden': 'true' } }),
          h('strong', { class: 'mode-name', text: m.name }),
          h('p', { class: 'mode-desc', text: m.desc }),
          open
            ? h('button', {
                class: 'btn btn-primary mode-start',
                text: `${m.name} 시작`,
                attrs: { type: 'button', 'data-testid': `mode-start-${m.id}` },
                on: {
                  click: () => {
                    lockAll();
                    opts.onCampaign();
                  },
                },
              })
            : h('p', { class: 'mode-lock', attrs: { 'data-testid': `mode-lock-${m.id}` }, text: `계정 Lv ${m.unlockLevel}에 열려요 (지금 Lv ${progress.state.level})` }),
        );
      }),
    );
  }

  // ---------- 퀘스트 · 모집 · 설정 창 ----------
  function questRow(q: QuestView, daily: boolean): HTMLElement {
    const pct = Math.round((q.progress / q.quest.target) * 100);
    return h(
      'div',
      { class: `quest-row${q.done ? ' is-done' : ''}${q.claimed ? ' is-claimed' : ''}`, attrs: { 'data-quest': q.quest.id } },
      h(
        'span',
        { class: 'quest-text' },
        h('strong', { text: q.quest.name }),
        h('small', { text: rewardText(q.quest.reward) }),
        h('span', { class: 'hero-card-bar' }, h('span', { class: 'hero-card-fill', attrs: { style: `width:${pct}%` } })),
      ),
      q.claimed
        ? h('span', { class: 'wave-done', text: '✓' })
        : h('button', {
            class: `btn btn-chip ${q.done ? 'btn-primary' : ''} quest-claim`,
            text: q.done ? '받기' : `${fmt(q.progress)}/${fmt(q.quest.target)}`,
            attrs: { type: 'button', 'data-testid': `quest-claim-${q.quest.id}`, ...(q.done ? {} : { disabled: '' }) },
            on: { click: () => showGrant(daily ? '일일 퀘스트' : '업적', progress.claimQuest(q.quest.id)) },
          }),
    );
  }

  function renderQuests(): void {
    const today = progress.today();
    const s = progress.state;
    const segBtn = (id: 'daily' | 'achievements', label: string): HTMLElement =>
      h('button', {
        class: `btn btn-chip lobby-seg${questTab === id ? ' is-on' : ''}`,
        text: label,
        attrs: { type: 'button', 'aria-pressed': String(questTab === id), 'data-quest-tab': id },
        on: {
          click: () => {
            questTab = id;
            renderQuests();
          },
        },
      });
    const list =
      questTab === 'daily'
        ? [
            h('p', { class: 'lobby-note', text: '일일 퀘스트는 매일 자정(기기 시간)에 새로 시작해요.' }),
            ...dailyQuests(s, pd, today).map((q) => questRow(q, true)),
            h(
              'div',
              { class: `quest-row quest-bonus${dailyBonusReady(s, pd, today) ? ' is-done' : ''}` },
              h('span', { class: 'quest-text' }, h('strong', { text: '오늘 퀘스트 모두 완료' }), h('small', { text: rewardText(pd.quests.dailyAllBonus) })),
              s.daily.bonusClaimed && s.daily.date === today
                ? h('span', { class: 'wave-done', text: '✓' })
                : h('button', {
                    class: `btn btn-chip ${dailyBonusReady(s, pd, today) ? 'btn-primary' : ''} quest-claim`,
                    text: '받기',
                    attrs: { type: 'button', 'data-testid': 'quest-claim-bonus', ...(dailyBonusReady(s, pd, today) ? {} : { disabled: '' }) },
                    on: { click: () => showGrant('오늘 보너스', progress.claimDailyBonus()) },
                  }),
            ),
          ]
        : achievementQuests(s, pd)
            .sort((a, b) => Number(a.claimed) - Number(b.claimed) || Number(b.done) - Number(a.done))
            .map((q) => questRow(q, false));
    // 피드백 #11: 일일·보너스·업적 보상을 한 번에 받기
    const ready = claimableQuests(s, pd, today);
    const claimAll = h('button', {
      class: `btn btn-chip ${ready > 0 ? 'btn-primary' : ''} quest-claim-all`,
      text: ready > 0 ? `모두 받기 ${ready}` : '모두 받기',
      attrs: { type: 'button', 'data-testid': 'quest-claim-all', ...(ready > 0 ? {} : { disabled: '' }) },
      on: { click: () => showGrant('퀘스트 보상', progress.claimAllQuests()) },
    });
    questDlg.body.replaceChildren(
      h('div', { class: 'quest-top' }, h('div', { class: 'lobby-segs quest-segs' }, segBtn('daily', '일일'), segBtn('achievements', '업적')), claimAll),
      h('div', { class: 'quest-list' }, ...list),
    );
  }

  function openQuests(): void {
    progress.refresh();
    renderQuests();
    questDlg.dialog.showModal();
  }

  /**
   * 피드백 #76: 보상을 받아도 창은 닫지 않는다 — 받은 것은 창 안 '방금 받은 보상' 상자에 보이고, 게이지·버튼이 그 자리에서 바뀐다
   * (닫기·바깥 누르기·Esc로만 닫힘). [10번 한 번에 받기]는 최대 multiClaim번을 한 번에 (같은 한 번 받기를 되풀이, 저장 한 번).
   */
  let recruitLast: { count: number; view: GrantView } | null = null;

  function claimRecruitInPlace(many: boolean): void {
    let got: { count: number; grant: Grant } | null;
    if (many) got = progress.claimRecruitMany();
    else {
      const g = progress.claimRecruit();
      got = g ? { count: 1, grant: g } : null;
    }
    if (!got) return;
    recruitLast = { count: got.count, view: grantView(got.grant, data) };
    // 저장소 알림(progress.subscribe → renderAll)이 열린 창도 다시 그리지만, 알림 구독과 상관없이 맞게 한 번 더.
    // 창 스크롤은 옮기지 않는다 — 버튼·남은 횟수가 그대로 보이고, 카드가 많으면 결과 상자 안에서만 스크롤 (lobby.css .recruit-result)
    renderRecruit();
    // 누른 버튼이 새로 그려져 초점이 사라지지 않게: 같은 버튼(아직 누를 수 있으면) → 아니면 [닫기]
    const again = recruitDlg.body.querySelector<HTMLButtonElement>(`[data-testid="${many ? 'recruit-claim-10' : 'recruit-claim'}"]`);
    (again && !again.disabled ? again : recruitDlg.dialog.querySelector<HTMLElement>('[data-testid="recruit-dialog-close"]'))?.focus({ preventScroll: true });
  }

  function renderRecruit(): void {
    const m = recruitDialogModel(progress.state, pd);
    const last = recruitLast;
    recruitDlg.body.replaceChildren(
      h('p', { class: 'lobby-note', text: `전투에서 영웅을 ${pd.recruit.summonsPerPoint}번 소환할 때마다 게이지가 1칸 차요. ${pd.recruit.goal}칸을 채우면 영웅 카드를 받아요.` }),
      h(
        'div',
        { class: 'recruit-gauge' },
        h('span', { class: 'lobby-gauge is-big' }, h('span', { class: 'lobby-gauge-fill', attrs: { style: `width:${m.pct}%` } })),
        h('strong', { attrs: { 'data-testid': 'recruit-progress' }, text: m.progressText }),
      ),
      h('p', { class: 'recruit-reward', text: `보상: ${rewardText(pd.recruit.reward)} (레어 이상이 잘 나와요)` }),
      h('p', { class: 'recruit-count', attrs: { 'data-testid': 'recruit-count' }, text: m.claimable > 0 ? `받을 수 있는 모집 ${m.claimable}번` : '받을 수 있는 모집이 없어요' }),
      h('button', {
        class: `btn ${m.singleEnabled ? 'btn-primary' : ''} recruit-claim`,
        text: m.singleText,
        attrs: { type: 'button', 'data-testid': 'recruit-claim', ...(m.singleEnabled ? {} : { disabled: '' }) },
        on: { click: () => claimRecruitInPlace(false) },
      }),
      h('button', {
        class: `btn ${m.multiEnabled ? 'btn-primary' : ''} recruit-claim recruit-claim-many`,
        text: m.multiText,
        attrs: { type: 'button', 'data-testid': 'recruit-claim-10', 'aria-label': m.multiAria, ...(m.multiEnabled ? {} : { disabled: '' }) },
        on: { click: () => claimRecruitInPlace(true) },
      }),
      last
        ? h(
            'section',
            { class: 'recruit-result', attrs: { 'data-testid': 'recruit-result', 'aria-live': 'polite', 'aria-label': '방금 받은 보상' } },
            h('h3', { class: 'recruit-result-title', text: '방금 받은 보상' }),
            h('p', { class: 'recruit-result-line', attrs: { 'data-testid': 'recruit-result-line' }, text: recruitResultText(last.count, last.view) }),
            grantBody(last.view, 'recruit-result-body'),
          )
        : '',
    );
  }

  function openRecruit(): void {
    recruitLast = null;
    renderRecruit();
    recruitDlg.dialog.showModal();
  }

  if (settingsDlg && opts.settings) {
    const st = opts.settings;
    const vol = h('input', { class: 'pause-volume', attrs: { type: 'range', min: '0', max: '100', step: '5', value: String(st.effectVolume), 'aria-label': '효과음 크기', 'data-testid': 'lobby-volume' } });
    const volText = h('output', { class: 'pause-volume-value', text: `${st.effectVolume}%` });
    vol.addEventListener('input', () => {
      st.onEffectVolume(vol.valueAsNumber);
      volText.textContent = `${vol.valueAsNumber}%`;
    });
    vol.addEventListener('change', () => st.onPreviewAudio?.());
    const toggle = (label: string, initial: boolean, testid: string, on: (v: boolean) => void): HTMLElement => {
      let cur = initial;
      const b = h('button', { class: `btn dv-switch${cur ? ' is-on' : ''}`, text: cur ? '켜짐' : '꺼짐', attrs: { type: 'button', role: 'switch', 'aria-checked': String(cur), 'aria-label': label, 'data-testid': testid } });
      b.addEventListener('click', () => {
        cur = !cur;
        on(cur);
        b.textContent = cur ? '켜짐' : '꺼짐';
        b.classList.toggle('is-on', cur);
        b.setAttribute('aria-checked', String(cur));
      });
      return h('div', { class: 'lobby-setting' }, h('span', { text: label }), b);
    };
    settingsDlg.body.replaceChildren(
      h('div', { class: 'lobby-setting' }, h('span', {}, '효과음 크기 ', volText), vol),
      toggle('화면 흔들림', st.screenShake, 'lobby-shake', st.onScreenShake),
      toggle('눌러서 바로 승급', st.tapMerge, 'lobby-tap-merge', st.onTapMerge),
      // 결정 M: '✨ 화려한 효과' 켜짐 = 효과 보임 = effectsOff false
      ...(st.effectsOff !== undefined ? [toggle(EFFECTS_LABEL, fancyEffectsOn(st.effectsOff), 'lobby-effects-off', (on) => st.onEffectsOff?.(effectsOffFromSwitch(on)))] : []),
      ...(st.matchReset ? [matchResetBox(st.matchReset, (id, on) => st.onMatchReset?.(id, on))] : []),
      ...(st.feedback ? [feedbackButton(st.feedback, 'lobby-feedback')] : []),
      h('p', { class: 'lobby-note', text: `버전 ${opts.version} · 저장은 이 기기에만 있어요.` }),
    );
  }

  // ---------- 아래 메뉴 ----------
  const nav = h('nav', { class: 'lobby-nav', attrs: { 'aria-label': '로비 메뉴', 'data-testid': 'lobby-nav' } });
  const panels: Record<LobbyTab, HTMLElement> = { shop: shopPanel, heroes: heroesPanel, battle: battlePanel, codex: codexPanel, locked: lockedPanel };

  function navIcon(item: (typeof NAV)[LobbyTab], locked: boolean): HTMLElement {
    // ART-2 힉스필드 그림이 기준, 못 읽으면 PR-B 벡터(createIcon의 대체 주소)
    const image = createIcon(item.icon, { art: item.art });
    const wrapper = h('span', { class: `lobby-nav-icon${locked ? ' is-locked' : ''}`, attrs: { 'aria-hidden': 'true' } }, image);
    if (locked) wrapper.append(h('span', { class: 'lobby-nav-lock', text: '🔒' }));
    image.addEventListener('load', () => wrapper.classList.add('is-loaded'));
    image.addEventListener('error', () => wrapper.classList.remove('is-loaded'));
    return wrapper;
  }

  function renderNav(): void {
    const s = progress.state;
    const counts: Record<LobbyTab, number> = {
      shop: 0,
      heroes: heroesReady(s, pd, data),
      battle: waveRoad(s, pd).ready + claimableQuests(s, pd, progress.today()) + recruitReady(s, pd),
      codex: codexReady(s, pd, data),
      locked: 0,
    };
    const campaignOpen = pd.modes[0] ? modeUnlocked(s, pd.modes[0]) : false;
    nav.replaceChildren(
      ...LOBBY_TABS.map((id) => {
        const item = NAV[id];
        // 캠페인 탭: 잠겨 있으면 회색 그림·자물쇠(.is-locked) · 그림을 못 읽으면 PR-B 벡터 그림
        const locked = id === 'locked' && !campaignOpen;
        return h(
          'button',
          {
            class: `lobby-nav-btn${tab === id ? ' is-on' : ''}${id === 'battle' ? ' is-main' : ''}${locked ? ' is-locked' : ''}`,
            attrs: { type: 'button', 'data-tab': id, 'aria-current': tab === id ? 'page' : 'false', 'aria-label': `${item.label}${locked ? ' · 잠김' : ''}${counts[id] > 0 ? ` · 받을 항목 ${counts[id]}개` : ''}` },
            on: { click: () => select(id) },
          },
          navIcon(item, locked),
          h('span', { class: 'lobby-nav-label', text: item.label }),
          badge(counts[id]),
        );
      }),
    );
  }

  function renderPanel(): void {
    // 피드백 #61: 해방·레벨업 등으로 같은 탭을 다시 그리면 새 스크롤 상자가 맨 위에서 시작했다 → 위치를 그대로 옮긴다
    // (탭을 바꿀 때는 select()가 맨 위로)
    const scrollTop = panels[tab].querySelector<HTMLElement>('.lobby-scroll')?.scrollTop ?? 0;
    if (tab === 'battle') {
      renderRoad();
      renderSide();
    } else if (tab === 'heroes') renderHeroes();
    else if (tab === 'shop') renderShop();
    else if (tab === 'codex') renderCodex();
    else renderLocked();
    const box = panels[tab].querySelector<HTMLElement>('.lobby-scroll');
    if (box && scrollTop > 0) box.scrollTop = scrollTop;
  }

  const body = h('main', { class: 'lobby-body' }, ...LOBBY_TABS.map((id) => panels[id]));
  const el = h(
    'div',
    {
      class: `rtd-v2 screen lobby-screen lobby-v2 title-screen${opts.keyArt ? ' has-keyart' : ''}`,
      attrs: { style: `--lobby-backdrop:url("${assetUrl('assets/ui/v2/lobby/camp.svg')}")`, 'data-screen': 'title', 'data-lobby': '1', 'data-keyart': opts.keyArt ? '1' : '0', 'data-tab': tab },
    },
    top,
    toolbar,
    body,
    h('div', { class: 'title-version lobby-version', text: opts.version }),
    nav,
    confirmNew,
    recordsDialog,
    grantDlg.dialog,
    detailDlg.dialog,
    relicDlg.dialog,
    exploreDlg.dialog,
    questDlg.dialog,
    recruitDlg.dialog,
    settingsDlg?.dialog ?? null,
    menuDlg.dialog,
    growthHelp.el,
    // 설정 창 위에 여는 창 → 문서 순서도 맨 끝 (nativeBack이 마지막 열린 창부터 닫는다)
    opts.settings?.feedback?.el ?? null,
  );

  function renderAll(): void {
    renderTop();
    renderNav();
    renderPanel();
    for (const id of LOBBY_TABS) panels[id].hidden = id !== tab;
    el.dataset.tab = tab;
    if (detailDlg.dialog.open) renderDetail();
    relicUi.render();
    exploreUi.render();
    if (questDlg.dialog.open) renderQuests();
    if (recruitDlg.dialog.open) renderRecruit();
  }

  function select(next: LobbyTab): void {
    if (tab === next) return;
    tab = next;
    renderAll();
    panels[next].querySelector<HTMLElement>('.lobby-scroll')?.scrollTo?.({ top: 0 });
  }

  const unsubscribe = progress.subscribe(renderAll);
  renderAll();

  return {
    el,
    tab: () => tab,
    select,
    back() {
      if (tab !== 'battle') {
        select('battle');
        return true;
      }
      return false;
    },
    destroy() {
      unsubscribe();
      unsubscribeUpdate?.();
      growthHelp.destroy();
    },
  };
}
