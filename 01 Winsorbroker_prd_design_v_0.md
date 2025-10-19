# 윈저브로커 방판소개프로그램 — PRD & 설계 v0.1

> 목적: 윈저브로커(Windsor Broker) 플랫폼에 실제로 가입/투자한 사용자를 전산으로 관리하고, **수익 입력 시 추천 보너스를 자동 분배**하며, **USDT(BEP‑20)** 출금을 처리하는 전산 시스템을 구축한다. 본 문서는 요구사항 정리, 아키텍처, 데이터 모델, API, UI/UX, 보안, 운영·배포 계획을 포함한다.

---

## 0. 범위(스코프)
- **필수:** 회원가입/로그인, 추천인 등록/링크, BNB(BEP‑20) 출금주소, 윈저 계정/투자금 등록, 관리자의 수익 입력(수동/엑셀), 즉시 보너스 분배, 출금요청/관리자 지급, 텔레그램 알림, mblockapi 기반 지갑/송금, 공지/1:1 문의.
- **옵션:** 월별 리포트, 다국어.

---

## 1. 역할/권한
- **사용자(User)**: 가입, 본인 프로필/지갑 관리, 윈저 계정 및 투자금 등록, 출금요청, 내역 열람, 1:1 문의.
- **관리자(Admin)**: 회원/조직/수익/보너스/출금 관리, 공지/문의 응대, 환경설정, 지갑 배포·송금(mblockapi).
- **시스템(System)**: 보너스 계산/분배, 알림/로그/감사 추적.

권한 레벨: `user`, `manager`(일부 승인권), `admin`, `owner`(환경설정/지갑권한).

---

## 2. 추천/보너스 정책 (유니레벨)
- **분배 단계:** 최대 **2단계**까지만 지원(고정). 1단계/2단계 각각 %는 환경설정에서 지정(개인별 오버라이드 허용).
- **분배 기준:** 관리자가 입력한 "수익금" × (전역/개인 분배율). 
- **개인 설정 우선순위:** 개인설정 > 단계별 전역설정.
- **분배 시점:** 수익 등록 즉시(동기) 또는 큐 비동기(엑셀 대량) — 환경설정에서 선택.
- **반올림 규칙:** 소수점 6자리 보존, 최소 분배 단위/잔액 이월.
- **정지/보류:** 특정 사용자/추천자의 분배 일시 중지 플래그 지원.

---

## 3. 핵심 플로우
### 3.1 회원가입/로그인
1) 추천 링크 진입(**?ref=CODE**) → **Turnstile** 검증 → 이메일/비번/닉네임/USDT(BEP‑20) 주소 입력 → 이메일 인증(코드) → 가입 완료.
2) 가입 시 추천코드 자동 연결. 추천코드 없으면 수동 입력 가능(선택 사항).
3) 로그인: 이메일/비밀번호 + **OTP(TOTP)**(출금 시 필수, 로그인은 옵션) → 토큰 발급.

### 3.2 윈저 계정/투자 등록
- 사용자: **윈저브로커 계정(= 해당 플랫폼 가입 이메일 주소)**, 투자금(통화/일자/메모) 등록 → 관리자 승인(선택) → 승인 후 보너스 대상 활성화.

### 3.3 수익 입력 & 보너스 분배 수익 입력 & 보너스 분배
- **수동 입력:** 관리자 콘솔에서 사용자별, 날짜별 수익USD(혹은 통화) 입력.
- **엑셀 업로드:** 템플릿(사용자이메일/윈저계정/수익/날짜/메모) → 검증(존재/승인 여부, 중복, 음수) → 일괄 처리.
- **분배:** 입력금액 × 분배율(전역/개인) → 추천자(들) BonusPayout 생성 → 사용자·추천자 알림(텔레그램/내부 알림).

### 3.4 출금 요청/지급
- 사용자: 출금요청(금액, 네트워크=BEP‑20) → OTP 검증 → 요청 생성(상태: Pending).
- 관리자: 잔액/수수료 확인 → **mblockapi 송금** → 트랜잭션 해시 기록 → 상태 Paid → 사용자 알림.

---

## 4. 보안/준법
- **Turnstile**: 모든 폼(회원가입/로그인/엑셀업로드/출금요청)에 적용.
- **OTP(TOTP)**: 출금요청/관리자 송금 실행 시 필수.
- **권한/감사로그**: 모든 민감 액션에 감사 로그(누가/언제/무엇을), 관리자 IP 화이트리스트(옵션).
- **지갑/송금 키 관리**: 송금 전용 지갑은 HSM/키보관 분리, 송금 한도/일일캡.
- **지갑 등록 정책**: **출금 주소 화이트리스트/별도 승인 없음**(형식 검증만 수행). 
- **데이터 보호**: 비밀번호 해시(Argon2), OTP 시크릿 암호화, 지갑주소 형식 검증.

