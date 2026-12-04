# 개인 PC 로컬 협업 환경 (VS Code + Claude Code + Codex)

개인 Windows PC의 VS Code 하나에 Claude Code(왼쪽)와 Codex(오른쪽)를 띄우고, `AGENTS.md`의 절차대로 일한다.
회사 PC는 VS Code 확장을 설치할 수 없으므로 이 구성은 **개인 PC 전용**이다.

## 1. 한 번만 하는 설치

1. 설치: VS Code(1.94 이상), Git for Windows, Node.js 22.12 이상(`package.json`의 engines).
2. VS Code 확장 2개: **Claude Code for VS Code**(게시자 Anthropic), **Codex**(게시자 OpenAI).
3. 로그인: Claude Code는 Claude 계정(유료 구독), Codex는 ChatGPT 계정. 둘 다 API 키가 필요 없다.
4. API 키 환경변수 확인 — **VS Code 터미널(PowerShell)에 붙여넣기**:

   ```powershell
   $env:ANTHROPIC_API_KEY
   ```

   아무것도 나오지 않으면 정상이다. 값이 나오면 구독 대신 API 요금이 청구되므로 아래 명령으로 지우고 VS Code를 다시 연다.

   ```powershell
   [Environment]::SetEnvironmentVariable('ANTHROPIC_API_KEY', $null, 'User')
   ```

## 2. 저장소 받기 — VS Code 터미널(PowerShell)에 붙여넣기

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\dev" | Out-Null
cd "$env:USERPROFILE\dev"
git clone https://github.com/qkqh6898-woohak/Random-TD.git
cd Random-TD
npm ci
code .
```

## 3. 창 배치

- Claude Code 패널을 왼쪽 사이드바로, Codex 패널을 오른쪽 사이드바로 둔다(패널 제목을 끌어 옮긴다).
- Codex 작업 모드는 **Agent**로 둔다. **Full Access는 쓰지 않는다.**
- Claude Code는 계획을 먼저 보여 주는 계획 모드(`/plan`)를 쓰면 승인 절차와 잘 맞는다.

## 4. 작업 하나 진행하기 (순차 모드)

1. 작업 시작 — 터미널(PowerShell)에 붙여넣기:

   ```powershell
   powershell -ExecutionPolicy Bypass -File docs\ai-collab\new-task.ps1 -Name boss-wave
   ```

   `feat/boss-wave` 브랜치와 `docs/tasks/boss-wave/` 문서 4개가 생긴다. 처음 쓰기 담당은 Claude다.

2. 계획 — Claude Code 패널에 붙여넣기:

   ```
   AGENTS.md를 따라. docs/tasks/boss-wave/의 research.md와 plan.md를 채워. 코드는 쓰지 마.
   ```

3. 사용자가 plan을 읽고 「승인」 → Claude가 구현하면 쓰기 담당은 그대로, Codex(디자인)가 구현하면 쓰기 담당을 Codex로 바꿔 커밋한다.

4. 구현 — 쓰기 담당 패널에 붙여넣기:

   ```
   AGENTS.md를 따라. docs/tasks/boss-wave/plan.md 범위 안에서만 구현해. 정지 조건이면 멈추고 보고해.
   시험을 실제로 실행하고 결과를 gate-report.md에 적어. 끝나면 커밋하고 쓰기 담당을 상대로 바꿔.
   ```

5. 검수 — 반대쪽 패널에 붙여넣기:

   ```
   AGENTS.md를 따라. main 대비 이 브랜치 변경을 검수해서 docs/tasks/boss-wave/review.md에 적어. 코드는 고치지 마.
   ```

6. 차단 이슈가 없으면 브랜치를 푸시하고 PR을 만든다. **`main` 병합은 사용자의 「병합 승인」 후에만.**
7. `docs/ai-collab/worklog.md`에 한 줄 추가.

## 5. 병렬 모드

다른 작업을 동시에 하거나 해결사를 따로 투입할 때:

```powershell
powershell -ExecutionPolicy Bypass -File docs\ai-collab\new-task.ps1 -Name title-fix -Worktree
code "..\Random-TD-title-fix"
```

끝나면 `git worktree remove "..\Random-TD-title-fix"`로 정리한다. 같은 파일을 건드리는 작업은 병렬로 하지 않는다.

## 6. 첫 실행 확인 (이 키트의 합격 기준)

- [ ] Claude Code에 「이 저장소의 협업 규칙 요약해줘」 → `AGENTS.md` 1~7장 내용을 답한다
- [ ] Codex에 같은 질문 → 같은 내용을 답한다
- [ ] 4장 1번 명령으로 `feat/test-task` 브랜치와 `docs/tasks/test-task/`가 생긴다 (확인 뒤 `git switch main`, `git branch -D feat/test-task`, `Remove-Item -Recurse docs\tasks\test-task`로 정리)
- [ ] 문서 한 줄 수정 작업을 4장 순서대로 끝까지 돌리고 worklog에 한 줄 남긴다
