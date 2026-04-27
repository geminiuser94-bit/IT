# 증권감사 일일 뉴스 브리핑

한국 증권사 내부감사팀을 위한 뉴스 수집·분류·HTML 이메일 발송 저장소입니다.

운영 구조는 **Codex Desktop이 WebSearch로 수집·정제·분류·HTML 생성·push**하고, **GitHub Actions는 push된 HTML을 이메일로 발송만** 하도록 분리합니다.

---

## 시스템 구조

```text
Codex Desktop / WebSearch                      GitHub Actions
━━━━━━━━━━━━━━━━━━━━━━━━━                      ━━━━━━━━━━━━━━
STEP 1  날짜 윈도우 계산
STEP 2  npm run plan으로 정책 버전·검색 매트릭스 확인
STEP 3  WebSearch 수집 및 역검색 검증
STEP 4  articles.json + classified.json 저장
STEP 5  npm run build:email
STEP 6  npm run validate && npm test
STEP 7  npm run publish
           │
           └──── push 트리거 ────────→  send.yml
                                        ├─ npm ci
                                        ├─ npm run validate
                                        └─ node send_email.js
```

GitHub Actions는 뉴스 크롤링을 하지 않습니다. `preview_email.html`, `articles.json`, `classified.json`이 GitHub API로 publish되면 검증 후 SMTP 발송만 수행합니다.

---

## 핵심 운영 규칙

- 정상 일일 보고 윈도우는 KST 전일 `00:00:00+09:00` 이상, 당일 `00:00:00+09:00` 미만입니다.
- 테스트 실행은 `articles.json.meta.reportDate`, `windowStart`, `windowEnd`, `dateRange`에 테스트 기간을 명확히 기록합니다.
- 기사 발행시각을 확인할 수 없으면 제외합니다.
- 윈도우 밖 기사는 중요해 보여도 제외합니다.
- `link`는 원 언론사/기사의 실제 URL이어야 합니다.
- 금지 URL: `news.google.com`, `news.google.com/rss`, `/rss/articles/`, `oc=5` 등 Google News/RSS/redirect-only 링크.
- `collect.js`, `resolve_urls.py`, `node send_email.js`는 Codex/Claude 수집 환경에서 실행하지 않습니다.
- `articles.json.meta.policyVersion`은 `2026-04-27-broad-discovery-v1`이어야 하며 검증에서 강제합니다.

자세한 실행 프롬프트는 [daily-audit.md](./daily-audit.md)와 [CODEX_DAILY_BRIEFING.md](./CODEX_DAILY_BRIEFING.md)를 기준으로 합니다.

---

## 검색 커버리지

좁은 키워드만 쓰면 광고·캡티브·내부감사·소비자보호·전산장애성 민원이 빠집니다. 따라서 매 실행마다 다음 순서로 검색합니다.

1. Discovery sweep
   - `증권 금감원 최근`
   - `금감원 증권사 최근`
   - `금감원 금융투자 최근`
   - `증권사 경영유의 금감원 최근`
   - `금융투자회사 광고 금감원 최근`
   - `증권사 내부감사 감사위원 내부통제 최근`
2. 6개 Base query + 6개 Expansion query
   - 제재·검사
   - 수사·사법처리
   - 내부통제·광고·판매
   - 건전성·발행어음·IMA·PF
   - IT·정보보호·MTS/HTS 장애
   - 법규·제도·고시·모범규준

고신호 후보를 발견하면 기사 고유 문구에 `금감원`, `증권사`를 붙여 역검색하고, 가장 상세한 원문 기사 URL 1건만 남깁니다.
수집 결과가 0건이면 `npm run plan`의 `dateSpecificFallback` 쿼리를 모두 실행한 뒤에만 빈 브리핑으로 확정합니다.

---

## 파일 구조