---

## 5. 시스템 구성(아키텍처)
- **프론트**: React/Next.js(웹앱), 모바일 우선(사용자), 반응형 관리자.
- **백엔드**: NestJS + Prisma + PostgreSQL. 큐(예: BullMQ/Redis)로 대량처리.
- **지급 연동**: mblockapi Adapter(지갑 생성/잔액 조회/USDT 송금/가스추정) — **세부 명세는 별도 `mblockapi.md` 문서로 제공**.
- **알림**: 텔레그램 봇(봇토큰/Chat ID), 이메일(SMTP), 내부 알림.
- **CI/CD**: GitHub Actions → Docker 이미지 → 서버 배포. DB 마이그레이션 자동.

폴더 구조(모노레포 예시)
```
apps/
  web/        # Next.js 사용자/관리자 웹앱 (역할별 레이아웃)
  api/        # NestJS API (Auth, Users, Windsor, Profits, Bonus, Withdrawals...)
  worker/     # 큐 워커(엑셀 대량처리/분배/알림)
packages/
  ui/         # 공용 UI 컴포넌트(Tailwind, shadcn)
  core/       # DTO/스키마/유틸/SDK
  mblockapi/  # mblockapi 어댑터(SDK)

infra/
  docker/
  k8s/
prisma/
  schema.prisma
```

---

## 6. 데이터 모델(개요)
- **User**(id, email, passwordHash, nickname, role, refCode, referrerId, usdtAddress, otpEnabled, otpSecret, telegramChatId, createdAt...)
- **ReferralNode**(userId, parentId, level)
- **WindsorAccount**(id, userId, **windsorEmail**, status[Pending/Approved/Rejected], investedAmount, currency, approvedAt...)
- **ProfitEntry**(id, userId, windsorAccountId, amountUSD, profitDate, note, source[manual/excel], status[Processed/Pending])
- **BonusPayout**(id, profitEntryId, beneficiaryUserId, level, percent, amountUSD, txId, status[Pending/Paid/Failed])
- **WalletLedger**(id, userId, type[bonus/adjustment/withdrawal], amountUSD, direction[credit/debit], refId, balanceAfter, memo)
- **WithdrawalRequest**(id, userId, amountUSD, network=BEP20, address, otpVerifiedAt, status[Pending/Paying/Paid/Rejected], txHash)
- **Announcement**(id, title, body, pinned, publishedAt)
- **Ticket**(id, userId, subject, content, status, adminReply, closedAt)
- **Setting**(key, valueJSON) — 전역설정(분배율, 단계별 %/한도/출금수수료/최소출금/알림설정/동기vs비동기 분배 등)
- **AdminWallet**(id, label, address, type[BNB/USDT], balanceCache, canPayout)
- **AuditLog**(id, actorId, action, entity, entityId, diffJSON, ip, ua, createdAt)
- **TelegramIntegration**(userId?, botToken, chatId, scope[user/admin/global])

인덱스: 이메일/추천코드/윈저계정/날짜 조합 인덱싱, 대량 조회 테이블 파티셔닝(옵션).

---

## 7. API 설계(요약)
**Auth**
- `POST /auth/register` (Turnstile) — 이메일/패스/닉네임/USDT주소/추천코드
- `POST /auth/verify-email` — 코드 확인
- `POST /auth/login` (Turnstile) — 이메일/패스 → JWT
- `POST /auth/otp/setup` `POST /auth/otp/verify` — TOTP 등록/검증

**Users**
- `GET /me`, `PATCH /me` — 프로필/주소/텔레그램ID
- `GET /me/bonus`, `GET /me/withdrawals`, `GET /me/windsor-accounts`

**Windsor**
- `POST /windsor-accounts` — 계정ID/투자금 등록 (승인제 옵션)
- `GET /windsor-accounts?userId=&status=`
- `PATCH /windsor-accounts/:id` — 승인/반려

**Profits & Bonus**
- `POST /profits` — 단건 수익 입력 (관리자)
- `POST /profits/import` — 엑셀 업로드(파일) (관리자)
- `POST /profits/:id/distribute` — 즉시 분배(또는 자동)
- `GET /profits`, `GET /bonus-payouts`

