# HANDOFF — 전세계 실시간 지진 관제 대시보드 (Quake Watch)

> 최종 갱신: 2026-08-03 22:05 / by Claude Code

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
- [x] 브라우저 실행 검증 (Claude Code, 2026-07-19 20:32 KST) — 실데이터 로드(24h 219건/max 6.8/M5+ 14), 콘솔 에러 0,
      7d 필터 전환(→404건), 피드 클릭 → flyTo + 마커 LOCK, EMSC push live 정상. 아래 "실행 검증 관찰" 참조
- [x] 피드 클릭 시 지도 이동 개선 + 경도 래핑 버그 수정 (Claude Code, 2026-07-29) — 아래 "지도 포커스 이동 수정" 참조
- [x] 스마트폰 반응형 재설계 (Claude Code, 2026-07-30) — 바텀시트 + 탭 구조. 아래 "모바일 반응형 재설계" 참조
- [x] **운영 서비스 개시** (Claude Code, 2026-08-03) — https://test.uijin.kr/quake_watch/
      nginx 정적 서빙, 포트 미사용. 아래 "서버 배포" 참조
- [ ] **← 다음 작업**: 없음. 다음 작업이 생기면 여기에 적을 것
- [ ] (선택) GitHub Settings → Pages → Source = GitHub Actions (레포에 워크플로는 있으나 미활성)
- [ ] (선택) Cloudflare Pages / Netlify 연동

## 방금 한 일 + 결정 이유

- Overview: 모바일 기본 **접힘** → 지도 세로 공간 확보, 접힌 헤더에 `count · max · M5+` 요약
- Feed: 모바일 기본 **펼침**, 동일 토글 UX. 상태 키 `qw-overview-collapsed` / `qw-feed-collapsed` (localStorage)
- 데스크톱(≥961px)은 항상 펼침, 토글 버튼 CSS로 숨김
- 패널 접힘 시 Leaflet 타일 깨짐 방지: `ResizeInvalidator` + `ResizeObserver` → `invalidateSize`
- 배포: remote 없어 실제 push/배포는 보류. 워크플로·base·README 절차만 준비

## 실행 검증 관찰 (2026-07-19, Claude Code — 미수정)

- **7d의 강제 minMag 2.5가 24h/1h 복귀 시에도 남음** — 7d는 메모리 보호용 USGS ≥M2.5 피드를 쓰며 minMag를 2.5로
  올리는데, 24h로 되돌려도 2.5가 유지돼 소규모 이벤트가 계속 숨겨짐 (24h 219건 → 52건으로 보임).
  사용자가 직접 올린 값과 자동 상향분을 구분해 두었다가 범위 복귀 시 되돌릴지 판단 필요. `StatsPanel` 시간범위 핸들러.
- 상단 STREAM 티커는 계속 흐르므로 클릭 대상이 이동함 — hover 시 일시정지를 넣으면 클릭 정확도가 올라감 (선택).
- 피드 항목 버튼은 DOM에 텍스트가 있어 스크린리더 접근성 문제 없음 (접근성 트리 요약에서만 이름이 비어 보였음).

## 서버 배포 (2026-07-30, Claude Code)

- 서버: `ssh -p 2222 uijin@121.78.128.204` (키 인증 동작, Rocky Linux 9 / node v20.20.2)
- 경로: **`/opt/quake_watch`** — 사용자가 요청한 `/home/opt`는 존재하지 않고 `/home`이 root
  소유라 생성 불가. `/opt` 아래 기존 프로젝트(aibridge·dailymint·honeylove) 관례를 따름.
  `/opt` 자체도 root 소유라 디렉터리 생성·소유권 이전은 사용자가 sudo로 수행함.
