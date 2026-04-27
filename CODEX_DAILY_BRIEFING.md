# Codex Daily Briefing Runbook

## Hard Rules

- Run on the repository `main` branch only.
- Do not run `send_email.js` locally. GitHub Actions sends email after push.
- Do not run `collect.js` or `resolve_urls.py`. The legacy RSS path is disabled.
- Start every run with `npm run plan`. Use the printed `meta`, `discoverySweep`, `queryGroups`, and `policyVersion` as the source of truth.
- The normal report window is KST previous calendar day, `00:00:00+09:00` inclusive to next day `00:00:00+09:00` exclusive.
- For explicit test runs, set `reportDate` and `dateRange` to show the test window clearly.
- AI may remove noise, merge same-event duplicates, classify, and write audit summaries.
- AI must not override date filtering. Articles outside the window are excluded.
- Use only real publisher article URLs. Exclude Google News/RSS/redirect-only/tracking URLs.

## Search Queries

First run the broad discovery sweep, then run the six base queries and six matching expansion queries. The sweep is mandatory because audit-relevant items often use terms like `광고`, `캡티브`, `경영유의`, `감사위원`, or `영업점` rather than the narrower base query terms.

Discovery sweep:

- `증권 금감원 최근`
- `금감원 증권사 최근`
- `금감원 금융투자 최근`
- `증권사 경영유의 금감원 최근`
- `금융투자회사 광고 금감원 최근`
- `증권사 내부감사 감사위원 내부통제 최근`

Base and expansion matrix:

- Base 1: `증권사 제재 과징금 검사 처분 최근`
- Expansion 1: `금감원 금융위 증권사 경영유의 현장검사 테마검사 최근`
- Base 2: `증권사 기소 횡령 시세조종 불공정거래 최근`
- Expansion 2: `검찰 경찰 증권사 임직원 횡령 배임 미공개정보 이용 최근`
- Base 3: `증권사 불완전판매 내부통제 AML KYC 최근`
- Expansion 3: `증권사 광고심사 ETF 과장광고 캡티브 영업점 상품판매 최근`
- Base 4: `증권사 NCR 건전성 PF 유동성 부실 최근`
- Expansion 4: `종합금융투자사업자 발행어음 IMA 해외 사모대출 PF 유동성 리스크 최근`
- Base 5: `증권사 전산장애 개인정보 유출 보안 최근`
- Expansion 5: `증권사 MTS HTS 장애 전산오류 해킹 망분리 개인정보보호 최근`
- Base 6: `자본시장법 개정 금감원 고시 지침 최근`
- Expansion 6: `금융투자업규정 자본시장법 시행령 입법예고 광고규정 모범규준 최근`

Coverage guardrails:

- Include audit-relevant `광고`, `핀플루언서`, `홍보성 보도자료`, `ETF`, `ELW`, `커버드콜`, `월배당`, `이익보장`, `미실현 수익률` items even if they do not mention 불완전판매.
- Include `캡티브`, `회사채 수요예측`, `가수요`, `자격 미달`, `손익 조정`, `경영유의` items even if they do not mention 내부통제.
- Include `내부감사`, `감사위원`, `상임감사`, `감사본부`, `준법감시`, `소비자보호`, `내부통제위원회` items when they involve a securities firm or financial investment company.
- Include `영업점`, `지점`, `거점점포`, `상품판매 프로세스`, `판매자료`, `녹취`, `설명의무` items when the article describes inspection, enforcement, or sales-conduct risk.
- When a high-signal item is found, reverse-search its distinctive phrase plus `금감원` and `증권사` to find the best original publisher URL and same-event duplicates.
- If the result set is 0 after the sweep and query matrix, run every `dateSpecificFallback` query printed by `npm run plan`. Do not finalize a 0-item briefing before those date-specific checks are complete.
- Before finalizing, list all excluded candidates with a one-line exclusion reason in the work log. Exclude only for clear reasons: outside window, no verifiable published time, duplicate same-event article, not audit relevant, or no real publisher URL.

## Output Shape

`articles.json`:

```json
{
  "meta": {
    "reportDate": "2026-04-26",
    "windowStart": "2026-04-25T15:00:00.000Z",
    "windowEnd": "2026-04-26T15:00:00.000Z",
    "timezone": "Asia/Seoul",
    "policyVersion": "2026-04-27-broad-discovery-v1",
    "dateRange": "2026-04-26 00:00 ~ 2026-04-27 00:00 KST",
    "generatedAt": "2026-04-27T00:00:00.000Z"
  },
  "articles": [
    {
      "idx": 0,
      "title": "기사 제목",
      "source": "매체명",
      "link": "https://publisher.example/news/123",
      "pubDate": "2026-04-26T03:00:00.000Z"
    }
  ]
}
```

`classified.json`:

```json
{
  "meta": {
    "reportDate": "2026-04-26",
    "windowStart": "2026-04-25T15:00:00.000Z",
    "windowEnd": "2026-04-26T15:00:00.000Z",
    "timezone": "Asia/Seoul",
    "policyVersion": "2026-04-27-broad-discovery-v1"
  },
  "categories": {
    "CAT1": [{"idx": 0, "summary": "감사팀 실무 포인트 한 줄 요약"}],
    "CAT2": [],
    "CAT3": [],
    "CAT4": [],
    "CAT5": [],
    "CAT6": []
  }
}
```

## Final Checks

Run:

```bash
npm run plan
npm run build:email
npm run validate
npm test
npm run publish -- --dry-run
```

For a real daily delivery, publish the three generated output files with:

```bash
npm run publish -- --message "daily briefing YYYY-MM-DD"
```

`npm run publish` uses the GitHub API to update `articles.json`, `classified.json`, and `preview_email.html` in one commit. It avoids local `.git/index.lock` and credential-helper failures from `git add`, `git commit`, and `git push`.
If `npm run publish -- --dry-run` or the real publish command fails because GitHub auth is missing or invalid, stop and report the auth failure. Do not use raw git commands as a fallback for daily output publishing.
If GitHub CLI auth works interactively but the automation cannot read it, run `npm run setup:publish-token` once. It copies the existing `gh auth token` into the untracked `.env` without printing the token.