**Wallet/Withdrawals**
- `POST /withdrawals` — 사용자 출금요청(OTP 필요)
- `GET /withdrawals` — 목록/상태
- `POST /withdrawals/:id/pay` — 관리자 지급(mblockapi)
- `GET /admin-wallets` — 지갑/잔액 조회

**Announcements/Tickets**
- CRUD 공지, 1:1 문의 작성/답변

**Settings**
- `GET/PUT /settings` — 전역 분배율/단계비율, 출금수수료/최소금액, 분배 모드, 텔레그램/SMTP, mblockapi 키 등

**Exports**
- 모든 주요 리스트 `?export=excel` 지원(서버에서 XLSX 생성).

> **mblockapi Adapter**
> - `createAddress(label)`
> - `getBalance(address, asset)` — BNB/USDT
> - `estimateGasUSDT(from, to, amount)`
> - `sendUSDT(fromWalletId, toAddress, amount)` → txHash
> - 재시도/타임아웃/서명오류/잔액부족 에러 핸들링 표준화

---

## 8. 엑셀 업로드 스펙(관리자)
템플릿 컬럼(헤더 고정):
- `email` | `windsor_email` | `profit_amount_usd` | `profit_date(YYYY-MM-DD)` | `memo`
검증: 사용자/계정 매칭(윈저 이메일), 승인상태, 날짜형식, 음수 금지, 중복라인 차단 옵션.
처리: 유효 라인만 큐에 적재 → 분배(동기/비동기 설정) → 결과 리포트(XLSX) 다운로드.
 유효 라인만 큐에 적재 → 분배(동기/비동기 설정) → 결과 리포트(XLSX) 다운로드.

---

## 9. 정산/지갑 정책
- **내부 정산통화:** USD(기준) — 환산 로직(옵션). 지급은 **USDT(BEP‑20)**.
- **수수료:** 출금 수수료/최소금액/일일 상한 전역설정. 가스는 관리자 BNB 지갑에서 충당.
- **지급 재시도:** 네트워크 실패 시 지수 백오프, 중복지급 방지(멱등키: withdrawalId).

---

## 10. UI/UX 설계(요약)
### 공통
- 컬러: **Windsor 블루+민트 조합(예시)**, 관리자 **다크/라이트 모드 토글 공식 지원**. (세부 팔레트는 추후 확정)
- 컴포넌트: 카드/테이블(정렬/필터/컬럼보이기), 모달, 스텝폼, 통계 위젯, 토스트/배너, 로딩/스켈레톤.

### 사용자 모바일 앱(웹)
- **대시보드:** 총 보너스, 가용잔액, 최근 수익/보너스, 알림(공지/문의 답변) 카드.
- **윈저 등록:** 계정(이메일)·투자금 입력 → 상태 뱃지(Pending/Approved/Rejected).
- **보너스내역:** 기간/정렬, 엑셀 다운로드.
- **출금요청:** 잔액 표시, 최소금액/수수료 안내, OTP 확인 모달.
- **공지사항/1:1문의:** 리스트/상세/작성.
- **프로필:** 이메일, 비번 변경, 출금주소(USDT BEP‑20) 등록/검증, OTP 등록(시크릿/QR), 텔레그램 Chat ID 저장.
- **네비게이션:** 햄버거 + 하단 탭(대시보드/보너스/출금/알림/프로필).

### 관리자 반응형 웹앱
- **회원리스트:** 검색/정렬, 추천관계 뷰(트리/테이블), 엑셀 내보내기.
- **조직도(유니레벨):** 트리 시각화(레벨별 카운트/매출/보너스 합계).
- **윈저 등록 내역:** 승인/반려, 투자금 검증 로그.
- **수익 등록 & 리스트:** 수동 입력 폼, 엑셀 업로드, 처리 결과, 실패 로그/재처리.
- **출금 관리:** 요청 큐, 가용잔액, mblockapi 송금(미리보기/가스예상), 일괄지급(선택행), tx 링크/영수증.
- **공지/문의:** CRUD, 답변 모달, 사용자 알림 연동.
- **환경설정:** 회사정보, **단계별 분배율(1·2단계)**, 동기/비동기 분배, **출금 최소금액/수수료(설정 가능)**, 일일캡, 텔레그램/SMTP, mblockapi 키, 관리자 지갑(주소/라벨/권한) 및 잔액 조회, **관리자 UI 다크/라이트 기본값**.

---