- 전송: `rsync -az --delete`, 제외 = `node_modules/ dist/ .omc/ src.zip .DS_Store .claude/`
- 빌드: 서버에서 `npm ci && npm run build` (취약점 0)
- **서빙: nginx 정적 (포트 미사용)** — 공개 URL **https://test.uijin.kr/quake_watch/**
  - 설정: `nginx-quake_watch.conf` (레포에 있음 → 서버 `/opt/quake_watch/`에 복사)
  - `/etc/nginx/conf.d/test.conf`의 server 블록에 `include /opt/quake_watch/nginx-quake_watch.conf;`
    한 줄 추가 (root 소유라 사용자가 sudo로 수행함). 이 서버는 앱 디렉터리에 conf 를 두고
    include 하는 방식이 관례임 (dailymint·dailywork 동일).
  - `alias /opt/quake_watch/dist/` 로 직접 서빙. SELinux Disabled, `/opt`·앱 디렉터리 755,
    파일 644 라 nginx 사용자가 읽을 수 있음.
  - 자산은 파일명 해시가 있어 `immutable` 영구 캐시, `index.html` 은 `no-cache` 로 분리.
  - 검증: `/quake_watch` → 301, 페이지 200, JS/CSS gzip(379KB→약 116KB), 딥링크 폴백 200,
    EMSC wss 가 HTTPS 에서 정상(push live), 콘솔 에러 0.

**재배포**: `rsync` 후 서버에서 `cd /opt/quake_watch && npm ci && npm run build`.
nginx 는 파일을 그때그때 읽으므로 reload 조차 불필요.

포트를 쓰지 않는 이유 — 이 서버는 포트가 빽빽하고 **방화벽이 화이트리스트 방식**임:
- 점유: 80 111 443 2222 3000 3100 5432 8080–8085 8087 8088 8090 8092 8094 8097
- 게다가 nginx conf 에만 있고 지금은 꺼진 포트도 있음(dailywork 8787). ss 스캔만으로는
  안전한 포트를 확정할 수 없음.
- 8080 은 프로세스가 떠 있어도 방화벽에서 막힘(REJECT). 새 포트는 매번 sudo 로
  `firewall-cmd --add-port=...` 개방이 필요하고 조회조차 root 권한이 필요함.
- 정적 서빙으로 가면 이 문제가 전부 사라지고 재부팅 내성도 공짜로 얻음.

폐기된 접근 (다시 시도하지 말 것):
- `vite preview` 를 8095 에 띄워 직접 노출 → 위 nginx 방식으로 **대체됨**. 프로세스 종료·
  포트 반납 완료(2026-08-03). 상주 프로세스라 재부팅에 죽고 방화벽 개방이 매번 필요했음.
- 최초에 `setsid nohup ... &` 로 띄웠더니 SSH 세션이 타임아웃으로 끊길 때 함께 죽었음.
  분리하려면 `setsid --fork` + 표준 입출력 리다이렉트가 필요(PPID 1 확인). 정적 서빙으로
  전환해 더 이상 해당 없음.
- `pkill -f "vite preview.*8095"` 를 ssh 원격 명령으로 실행하면 **패턴이 자기 자신의
  bash 커맨드라인에 매치**되어 SSH 세션이 먼저 죽고 출력이 사라짐. `[v]ite` 처럼 대괄호로
  회피할 것.

## 모바일 반응형 재설계 (2026-07-30, Claude Code)

기존에도 ≤960px 스택 레이아웃은 있었지만, Overview/Feed 두 접이식 패널이 좁은 화면을
나눠 가져 피드가 240px밖에 못 쓰고 헤더 시계는 아예 숨겨져 있었음. 폰 우선으로 재설계.

구조 변경:
- `components/MobileSheet.tsx` (신규) — 지도 아래 **바텀시트 + 세그먼트 탭**(Live Feed / Overview).
  그립 바를 누르면 시트가 접혀 지도가 거의 전체 화면이 됨.
- `hooks/useMobileSheet.ts` (신규) — 탭·열림 상태를 localStorage(`qw-sheet-tab`/`qw-sheet-open`)에 저장
- `hooks/useIsMobile.ts` (신규) — `(max-width: 960px)` matchMedia 공유
- `App.tsx` — 모바일이면 시트 안에 활성 탭 패널만 렌더(가상 스크롤이 `clientHeight`에
  의존하므로 CSS로 숨기지 않고 조건부 렌더). 데스크톱 3분할은 그대로.
- `FeedPanel`/`StatsPanel` — `sheetMode` prop 추가. 시트 안에서는 자체 헤더·토글을 숨김.

