# V2 마무리 — 남은 창 5개를 V2 팝업으로 (plan)

단계: **전체 절차**(파일 3개 이상). 사용자 "승인" 받음(2026-12-15) — 1번, 이어서 B(업데이트 표시)·C(오래된 초안 PR 닫기)도 "승인", "병합승인"(2026-12-15).

## 할 일
1. 공용 V2 팝업 클래스 `rtd-popup-v2` 만들기 — `detailsV2.css`의 팝업 규칙을 `.lobby-v2` 밖에서도 쓰게 새 CSS로 옮겨 담음. 로비 팝업 규칙은 건드리지 않음.
2. 창 5개에 `rtd-v2 rtd-popup-v2` + 머리줄(제목·닫기) 구조 적용, 버튼은 기존 `btn btn-primary` → V2 노랑/남색.
3. 업데이트 창: 진행 막대를 PR-B 진행바(노란 사선)로, 바뀐 점 목록을 종이 위 진한 글자로.
4. E2E `e2e/dialogs-v2.spec.ts` 새로: 5개 창 × 320·412px에서 머리줄·버튼 44px·글자 대비 4.5:1·화면 안.
5. 스크린샷 `docs/screens/V2-dialogs-*.png`, PROGRESS에 기록.

## 바꿀 파일
| 파일 | 변경 |
|---|---|
| `src/ui/design-system/popupV2.css` (새) | 공용 팝업 모양 |
| `src/ui/screens/UpdateDialog.ts` | 클래스·머리줄·진행바 |
| `src/ui/screens/BattleRecordsDialog.ts` | 클래스·머리줄 |
| `src/ui/screens/FeedbackDialog.ts` | 클래스·머리줄 |
| `src/ui/screens/GradeGuideDialog.ts` | 클래스·머리줄 |
| `src/ui/lobby/Lobby.ts` | 새 게임 확인 창 클래스만 |
| `e2e/dialogs-v2.spec.ts` (새), `docs/PROGRESS.md` | 시험·기록 |

## 위험 요소
- 옛 `.title-dialog` 규칙과 겹쳐 모양이 섞일 수 있음 → 새 클래스 특정도를 높이고 옛 규칙은 지우지 않음.
- 전투 중 창은 `.battle-v2` 아래라 버튼 굵기 규칙(v0.1.21 `:where`)과 부딪힐 수 있음 → 전투 일시정지에서 캡처로 확인.
- `update.spec`·`feedback.spec`이 글자·구조를 읽음 → testid·문구 그대로.
- 완료 조건: `npm test`·`npm run check`·`npm run build` + 관련 E2E(update·feedback·fb24·a1·fb62·m1·gi + 새 스펙). 화면 구조 대개편이 아니므로 **작은 묶음** 기준.

## 사용자가 정할 것
- **A. 이 계획대로 진행** → "승인"
- **B. 업데이트 표시 추가 여부**: [나중에] 뒤에도 로비 버전 글자 옆에 '새 버전' 점을 두고 누르면 창을 다시 열기(파일 1~2개 추가). 넣을지 말지.
- **C. 오래된 초안 PR #74·#77·#78·#80·#81 닫기**(이미 v0.1.21에 들어감).