## 11. 환경설정(예시 키)
```json
{
  "bonus": { "mode": "sync", "levels": [{"level":1,"percent":0},{"level":2,"percent":0}], "minUnit": 0.000001 },
  "withdraw": { "feeUSD": 0, "minUSD": 0, "dailyCapUSD": 5000 },
  "security": { "turnstile": {"siteKey":"...","secret":"..."}, "otpRequiredOnPayout": true },
  "telegram": { "botToken": "...", "adminChatId": "..." },
  "mblockapi": { "baseUrl": "...", "apiKey": "...", "payoutWalletId": "...", "usdtContract": "(configurable)", "specDoc": "mblockapi.md" },
  "adminUi": { "themeDefault": "dark" }
}
```

---

## 12. 테스트 계획
- **유닛:** 보너스 계산, 엑셀 파서, 출금 멱등성, 주소 검증.
- **통합:** 수익→분배→잔액→출금 end‑to‑end, 실패/재시도, 알림 확인.
- **보안:** Turnstile 우회 불가, OTP 검증, 권한경계, 대량 업로드 악성 케이스.
- **성능:** 1만 라인 엑셀 처리(큐), 동시 출금요청 100건, 조직도 대규모 트리.

---

## 13. 운영 & 관제
- **감사 로그/활동 로그** 대시보드, 알림(에러/잔액부족/실패재시도 초과), 백업/복구, 설정 변경 이력.
- **리포트:** 일/주/월 수익/보너스/출금 요약(엑셀 다운로드).

---

## 14. 배포/CI·CD
- 브랜치 전략: trunk(main) + feature/*.
- 파이프라인: Lint/Test → Build → Dockerize → DB migrate → Deploy.
- 환경: dev/stage/prod 분리, 시크릿은 Vault/Actions Secret.

---

## 15. 작업 분해(마일스톤)
1) **요구사항·PRD 동결**
2) DB/Prisma 스키마 1차
3) Auth/Turnstile/Email/OTP
4) 추천/조직도
5) 윈저계정/투자 등록(승인 포함)
6) 수익 입력(수동/엑셀) + 분배 로직 + 큐
7) 지갑/mblockapi 어댑터 + 관리자 지급
8) 출금 요청/지급 플로우(멱등/로그)
9) 텔레그램/내부 알림
10) 공지/1:1 문의
11) 리스트 정렬/엑셀다운로드 전역 기능
12) 대시보드/통계
13) 운영/감사/리포트
14) 테스트/성능/보안
15) CI/CD & 배포

---

## 16. 부족/추가 확인 포인트 (본 문서에 반영 예정)
- **정확한 분배율 규칙 확정**: 2단계 고정. 기본 % 수치 확정 필요(예: 1단계 X%, 2단계 Y%).
- **최소 출금/수수료 정책 숫자 확정**, 일일 한도.
- **엑셀 템플릿 컬럼 픽스**(윈저 이메일을 주키로 사용).
- **mblockapi 스펙 상세**(엔드포인트, 인증, 레이트리밋, 서명/수수료 정책).
- **지갑 정책**: 화이트리스트/별도 승인 없음 기준 유지.

---

## 17. 추후 제공 예정 산출물
- **Prisma schema.prisma 초안**
- **OpenAPI YAML 초안**
- **Figma 와이어프레임**(사용자/관리자)
- **엑셀 템플릿(xlsx)**
- **GitHub Actions 파이프라인 예시**

---

### 부록 A. 화면 라우팅(요약)
**사용자**
- `/` 대시보드
- `/windsor` 등록/목록
- `/bonus` 내역
- `/withdraw` 요청/내역
- `/notice` 공지
- `/support` 1:1 문의
- `/profile` 프로필/OTP/주소/텔레그램

**관리자**
- `/admin/users` 회원
- `/admin/tree` 추천조직도
- `/admin/windsor` 등록내역 승인
- `/admin/profits` 수익 등록/리스트/엑셀
- `/admin/withdrawals` 출금 관리
- `/admin/notice` 공지
- `/admin/tickets` 문의
- `/admin/settings` 환경설정/지갑/키/분배율

---

### 부록 B. 테이블 정렬/엑셀 다운로드 표준
- 모든 목록: 컬럼별 오름/내림차순, 다중 정렬(2키까지), 필터(기간/상태/키워드).
- `?export=excel` 쿼리로 현재 필터 상태 반영한 XLSX 생성. 대량은 비동기 → 완료 알림 후 다운로드 링크.

---

> 이 문서는 **v0.1 초안**입니다. 위 확인 포인트가 확정되면 Prisma/OpenAPI/와이어프레임을 즉시 추가 반영합니다.