CSS/디테일:
- `.app-shell`에 `grid-template-columns: minmax(0, 1fr)` — 없으면 헤더의 min-content(557px)가
  암시적 auto 컬럼을 늘려 **전체 레이아웃이 가로로 밀림** (이번에 실제로 발생한 버그)
- safe-area: 헤더 top / 푸터·시트 bottom에 `env(safe-area-inset-*)` (노치·홈 인디케이터)
- 헤더 압축: ≤600px 상태 LED는 점만, ≤480px는 UTC 시계만 + 라벨 숨김
- `formatClock(now, tz, compact)` — 폰에서는 초 제거(HH:MM). 헤더 폭 확보 + 깜빡임 감소
- ≤600px: 커서 LAT/LON 리드아웃 숨김(터치에선 무의미), 범례는 스와치만, 푸터 출처 문구 숨김
- 가로 모드(≤960 & ≤520h): 티커·범례 숨기고 시트 높이 축소
- 터치 타깃: 아이콘 버튼 34~36px, 탭 40px

검증(브라우저): 375×812 세로 / 812×375 가로 / 768×1024 태블릿 / 데스크톱 1280 —
가로 스크롤 0, 겹침 없음, 탭 전환·시트 접기·지도 리사이즈 정상.
`npm test` 23/23, `npm run build` 통과, oxlint 신규 경고 없음.

주의:
- `usePanelCollapsed`(`qw-*-collapsed`)는 데스크톱·시트 밖 경로에만 남아 있음. 시트가 사실상
  대체하므로, 정리하려면 두 패널의 `sheetMode` 분기와 함께 제거할 것.
- 시트는 열림/접힘 2단계만 있음(드래그 스냅 없음). 드래그 제스처는 미구현.

## 지도 포커스 이동 수정 (2026-07-29, Claude Code)

증상: 라이브 피드 클릭 시 지도 이동이 어색함. 조사 결과 단순 애니메이션 문제가 아니라
장거리 이동에서 **베이스맵이 통째로 사라지는 버그**였음 (타일은 정상 로드되나 컨테이너
폭 680px 대비 x=2323px에 배치 → 화면 밖).

원인 3가지:
1. `QuakeMap.tsx` `FocusController` — 거리와 무관하게 `duration: 1.0` 고정.
   가까운 지진은 굼뜨고 지구 반대편은 채찍처럼 스침.
2. 장거리 `flyTo`는 포물선 중간에 `minZoom`(2) 아래로 줌아웃 → 타일 배치가 어긋나고
   중심 경도가 243° 등 월드 범위 밖에 남음 → 베이스맵 실종.
3. `ViewTracker`가 `useMapEvents`에 **매 렌더 새 핸들러 객체**를 넘겨 렌더마다 리스너를
   해제·재등록. 애니메이션 이동은 `moveend`가 나중에 떠서 무사하지만, 비애니메이션
   `setView`는 리스너가 떼어진 순간 동기적으로 발생 → HUD 좌표가 멈춤.

수정:
- 이동량을 **뷰포트 폭 배수(screens)** 로 계산해 3분기:
  `>1.5` 즉시 `setView`(+`normalizeLon`으로 월드 내 중심 유지) / `<0.3`+줌변화 없음 `panTo`
  / 그 외 거리·줌변화 비례 `flyTo`(0.7~1.4s)
- `utils/format.ts`에 `normalizeLon()` 추가 — 지도 *중심*은 항상 [-180,180) 유지
- `ViewTracker`를 `useMap()` + `map.on/off`(deps `[map]`)로 전환해 리스너 1회만 등록

검증(브라우저): 근거리 CA→CA, 중거리 CA→Fiji(날짜변경선 통과), 장거리 Fiji→중국 모두
베이스맵·마커·HUD 좌표 정상. `npm test` 23/23, `npm run build` 통과, 콘솔 에러 0.

주의: 장거리는 애니메이션 없이 즉시 이동한다(의도된 선택). 부드러운 비행을 원하면
`flyTo`로 되돌리지 말고 minZoom 하한을 지키는 별도 처리가 필요함.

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
