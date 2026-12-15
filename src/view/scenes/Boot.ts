/**
 * Boot 장면: 타이틀 배경과 대기 동작하는 타워들을 그리고, 그 위에 DOM 타이틀 화면을 띄운다.
 * [시작] → Game 장면 (무한 모드, 순환의 정원). ?debug=1 이면 [캠페인 1] → 테마 1 사거리 미로.
 * 타이틀 타워는 캐릭터 다양화 그림(art/characters, 캐릭터별 대기 동작)으로 그린다. 외형 데이터가 없으면 예전 chibi 그림.
 * 바깥 그림 매니페스트(public/assets/characters/manifest.json)도 여기서 읽어 둔다 (없거나 비면 절차 그림 그대로).
 * HF-2: 힉스필드 타이틀 그림(키 아트 1~2 중 무작위)도 여기서 받는다. 받았으면 그것을 꽉 차게 깔고 절차 배경·캐릭터는 그리지 않는다.
 * A-1: 자동 저장된 판이 있으면 [▶ 이어 하기]로 그 판을 되살려 Game 장면에 넘긴다. [📜 기록] = 전투 기록 (일반 무한 판).
 * G-3: DOM 화면은 타이틀 대신 **로비**(src/ui/lobby/Lobby.ts — 웨이브 길·빠른 시작·영웅 수집·상점·도감). 타이틀 그림은 그 뒤에 그대로.
 * U-1: 안드로이드 앱이면 타이틀이 보일 때 업데이트를 한 번 확인한다 (이번 실행에서 처음 한 번, 새 버전이면 타이틀 위 창).
 */
import Phaser from 'phaser';
import { GRADE_COLORS } from '../../art/palette';
import { createChibi, type ChibiProp } from '../../art/chibi';
import { TitleCharacter } from '../../art/characters/title';
import { queueExternalCharacterArt } from '../../art/characters/phaserArt';
import { createTitleScreen } from '../../ui/screens/TitleScreen';
import { createLobbyScreen, type LobbyView } from '../../ui/lobby/Lobby';
import { towerLook } from '../../art/characters/looks';
import { towerPortraitKey } from '../../art/characters/phaserArt';
import { externalArtKey, externalArtUrl } from '../../art/characters/external';
import { setSideBackground } from '../../ui/stage';
import { assetUrl } from '../../assets';
import { GAME_HEIGHT, GAME_WIDTH, SCENE_BOOT, SCENE_GAME } from '../config';
import { titleArtPath } from '../artBand';
import { drawTitleBackdrop } from '../render/TitleBackdrop';
import { drawTitleKeyArt, pickTitleArt, queueTitleArt, type TitleKeyArtView } from '../render/TitleKeyArt';
import type { GameContext } from '../context';
import type { MatchMode } from '../../sim/state';
import { randomSeed, type GameSceneData } from './Game';
import { formatStage } from '../../ui/hud/hudModel';
import { abandonedRunToast } from '../../ui/messages';
import { buildRecordsView } from '../../ui/screens/BattleRecordsDialog';
import { setBackHandler } from '../../ui/nativeBack';
import { baseFeedbackInfo, createSceneFeedback } from '../feedbackInfo';
import { effectsOff, saveEffectsOff } from '../effects';
import { MATCH_SETTING_GROUPS, type MatchSettingGroupId } from '../../meta/settings';
import { pendingVersion } from '../../update/updateModel';

interface TitleTower {
  towerId: string;
  prop: ChibiProp;
  x: number;
  y: number;
  stars: number;
  scale: number;
}

/** 타이틀에 세울 타워 (기본 덱 노말 타워 중 종족이 다른 셋). 색은 데이터에서 읽는다. */
const TITLE_TOWERS: TitleTower[] = [
  { towerId: 'archer', prop: 'bow', x: 230, y: 1385, stars: 1, scale: 1 },
  { towerId: 'miner', prop: 'pickaxe', x: 540, y: 1440, stars: 1, scale: 1.1 },
  { towerId: 'warrior', prop: 'sword', x: 850, y: 1385, stars: 1, scale: 1 },
];

