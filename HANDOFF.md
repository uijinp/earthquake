# HANDOFF — 전세계 실시간 지진 관제 대시보드 (Quake Watch)

> 최종 갱신: 2026-07-19 18:40 / by Grok

## 목표

전세계 지진을 실시간으로 모니터링하는 관제 상황판(SOC 스타일) 웹 앱을 만든다.
화면 중앙에 인터랙티브 세계 지도가 있고, 지진 발생 지점이 규모(magnitude)에 따라
크기·색상이 다른 펄스 마커로 표시된다. 좌/우 패널에 실시간 이벤트 피드, 통계 타일,
필터가 배치되며, 다크 테마의 관제센터 느낌으로 디자인한다.
새 지진(특히 M5.0+)이 감지되면 상단 알림 배너와 (옵션) 사운드로 알린다.

## 설계

### 1. 데이터 소스 (백엔드 불필요 — 정적 프론트엔드만으로 가능)

| 소스 | 용도 | 비고 |
|---|---|---|
| USGS GeoJSON Feed (기본) | 주기 폴링 | `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson` 등. API 키 불필요, CORS 허용 |
| EMSC SeismicPortal WebSocket (2차) | 진짜 실시간 push | `wss://www.seismicportal.eu/standing_order/websocket`. 연결 실패 시 폴링만으로 동작해야 함 |

- 폴링 주기: 60초 (USGS 피드 자체 갱신 주기가 약 60초라 더 짧게 할 이유 없음)
- 피드 선택: 시간 범위 필터와 연동 — `all_hour` / `all_day` / `all_week`
- 이벤트 dedup: USGS `id` 기준. 새 폴링 결과에서 기존에 없던 id → "신규 이벤트"로 알림 처리
- 데이터 모델 (정규화): `{ id, time, lat, lon, depthKm, mag, place, url, source }`

### 2. 기술 스택

- **Vite + React + TypeScript** — 빌드/개발 서버 단순, 컴포넌트 단위 패널 구성에 적합
- **지도: Leaflet + react-leaflet** — 가볍고 무료, CircleMarker로 충분. 타일: CARTO dark_all (다크 테마 무료 타일)
- **상태: React 내장 (useState/useReducer + Context)** — 외부 상태 라이브러리 불필요한 규모
- **스타일: 일반 CSS (CSS 변수 기반 다크 테마)** — Tailwind 등 도입은 과함
- 차트(시간대별 히스토그램)는 경량화를 위해 SVG 직접 렌더 (라이브러리 없이)

### 3. 화면 레이아웃 (관제 상황판)

```
┌─────────────────────────────────────────────────────────┐
│ 헤더: 로고 | 실시간 시계(UTC/KST) | 연결상태 LED | 알림 배너 │
├───────────┬─────────────────────────────┬───────────────┤
│ 좌 패널    │                             │ 우 패널        │
│ ─ 통계 타일 │        세계 지도             │ ─ 실시간 피드   │
│  · 24h 건수│   (펄스 마커, 줌/팬,         │  (최신순 목록,  │
│  · 최대 규모│    마커 클릭→상세 팝업)       │   신규 하이라이트│
│  · M5+ 건수│                             │   클릭→지도 이동)│
│ ─ 필터     │                             │               │
│  · 규모 슬라이더                          │               │
│  · 시간범위 (1h/24h/7d)                   │               │
│ ─ 규모별 히스토그램                        │               │
├───────────┴─────────────────────────────┴───────────────┤
│ 푸터: 데이터 출처(USGS/EMSC) | 마지막 갱신 시각             │
└─────────────────────────────────────────────────────────┘
```

- 마커 스타일: 반지름 = f(mag) (지수 스케일), 색상 = mag 구간별
  (M<3 초록 → M3–5 노랑 → M5–6 주황 → M6+ 빨강), 최근 1시간 이벤트는 CSS 펄스 애니메이션
- 깊이(depth)는 마커 투명도 또는 팝업 상세에만 표시 (1차 버전에서는 팝업만)
- 신규 M5.0+ 발생 시: 헤더 알림 배너 + 해당 마커로 지도 flyTo + (토글 가능한) 비프음

### 4. 컴포넌트 구조 (구현됨)

```
src/
  App.tsx                 // 레이아웃 골격 + useEarthquakes 연결
  state/
    useEarthquakes.ts     // 폴링 훅: fetch → 정규화 → dedup → 신규 이벤트 감지
    types.ts              // Earthquake, Filter 타입
  components/
    Header.tsx            // 시계, 연결상태 LED, AlertBanner, 사운드 토글
    QuakeMap.tsx          // react-leaflet 지도 + CircleMarker + flyTo
    FeedPanel.tsx         // 실시간 이벤트 목록 (우측)
    StatsPanel.tsx        // 통계 타일 + 필터 + SVG 히스토그램 (좌측)
    QuakePopup.tsx        // 마커 클릭 상세
    Footer.tsx            // 출처 + 마지막 갱신
  utils/format.ts         // mag 색/반지름, 시각 포맷
  styles/theme.css        // 다크 테마 CSS 변수
  index.css               // 레이아웃·패널 스타일
```

