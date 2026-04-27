# 증권감사 일일 뉴스 브리핑

한국 증권사 내부감사팀을 위한 일일 뉴스를 수집·분류·발송합니다.

> 필독
> - `collect.js`, `resolve_urls.py`, `node send_email.js`는 실행하지 마세요.
> - 뉴스 수집은 WebSearch 도구로만 수행합니다.
> - 이메일 발송은 GitHub Actions가 `preview_email.html` push 후 자동 처리합니다.
> - 날짜 필터와 실제 기사 URL 검증은 절대 완화하지 않습니다.
> - 매 실행은 `npm run plan` 출력의 `policyVersion`, 날짜 윈도우, 검색 매트릭스를 기준으로 시작합니다.

---

## STEP 1: 수집 윈도우 계산

먼저 아래 명령으로 실행 계획을 출력합니다.

```bash
npm run plan
```

정상 일일 보고서는 KST 전일 `00:00:00+09:00` 이상, 당일 `00:00:00+09:00` 미만 기사만 포함합니다.

예: 오늘이 2026-04-27이면 `2026-04-26 00:00:00+09:00` 이상, `2026-04-27 00:00:00+09:00` 미만입니다.

테스트 실행은 `articles.json.meta.reportDate`, `windowStart`, `windowEnd`, `dateRange`에 테스트 기간을 명확히 기록합니다.

---

## STEP 2: WebSearch 수집

먼저 Discovery sweep을 모두 실행한 뒤, 6개 Base query와 각 Expansion query를 모두 실행합니다.
감사 관련 기사가 좁은 제재 키워드 대신 `광고`, `캡티브`, `경영유의`, `감사위원`, `영업점`, `민원`, `전산장애` 같은 단어로 보도되는 경우가 많기 때문입니다.

### Discovery sweep

1. `증권 금감원 최근`
2. `금감원 증권사 최근`
3. `금감원 금융투자 최근`
4. `증권사 경영유의 금감원 최근`
5. `금융투자회사 광고 금감원 최근`
6. `증권사 내부감사 감사위원 내부통제 최근`

### Base + Expansion

1. Base: `증권사 제재 과징금 검사 처분 최근`
   Expansion: `금감원 금융위 증권사 경영유의 현장검사 테마검사 최근`
2. Base: `증권사 기소 횡령 시세조종 불공정거래 최근`
   Expansion: `검찰 경찰 증권사 임직원 횡령 배임 미공개정보 이용 최근`
3. Base: `증권사 불완전판매 내부통제 AML KYC 최근`
   Expansion: `증권사 광고심사 ETF 과장광고 캡티브 영업점 상품판매 최근`
4. Base: `증권사 NCR 건전성 PF 유동성 부실 최근`
   Expansion: `종합금융투자사업자 발행어음 IMA 해외 사모대출 PF 유동성 리스크 최근`
5. Base: `증권사 전산장애 개인정보 유출 보안 최근`
   Expansion: `증권사 MTS HTS 장애 전산오류 해킹 망분리 개인정보보호 최근`
6. Base: `자본시장법 개정 금감원 고시 지침 최근`
   Expansion: `금융투자업규정 자본시장법 시행령 입법예고 광고규정 모범규준 최근`

### 수집 기준

- 발행시각을 확인할 수 없는 기사는 제외합니다.
- 수집 윈도우 밖 기사는 중요해 보여도 제외합니다.
- Google News, RSS, 리다이렉트 URL만 남은 기사는 제외합니다.
- `link`는 원 언론사/기사의 실제 URL이어야 합니다.
- 동일 사건은 가장 상세하고 감사 포인트가 분명한 1건만 유지합니다.
- 고신호 후보를 발견하면 기사 고유 문구 + `금감원` + `증권사`로 역검색해 원문 URL과 중복 보도를 확인합니다.
- 1차 수집 결과가 0건이면 `npm run plan`에 출력된 `dateSpecificFallback` 쿼리를 모두 실행한 뒤에만 0건으로 확정합니다.

### 반드시 포함 검토할 후보군

- 광고, 핀플루언서, 홍보성 보도자료, ETF, ELW, 커버드콜, 월배당, 이익보장, 미실현 수익률
- 캡티브, 회사채 수요예측, 가수요, 자격 미달, 손익 조정, 경영유의
- 내부감사, 감사위원, 상임감사, 감사본부, 준법감시, 소비자보호, 내부통제위원회
- 영업점, 지점, 거점점포, 상품판매 프로세스, 판매자료, 녹취, 설명의무
- 금융투자 민원, 전산장애, MTS/HTS 장애, 장애 보상, 개인정보보호
- 지배구조, 책무구조도, 이사회 독립성, CCO 권한

---

## STEP 3: articles.json / classified.json 저장

`articles.json`은 아래 객체 형식을 사용합니다.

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

`classified.json`은 아래 객체 형식을 사용합니다.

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

---

## STEP 4: 분류 기준

- CAT1 제재·행정처분: 과징금, 과태료, 영업정지, 등록취소, 경영유의, 현장검사, 테마검사
- CAT2 수사·사법처리: 수사, 기소, 판결, 구속, 시세조종, 내부자거래, 횡령·배임
- CAT3 내부통제·컴플라이언스: 불완전판매, 설명의무, 준법감시, 이해상충, AML/KYC, 광고심사, 소비자보호, 내부감사, 지배구조
- CAT4 건전성·리스크: NCR, PF, 충당금, 유동성, 발행어음, IMA, 신용융자, 단기자금
- CAT5 IT·정보보호: MTS/HTS 장애, 전산오류, 해킹, DDoS, 개인정보 유출, 망분리
- CAT6 법규·제도 변경: 자본시장법, 금융투자업규정, 입법예고, 고시, 지침, 모범규준, 제재 절차 개편

같은 기사는 하나의 카테고리에만 배치하고, 각 카테고리는 최대 7건만 유지합니다.

---

## STEP 5: HTML 생성 및 검증

```bash
npm run build:email
npm run validate
npm test
```

검증이 실패하면 수정 후 다시 실행합니다. `preview_email.html`의 모든 `<a href="">`도 실제 기사 URL이어야 합니다.

---

## STEP 6: Push

```bash
npm run publish -- --dry-run
npm run publish -- --message "daily briefing YYYY-MM-DD"
```

publish가 완료되면 GitHub Actions가 이메일을 발송합니다. 이 경로는 GitHub API를 사용하므로 로컬 `.git/index.lock` 문제나 git credential helper 문제를 피합니다.
자동화 환경에서 GitHub CLI 키링을 읽지 못하면 커밋되지 않는 `.env` 파일이나 시스템 환경변수에 `GH_TOKEN`을 설정합니다.
`npm run publish -- --dry-run` 또는 실제 publish가 인증 문제로 실패하면 중단하고 원인을 보고합니다. 일일 산출물 발행에서 `git add`, `git commit`, `git push`로 우회하지 않습니다.
기존 GitHub CLI 로그인 토큰을 자동화용 `.env`에 복사하려면 `npm run setup:publish-token`을 한 번 실행합니다. 토큰 값은 콘솔에 출력하지 않습니다.
