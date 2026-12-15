# V2 마무리 — 옛 모양으로 남은 창 5개 (research)

기준: main `5a75d70` (v0.1.23 이후 문서·CI만 바뀜). 앱 코드는 읽기만 했다.

## 지금 상태
- V2.0 리디자인 B~G는 **v0.1.21에 main으로 통합·배포**, v0.1.22에서 화면 고침까지 끝났다(PROGRESS `v0.1.21`·`v0.1.22` 절).
- 그래서 열린 초안 PR #74·#77·#78·#80·#81(Codex PR-C~G)은 **이미 main에 들어간 내용**이다. 닫아도 잃는 코드가 없다.
- 사용자 처음 목록(로딩·대기·캐릭터·등급 색·설정 위치·재화·버튼 아이콘·인게임) 중 **'업데이트 표시'만 V2로 바뀌지 않았다.**

## 옛 금테 어두운 모양(`styles.css`·`theme.css`의 `.title-dialog`)으로 남은 창
| 창 | 파일 | 뜨는 곳 | 관련 E2E |
|---|---|---|---|
| 새 버전 업데이트 | `src/ui/screens/UpdateDialog.ts` | 로비 위 (UI 루트) | `update.spec` |
| 전투 기록 | `src/ui/screens/BattleRecordsDialog.ts` | 로비 메뉴 [기록] | `a1.spec` |
| 피드백 보내기 | `src/ui/screens/FeedbackDialog.ts` | 로비·일시정지 | `feedback.spec`·`fb24.spec` |
| 등급 설명 | `src/ui/screens/GradeGuideDialog.ts` | 전투 일시정지 | (gi·fb 계열 확인 필요) |
| 새 게임 확인 | `src/ui/lobby/Lobby.ts:308` | 로비 [새 게임] | `fb62`·`m1` 계열 |

- V2 팝업 모양(나무 머리줄 + 크림 종이 + 노랑/남색 버튼)은 `detailsV2.css`의 `.lobby-v2 .lobby-popup-v2` 규칙에만 있다. **`.lobby-v2` 안에서만** 적용되므로 UI 루트(업데이트 창)·전투(등급 설명)에는 쓸 수 없다.
- 토큰(`--rtd-wood`·`--rtd-paper` 등)은 `.rtd-v2, .battle-v2`에 있어 창에 `rtd-v2`만 붙이면 쓸 수 있다.
- 업데이트 창은 [나중에]를 누르면 **이번 실행에서 다시 볼 방법이 없다**(새 버전 표시 없음).

## 깨면 안 되는 것
- testid 전부(`update-*`·`records-*`·`feedback-*`·`new-game-*`), `<dialog>`의 초점·Esc·안드로이드 뒤로 가기(`nativeBack`).
- 업데이트 상태 흐름(`UpdateService`·`updateModel`)과 자바 다리 — 모양만 바꾼다.
- sim·저장·데이터·SIM_VERSION 변경 없음 → 진행 중 판 그대로 이어 함.

## 미실행
- 의존성 설치(`npm ci`)·빌드·시험·실제 화면 캡처는 이번에 돌리지 않았다(조사는 코드 읽기). 옛 모양 확인은 `docs/screens/U1-update-dialog.png`와 CSS로 했다.
