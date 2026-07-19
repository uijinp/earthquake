# HANDOFF — 전세계 실시간 지진 관제 대시보드 (Quake Watch)

> 최종 갱신: 2026-07-19 19:25 / by Grok

## 목표

전세계 지진을 실시간으로 모니터링하는 관제 상황판(SOC 스타일) 웹 앱을 만든다.
화면 중앙에 인터랙티브 세계 지도가 있고, 지진 발생 지점이 규모(magnitude)에 따라
크기·색상이 다른 펄스 마커로 표시된다. 좌/우 패널에 실시간 이벤트 피드, 통계 타일,
필터가 배치되며, 다크 테마의 관제센터 느낌으로 디자인한다.
새 지진(특히 M5.0+)이 감지되면 상단 알림 배너와 (옵션) 사운드로 알린다.

## 설계 요약

- USGS GeoJSON 60s 폴링 (주 카탈로그) + EMSC WebSocket push (보조)
- Vite + React + TS + Leaflet, CSS 변수 다크 테마
- near-dup: ~3분 / 0.5° / mag 1.0 · EMSC id `emsc:{unid}`

## 상태

- [x] MVP 전체 (폴링, 지도, 피드, 통계, M5+ 알림, EMSC WS, UX 폴리시)
- [x] 리뷰 이슈 #1–#3 수정 + vitest 13 cases
- [x] 수정 검증 (Claude Code, 2026-07-19 19:15) — 이슈 3건 모두 올바르게 수정 확인, `npm test` 13/13 통과, `npm run build` 통과
- [x] 모바일 Overview 접기/펼치기 — `usePanelCollapsed`, 기본 접힘 + 요약 칩, Feed도 토글(기본 펼침)
- [x] 배포 준비 — `vite base: './'`, `.github/workflows/deploy.yml` (GitHub Pages Actions)
- [x] GitHub remote 연결 및 push — `https://github.com/uijinp/earthquake.git`
- [ ] **← 다음 작업**: GitHub Settings → Pages → Source = GitHub Actions 로 첫 배포 활성화
- [ ] (선택) Cloudflare Pages / Netlify 연동

## 방금 한 일 + 결정 이유

- Overview: 모바일 기본 **접힘** → 지도 세로 공간 확보, 접힌 헤더에 `count · max · M5+` 요약
- Feed: 모바일 기본 **펼침**, 동일 토글 UX. 상태 키 `qw-overview-collapsed` / `qw-feed-collapsed` (localStorage)
- 데스크톱(≥961px)은 항상 펼침, 토글 버튼 CSS로 숨김
- 패널 접힘 시 Leaflet 타일 깨짐 방지: `ResizeInvalidator` + `ResizeObserver` → `invalidateSize`
- 배포: remote 없어 실제 push/배포는 보류. 워크플로·base·README 절차만 준비

## 핵심 결정

| 결정 | 이유 | 대안(기각) |
|---|---|---|
| USGS 주 + EMSC 보조 | 소켓 실패에도 동작 | WS 단독 |
| Vite `base: './'` | 레포명 몰라도 GH Pages/하위경로 호스팅 가능 | 하드코드 `/repo/` |
| Overview 모바일 기본 접힘 | 지도 가시성 우선 | 기본 펼침 |
| Feed 모바일 기본 펼침 | 실시간 목록 우선 | 둘 다 접힘 |

## 주의사항

- (경미·미수정) EMSC create 직후 같은 렌더 틱 안에 update가 오면 `emscRef`가 아직 이전 상태라 update가 skip될 수 있음 — `useEarthquakes.ts` `handleMessage()`의 `emscRef.current.find(...)`. 실전 빈도 극히 낮아 보류 판단 (Claude Code 검토)
- `.omc/` 건드리지 말 것
- GitHub 저장소 Settings → Pages → Source를 **GitHub Actions**로 설정해야 워크플로 배포됨

## 환경 메모

- `npm run dev` / `npm test` / `npm run build` / `npm run preview`
- 환경변수 없음
- EMSC: `wss://www.seismicportal.eu/standing_order/websocket`
