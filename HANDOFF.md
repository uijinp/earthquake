# HANDOFF — 전세계 실시간 지진 관제 대시보드 (Quake Watch)

> 최종 갱신: 2026-07-19 19:05 / by Grok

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

### 3. 컴포넌트 구조

```
src/
  App.tsx
  state/
    useEarthquakes.ts   # USGS 폴링 + EMSC WS + 병합/알림
    emsc.ts             # parseEmscMessage, isNearDuplicate
    types.ts
  components/           # Header, QuakeMap, FeedPanel, StatsPanel, Footer, QuakePopup
  utils/format.ts
  styles/theme.css
  index.css
```

## 상태

- [x] 설계 완료
- [x] 프로젝트 스캐폴딩 + 다크 테마 3분할 레이아웃
- [x] USGS 폴링 훅 (60s, dedup, M5+ 알림/사운드)
- [x] QuakeMap / FeedPanel / StatsPanel / 알림 배너
- [x] EMSC WebSocket 연동 — `src/state/emsc.ts` + `useEarthquakes.ts`, 지수 백오프 재연결, near-dup 병합
- [x] UX 폴리시 — 로딩 스켈레톤, 빈 피드 안내, 지도 로딩 오버레이, 모바일 레이아웃 개선
- [x] README 프로젝트 설명으로 교체
- [ ] **← 다음 작업**: (선택) 단위 테스트 — `src/state/emsc.ts`의 `parseEmscMessage` / `isNearDuplicate` 케이스
- [ ] (선택) 모바일에서 좌측 Overview 접기/펼치기 토글
- [ ] (선택) 배포 (GitHub Pages / Cloudflare Pages 등 정적 호스팅)

## 방금 한 일 + 결정 이유

- EMSC 메시지 포맷은 공식 listener 기준: `{ action, data: GeoJSON Feature }` with ISO `time`, `flynn_region`, `unid`
- EMSC 이벤트 id를 `emsc:{unid}`로 네임스페이스 — USGS id 충돌 방지
- USGS 목록을 주 카탈로그로 두고, EMSC는 near-duplicate가 아닐 때만 extras로 병합 — 소켓 끊겨도 대시보드 유지
- 재연결: 1s부터 2^n, 최대 60s. 브라우저 WebSocket은 ping frame API 없음 → 서버 close 시 재연결에 의존
- UX: 첫 USGS 로드 전 피드 스켈레톤 + 통계 스켈레톤 + 지도 오버레이; 필터로 비었을 때 안내 문구 분기
- `npm run build` 통과 확인

## 핵심 결정

| 결정 | 이유 | 대안(기각) |
|---|---|---|
| USGS 폴링 = 주 카탈로그, EMSC = push 보조 | 안정적 목록 + 실시간성 보완; 소켓 단독은 취약 | WebSocket 단독 |
| near-duplicate 병합 (~3분/0.5°/mag1) | 기관 간 id 매핑 API 없이 이중 표시 완화 | EventID WS 매핑 (복잡도↑) |
| React 내장 상태 (훅 직접) | 단일 스트림 | Redux/Zustand |
| 백엔드 없음 | 공개 API CORS 허용 | Node 프록시 |

## 주의사항 / 실패한 시도

- `npm create vite@latest .` — 비어 있지 않은 디렉터리에서 취소 → `/tmp` 스캐폴드 후 복사
- `.omc/` — 건드리지 말 것 (gitignore)
- USGS `all_month` 미사용 (성능)
- AudioContext 비프음은 사용자 제스처 후 사운드 토글 시에만 안정적
- EMSC geometry depth가 음수로 올 수 있음 → `Math.abs(properties.depth)` 사용
- StrictMode 개발 모드에서 WS effect 이중 실행 → cleanup에서 `onclose=null` 후 close로 재연결 폭주 방지

## 환경 메모

- 실행: `npm run dev`
- 빌드: `npm run build` (통과: 2026-07-19)
- 환경변수: 없음
- USGS: `.../summary/{all_hour|all_day|all_week}.geojson`
- EMSC WS: `wss://www.seismicportal.eu/standing_order/websocket`