## 상태

- [x] 설계 완료 — 데이터 소스, 스택, 레이아웃, 컴포넌트 구조 확정
- [x] 프로젝트 스캐폴딩 — Vite React-TS + leaflet/react-leaflet, 다크 테마 3분할 레이아웃
- [x] `src/state/useEarthquakes.ts` 폴링 훅 — USGS 60s, dedup, M5+ 알림/사운드
- [x] `src/components/QuakeMap.tsx` 지도 + 마커 (크기/색/최근 펄스, flyTo)
- [x] `src/components/FeedPanel.tsx` 실시간 피드 + 클릭 시 지도 이동
- [x] `src/components/StatsPanel.tsx` 통계/필터/히스토그램
- [x] 신규 M5+ 알림 (배너 + flyTo + 사운드 토글)
- [ ] **← 다음 작업**: (선택) EMSC WebSocket 연동 — `src/state/useEarthquakes.ts`에 병행 구독, 실패 시 폴링만으로 동작 유지
- [ ] UX 폴리시: 모바일 레이아웃 다듬기, 로딩 스켈레톤, 빈 피드 상태 개선
- [ ] (선택) README를 프로젝트 설명으로 교체

## 방금 한 일 + 결정 이유

- 디렉터리가 비어 있지 않아 `npm create vite@latest .`가 취소됨 → `/tmp`에 스캐폴드 후 파일 복사로 우회
- 1차 MVP 전 구간(폴링·지도·피드·통계·알림)을 한 번에 구현. `npm run build`(tsc + vite) 성공 확인
- 상태는 Context 없이 `App`에서 `useEarthquakes()` 한 곳에서 하위 props로 전달 — 단일 스트림이라 Provider 분리 불필요
- 펄스 마커는 DivIcon 대신 Leaflet `CircleMarker` + SVG `path` 글로우 애니메이션으로 구현 (성능·단순성)

## 핵심 결정

| 결정 | 이유 | 대안(기각) |
|---|---|---|
| USGS GeoJSON 폴링을 기본 데이터 소스로 | API 키 불필요, CORS 허용, 안정적, 피드 갱신 주기 ~60s | USGS FDSN 쿼리 API (실시간 요약엔 피드가 더 단순) |
| EMSC WebSocket은 2차/선택 기능 | 실시간성 향상용이지만 연결 불안정 시에도 앱은 동작해야 함 | WebSocket 단독 (폴백 없으면 취약) |
| Leaflet + CARTO dark 타일 | 무료·경량, CircleMarker로 요구사항 충족 | MapLibre GL (3D/회전 불필요, 번들 큼), Google Maps (키 필요) |
| React 내장 상태만 사용 (훅 직접) | 단일 데이터 스트림 + 필터 수준의 단순한 상태 | Redux/Zustand (과함), Context Provider (현 규모 불필요) |
| 백엔드 없음, 순수 정적 프론트엔드 | 공개 API가 CORS를 허용하므로 서버 불필요, 배포 단순 | Node 프록시 서버 (불필요한 복잡도) |
| 폴링 주기 60초 | USGS 피드 자체가 ~60초 주기로 갱신됨 | 더 짧은 주기 (의미 없는 트래픽) |

## 주의사항 / 실패한 시도

- `npm create vite@latest .` — 비어 있지 않은 디렉터리에서 Operation cancelled. `/tmp` 스캐폴드 후 복사로 해결
- `.omc/` 디렉터리는 oh-my-claudecode 상태 폴더 — 건드리지 말 것 (`.gitignore`에 추가됨)
- USGS `all_month` 피드는 수천 건이라 마커 전량 렌더 시 성능 저하 예상 — 시간범위 필터는 7d까지만 제공
- AudioContext 비프음은 브라우저 제스처 정책으로 첫 클릭 전 차단될 수 있음 — 사운드 토글 후에만 재생
- React StrictMode 개발 모드에서 effect 이중 실행 → 시간범위 변경 시 `initialLoadRef`/`knownIdsRef` 리셋으로 오탐 알림 방지

## 환경 메모

- 실행: `npm run dev`
- 빌드: `npm run build` (통과 확인: 2026-07-19)
- 테스트: 없음 (1차 버전 범위 외)
- 필요 환경변수: 없음 (공개 API만 사용)
- 데이터 URL: `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/{all_hour|all_day|all_week}.geojson`
