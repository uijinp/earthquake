# HANDOFF — 전세계 실시간 지진 관제 대시보드 (Quake Watch)

> 최종 갱신: 2026-07-19 19:10 / by Grok

## 목표

전세계 지진을 실시간으로 모니터링하는 관제 상황판(SOC 스타일) 웹 앱을 만든다.
화면 중앙에 인터랙티브 세계 지도가 있고, 지진 발생 지점이 규모(magnitude)에 따라
크기·색상이 다른 펄스 마커로 표시된다. 좌/우 패널에 실시간 이벤트 피드, 통계 타일,
필터가 배치되며, 다크 테마의 관제센터 느낌으로 디자인한다.
새 지진(특히 M5.0+)이 감지되면 상단 알림 배너와 (옵션) 사운드로 알린다.

## 설계

### 1. 데이터 소스

| 소스 | 용도 | 비고 |
|---|---|---|
| USGS GeoJSON Feed (기본) | 주기 폴링 | `all_hour` / `all_day` / `all_week`, 60s |
| EMSC SeismicPortal WebSocket | 실시간 push | `wss://www.seismicportal.eu/standing_order/websocket`. 실패 시 폴링만으로 동작 |

- 이벤트 dedup: USGS `id` + EMSC `emsc:{unid}` + 시공간 near-duplicate (~3분 / 0.5° / mag 1.0)
- 데이터 모델: `{ id, time, lat, lon, depthKm, mag, place, url, source }`

### 2. 기술 스택

- Vite + React + TypeScript, Leaflet + react-leaflet, CSS 변수 다크 테마, SVG 히스토그램
- 단위 테스트: Vitest (`npm test`)

### 3. 컴포넌트 구조

```
src/
  App.tsx
  state/
    useEarthquakes.ts   # USGS 폴링 + EMSC WS + 병합/알림
    emsc.ts             # parseEmscMessage, isNearDuplicate
    emsc.test.ts        # 단위 테스트
    types.ts
  components/
  utils/format.ts
  styles/theme.css
  index.css
```

## 상태

- [x] 설계 완료
- [x] 프로젝트 스캐폴딩 + 다크 테마 3분할 레이아웃
- [x] USGS 폴링 훅 (60s, dedup, M5+ 알림/사운드)
- [x] QuakeMap / FeedPanel / StatsPanel / 알림 배너
- [x] EMSC WebSocket 연동
- [x] UX 폴리시
- [x] README 교체
- [x] 리뷰 이슈 #1 — EMSC `update` 반영 (목록에 있으면 필드 갱신; M5+ 상향 돌파 시에만 알림)
- [x] 리뷰 이슈 #2 — `newIds` highlight 타이머 unmount 시 clear
- [x] 리뷰 이슈 #3 — `fetchFeed` pool 1회 계산으로 O(n²) 제거
- [x] `parseEmscMessage` / `isNearDuplicate` 단위 테스트 (13 cases, vitest)
- [ ] **← 다음 작업**: (선택) 모바일에서 좌측 Overview 접기/펼치기 토글
- [ ] (선택) 배포 (GitHub Pages / Cloudflare Pages 등 정적 호스팅)

## 방금 한 일 + 결정 이유

- 리뷰 이슈 3건 수정 + vitest 도입
- EMSC update: `emscRef`에 동일 id가 있으면 필드 교체. known-only(USGS near-dup 흡수)는 skip
- 갱신 시 재알림 금지, **단 mag가 ALERT_MAG(5.0)를 아래에서 위로 넘는 경우만** 알림 — 초기 저평가 후 상향 발표 대응
- `npm test` 13 passed, `npm run build` 통과

## 핵심 결정

| 결정 | 이유 | 대안(기각) |
|---|---|---|
| USGS 폴링 = 주 카탈로그, EMSC = push 보조 | 소켓 끊겨도 대시보드 유지 | WebSocket 단독 |
| near-duplicate 병합 (~3분/0.5°/mag1) | 기관 간 id 매핑 없이 이중 표시 완화 | EventID WS 매핑 |
| EMSC update 시 M5+ 신규 돌파만 알림 | 일상 규모 수정 스팸 방지 + 실제 강진 상향은 알림 | 모든 update 알림 / 완전 무알림 |
| Vitest for pure helpers | 훅/DOM 없이 emsc.ts 검증 | 테스트 없음 |

## 주의사항 / 실패한 시도

- `npm create vite@latest .` — 비어 있지 않은 디렉터리 취소 → `/tmp` 복사
- `.omc/` — 건드리지 말 것
- EMSC geometry depth 음수 가능 → `Math.abs(properties.depth)`
- StrictMode WS 이중 실행 → cleanup에서 `onclose=null` 후 close

## 환경 메모

- 실행: `npm run dev`
- 빌드: `npm run build`
- 테스트: `npm test`
- 환경변수: 없음
- USGS: `.../summary/{all_hour|all_day|all_week}.geojson`
- EMSC WS: `wss://www.seismicportal.eu/standing_order/websocket`