| 파일 | 역할 |
|------|------|
| `daily-audit.md` | 운영용 실행 프롬프트 |
| `CODEX_DAILY_BRIEFING.md` | Codex용 실행 런북 |
| `briefing_policy.json` | Discovery sweep, Base/Expansion, 커버리지 가드레일 정책 |
| `prepare_briefing_run.js` | KST 날짜 윈도우와 검색 계획을 출력하는 프리플라이트 |
| `articles.json` | 날짜 필터 통과 기사 전체와 실제 기사 URL |
| `classified.json` | 6개 카테고리 분류 결과와 감사 포인트 요약 |
| `build_email.js` | `articles.json` + `classified.json`을 `preview_email.html`로 생성 |
| `validate_outputs.js` | JSON, 날짜, URL, HTML 링크 검증 |
| `lib/audit_briefing.js` | 공통 검증·HTML 보조 함수 |
| `publish_outputs.js` | 산출물 3개를 GitHub API로 한 커밋에 반영 |
| `send_email.js` | GitHub Actions에서만 실행하는 SMTP 발송 스크립트 |
| `.github/workflows/send.yml` | push/manual 발송 워크플로 |
| `collect.js` | 레거시 RSS 수집 스크립트. 운영 수집에는 사용하지 않음 |

---

## 분류 카테고리

| 카테고리 | 주제 | 예시 |
|----------|------|------|
| CAT1 | 제재·행정처분 | 과징금, 과태료, 경영유의, 현장검사, 테마검사 |
| CAT2 | 수사·사법처리 | 시세조종, 내부자거래, 횡령·배임, 판결 |
| CAT3 | 내부통제·컴플라이언스 | 불완전판매, 광고심사, 소비자보호, 내부감사, 지배구조 |
| CAT4 | 건전성·리스크 | NCR, PF, 발행어음, IMA, 유동성, 단기자금 |
| CAT5 | IT·정보보호 | 전산장애, MTS/HTS 오류, 해킹, 개인정보 유출, 망분리 |
| CAT6 | 법규·제도 변경 | 자본시장법, 금융투자업규정, 고시, 지침, 제재 절차 개편 |

각 카테고리 최대 7건, 같은 기사는 하나의 카테고리에만 배치합니다.

---

## 검증

```bash
npm run plan
npm run build:email
npm run validate
npm test
npm run publish -- --dry-run
```

`build_email.js`와 `validate_outputs.js`는 `articles.json` 및 `preview_email.html` 안에 Google News/RSS URL이 남아 있으면 실패합니다.

---

## GitHub Actions

워크플로는 다음 경우 실행됩니다.

- `main` 브랜치에 `preview_email.html`, `articles.json`, `classified.json` 또는 관련 스크립트가 push될 때
- GitHub Actions 화면에서 `Run workflow`를 수동 실행할 때

일일 산출물 발행은 로컬 git 명령 대신 아래 명령을 사용합니다.

```bash
npm run publish -- --message "daily briefing YYYY-MM-DD"
```

이 명령은 `gh auth token` 또는 `GH_TOKEN`을 사용해 GitHub API로 세 산출물을 한 커밋에 업데이트합니다.
Codex 자동화 환경에서 GitHub CLI 키링을 읽지 못하면, 커밋되지 않는 `.env` 파일이나 시스템 환경변수에 `GH_TOKEN`을 설정합니다.
인증이 없거나 만료되어 publish가 실패하면 자동화는 중단해야 합니다. 일일 산출물 발행에서는 raw `git add`, `git commit`, `git push`를 fallback으로 사용하지 않습니다.
기존 `gh auth login` 토큰을 `.env`에 안전하게 복사하려면 `npm run setup:publish-token`을 한 번 실행합니다. 토큰 값은 출력하지 않고 `.env`는 gitignore됩니다.

필요한 Secrets:

| Secret | 설명 |
|--------|------|
| `GMAIL_USER` | 발송용 Gmail 주소 |
| `GMAIL_APP_PASSWORD` | Gmail 앱 비밀번호 |
| `RECIPIENT` | 수신자 이메일. 쉼표 구분 가능 |