export class BootScene extends Phaser.Scene {
  private titleChars: TitleCharacter[] = [];
  /** 이번에 고른 타이틀 그림 텍스처 키 (없으면 null) */
  private keyArtKey: string | null = null;
  /** 이번에 고른 타이틀 그림 번호 (무대 밖 띠 배경 주소용) */
  private keyArtN: number | null = null;
  private keyArtView: TitleKeyArtView | null = null;
  /** 로비 화면 (G-3) */
  private lobby: LobbyView | null = null;
  /** 영웅 초상 주소 (종류마다 한 번) */
  private portraits = new Map<string, string | null>();

  constructor(private readonly ctx: GameContext) {
    super({ key: SCENE_BOOT });
  }

  override update(time: number): void {
    for (const c of this.titleChars) c.update(time);
  }

  /** 바깥 그림(힉스필드)을 타이틀 전에 다 받아 둔다. 없거나 실패하면 절차 그림 그대로 */
  preload(): void {
    queueExternalCharacterArt(this);
    // 타이틀 그림: 켤 때마다 하나 (화면 전용 무작위). 한 번 고르면 타이틀로 돌아와도 같은 그림
    if (this.keyArtKey === null) {
      const n = pickTitleArt(this.ctx.data.game.art.titleArts, Math.random());
      if (n !== null) {
        this.keyArtKey = queueTitleArt(this, n);
        this.keyArtN = n;
      }
    }
    const label = this.add
      .text(this.scale.width / 2, this.scale.height / 2, '', { fontFamily: '-apple-system, "Noto Sans KR", "Malgun Gothic", sans-serif', fontSize: '44px', color: '#f7f3e9' })
      .setOrigin(0.5);
    const onProgress = (p: number): void => {
      label.setText(`그림 불러오는 중 ${Math.round(p * 100)}%`);
      this.game.events.emit('rtd:loading-progress', p);
    };
    this.load.on(Phaser.Loader.Events.PROGRESS, onProgress);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      this.load.off(Phaser.Loader.Events.PROGRESS, onProgress);
      label.destroy();
    });
  }

  create(): void {
    const { data } = this.ctx;
    const kingdom = data.towers.factions.kingdom?.color ?? '#2E5AAC';
    // 타이틀 그림이 있으면 그것만 (절차 배경·캐릭터는 숨김), 없으면 예전 절차 타이틀
    // V2 로비(PR-D~F)는 모든 탭이 불투명한 배경으로 캔버스를 다 덮는다 → 캔버스 타이틀(그림·절차 배경·캐릭터)은 그리지 않는다
    // (보이지 않는 그림을 매 프레임 그리지 않게, V2-R21). 그림 파일은 넓은 화면 양옆 배경(--side-bg)에 그대로 쓴다.
    const lobbyCovers = !!this.ctx.progress;
    const keyArtReady = this.keyArtKey !== null && this.textures.exists(this.keyArtKey);
    this.keyArtView = keyArtReady && !lobbyCovers ? drawTitleKeyArt(this, this.keyArtKey!) : null;
    const keyArt = lobbyCovers ? keyArtReady : this.keyArtView !== null;
    if (!keyArt && !lobbyCovers) drawTitleBackdrop(this, { kingdomColor: kingdom });
    setSideBackground(keyArt && this.keyArtN !== null ? assetUrl(titleArtPath(this.keyArtN)) : null);

    const towers = new Map(data.towers.towers.map((t) => [t.id, t]));
    this.titleChars = [];
    if (!keyArt && !lobbyCovers) TITLE_TOWERS.forEach((tt, i) => {
      const t = towers.get(tt.towerId) ?? data.towers.towers[i];
      if (!t) return;
      const titled = TitleCharacter.create(this, t.id, tt.x, tt.y, tt.scale, [0.13, 0.57, 0.81][i] ?? 0.3);
      if (titled) {
        this.titleChars.push(titled);
        return;
      }
      const factionColor = data.towers.factions[t.faction]?.color ?? '#888888';
      createChibi(this, tt.x, tt.y, {
        bodyColor: factionColor,
        pedestalColor: GRADE_COLORS[t.grade],
        prop: tt.prop,
        stars: tt.stars,
        scale: tt.scale,
        idleDelay: [0, 420, 210][i] ?? 0,
      });
    });

    this.layoutCamera();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this);
    this.cameras.main.fadeIn(250, 13, 18, 32);

    this.ctx.ui.clear('hud');
    // 이어 할 판 (맞지 않는 저장은 MatchSaves가 버린다)
    const saved = this.ctx.saves.read();
    const record = this.ctx.records.read();
    const progress = this.ctx.progress;
    if (progress) {
      const audio = this.ctx.audio;
      const update = this.ctx.update;
      const lobby = createLobbyScreen({
        version: `v${this.ctx.version}`,
        // 앱 안 업데이트: [나중에]로 닫은 새 버전을 로비 메뉴에서 다시 연다 (다리가 없는 브라우저는 표시 없음)
        update: update
          ? {
              pending: () => pendingVersion(update.state),
              subscribe: (fn) => update.subscribe(() => fn()),
              open: () => update.reopen(),
            }
          : undefined,
        data: this.ctx.data,
        progress,
        keyArt,
        debug: this.ctx.debug,
        onStart: (speed) => this.startGame('infinite', speed),
        onCampaign: () => this.startGame('campaign'),
        saved: saved
          ? {
              stage: formatStage(saved.match.state),
              dev: saved.dev,
              onResume: () => this.toGame({ seed: saved.match.world.seed, saved }),
            }
          : undefined,
        records: buildRecordsView(record, this.ctx.data.enemies.bosses, this.ctx.data.enemies.challenges),
        settings: {
          effectVolume: audio.volume,
          onEffectVolume: (v) => {
            audio.volume = v;
          },
          onPreviewAudio: () => {
            audio.unlock();
            audio.play('merge');
          },
          screenShake: this.ctx.screenShake.enabled,
          onScreenShake: (on) => {
            this.ctx.screenShake.enabled = on;
          },
          tapMerge: this.ctx.settings.get().tapMerge,
          onTapMerge: (on) => this.ctx.settings.set('tapMerge', on),
          // 피드백 #75: ✨ 화려한 효과 (저장값 effectsOff — 스위치 켜짐 = 효과 보임, 결정 M) (일시정지 메뉴와 같은 계정 설정)
          effectsOff: effectsOff(),
          onEffectsOff: (off) => saveEffectsOff(this.ctx.settings, off),
          // 사용자 결정 R: 새 판을 시작하면 기본값으로 돌릴 판 안 스위치 묶음 (계정 취향, 기본 모두 체크 = 피드백 #62)
          matchReset: Object.fromEntries(MATCH_SETTING_GROUPS.map((g) => [g.id, this.ctx.settings.get()[g.flag]])) as Record<MatchSettingGroupId, boolean>,
          onMatchReset: (id, on) => {
            const g = MATCH_SETTING_GROUPS.find((x) => x.id === id);
            if (g) this.ctx.settings.set(g.flag, on);
          },
          // FB-1: 로비에는 진행 중인 판이 없다 → 판 기록 없이 게임 정보만
          feedback: createSceneFeedback(this.ctx, () => ({ info: baseFeedbackInfo(this.ctx, '로비') }), false),
        },
        portraitOf: (id) => this.portraitOf(id),
        toast: (text, ms) => this.ctx.ui.toast(text, ms),
      });
      this.lobby = lobby;
      this.ctx.ui.show('screen', lobby);
    } else {
      // 판 밖 성장 저장소가 없는 문맥(예전 테스트 등): 예전 타이틀
      this.ctx.ui.show(
        'screen',
        createTitleScreen({
          version: `v${this.ctx.version}`,
          keyArt,
          onStart: () => this.startGame('infinite'),
          onCampaign: this.ctx.debug ? () => this.startGame('campaign') : undefined,
          saved: saved
            ? {
                stage: formatStage(saved.match.state),
                dev: saved.dev,
                onResume: () => this.toGame({ seed: saved.match.world.seed, saved }),
              }
            : undefined,
          records: buildRecordsView(record, this.ctx.data.enemies.bosses, this.ctx.data.enemies.challenges),
        }),
      );
    }
    // 업데이트로 진행 중 판을 이어 할 수 없게 됐으면 한 번 알린다 (예전엔 말없이 사라졌다 — B-2 통합 검토)
    if (!saved && (this.ctx.saves.discardedByUpdate || this.ctx.saves.lastAbandoned?.credited)) this.ctx.ui.toast(abandonedRunToast(this.ctx.saves.lastAbandoned), 4500);
    // 로비의 뒤로 가기: 열린 창(기록·새 게임 확인·영웅 상세·퀘스트 …)은 nativeBack이 닫고, 다른 탭이면 [전투] 탭으로,
    // 전투 탭이면 처리하지 않음 → 앱이 닫힌다 (G-3)
    setBackHandler(this.lobby ? () => this.lobby?.back() ?? false : null);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.emit('rtd:scene-loading');
      this.ctx.update?.setTitleVisible(false);
      this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this);
      this.lobby = null;
      this.ctx.ui.clear('screen');
      this.titleChars = [];
      this.keyArtView = null;
    });
    this.game.events.emit('rtd:title-ready');
    // 앱 안 업데이트 (U-1): 타이틀이 보임 → 이번 실행에서 처음이면 확인 (창은 타이틀에서만)
    this.ctx.update?.setTitleVisible(true);
  }

  /**
   * 로비 영웅 카드 초상 (G-3): 바깥 그림(WebP)이 있으면 그 주소(브라우저가 이미 받아 둔 파일), 없으면 절차 그림 텍스처를 한 장으로 구운 data URI.
   */
  private portraitOf(towerId: string): string | null {
    if (!this.portraits.has(towerId)) {
      let url: string | null = null;
      try {
        if (this.textures.exists(externalArtKey('tower', towerId, false))) url = assetUrl(externalArtUrl('tower', towerId, false));
        else {
          const look = towerLook(towerId);
          if (look) {
            const b64 = this.textures.getBase64(towerPortraitKey(this, look, false));
            url = typeof b64 === 'string' && b64.startsWith('data:') ? b64 : null;
          }
        }
      } catch {
        url = null;
      }
      this.portraits.set(towerId, url);
    }
    return this.portraits.get(towerId) ?? null;
  }

  /** 게임 크기가 바뀜 (T-3 가변 높이) */
  private onResize(): void {
    this.keyArtView?.resize();
    this.layoutCamera();
  }

  /**
   * 카메라: 타이틀 그림은 지금 크기를 직접 덮으므로 그대로. 절차 타이틀(1080×1920 기준으로 그린 그림)은
   * 높이가 더 길면 카메라를 확대해 덮는다 (양옆이 조금 잘림, 빈 띠 없음).
   */
  private layoutCamera(): void {
    const cam = this.cameras.main;
    const { width: w, height: h } = this.scale;
    cam.setSize(w, h);
    if (this.keyArtView) {
      cam.setZoom(1).setBounds(0, 0, w, h).setScroll(0, 0);
      return;
    }
    const zoom = Math.max(w / GAME_WIDTH, h / GAME_HEIGHT);
    cam.removeBounds();
    cam.setZoom(zoom).centerOn(GAME_WIDTH / 2, GAME_HEIGHT / 2);
  }

  private startGame(mode: MatchMode, initialSpeed = 1): void {
    const data: GameSceneData = { seed: this.ctx.seed ?? randomSeed(), mode, theme: 1, initialSpeed };
    this.toGame(data);
  }

  /** 전투 장면으로 (A-1b): 넘어가는 동안(Game 장면이 자기 처리기를 걸기 전)의 뒤로 가기는 삼킨다 — 앱이 닫히지 않게 */
  private toGame(data: GameSceneData): void {
    setBackHandler(() => true);
    this.scene.start(SCENE_GAME, data);
  }
}
