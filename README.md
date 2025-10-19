# Windsor Broker Monorepo

윈저브로커 방판 시스템의 초기 모노레포 셋업입니다. `apps` 폴더에는 실행 애플리케이션(웹, API, 워커)이, `packages` 폴더에는 공용 라이브러리가 위치합니다. Prisma 스키마와 인프라 정의 초안도 포함되어 있습니다.

## Tech Stack
- **프론트엔드**: Next.js 14, React 18, Tailwind CSS (도입 예정)
- **백엔드**: NestJS 10, Prisma, PostgreSQL, Redis (큐)
- **워커**: NestJS 큐 워커 (BullMQ)
- **패키지 관리**: pnpm 워크스페이스 + Turborepo
- **CI**: GitHub Actions (`.github/workflows/ci.yml`)

### CI 환경 변수
- GitHub Actions에서는 `TURNSTILE_SECRET_KEY`, `EMAIL_FROM`, `SMTP_*`, `OTP_ISSUER` 등을 리포지토리 시크릿으로 등록한 뒤 워크플로우에서 주입합니다.
- 시크릿이 비어 있는 경우 Turnstile 검증은 건너뛰고 이메일 전송은 콘솔 로깅으로 대체됩니다.

## 기본 사용법
```bash
# 의존성 설치
pnpm install

# 개발 서버 실행
pnpm dev:web      # 웹(Next.js)
pnpm dev:api      # API(NestJS)
pnpm dev:worker   # 워커

# 빌드 & 품질 검사
pnpm build
pnpm lint
pnpm --filter api test:e2e
# Prisma 마이그레이션/클라이언트
pnpm db:migrate -- --name <migration-name>
pnpm db:generate

# 워커 큐 테스트 (로컬 Redis 필요)
# pnpm --filter api test:e2e -- --runTestsByPath test/integration/queue.integration.spec.ts
# pnpm --filter api test:e2e -- --runTestsByPath test/integration/worker.integration.spec.ts
# pnpm --filter api test:e2e -- --runTestsByPath test/unit/profits.service.spec.ts
# mblock API 클라이언트 유닛 테스트
# pnpm --filter @windsor/mblockapi test

> 큐 통합 테스트를 실행하려면 Redis 인스턴스가 필요합니다. 로컬에서 `docker run --rm -p 6379:6379 redis:7-alpine` 명령으로 빠르게 준비할 수 있습니다.

통합 테스트 `worker.integration.spec.ts`는 Prisma DB와 Redis가 모두 필요하므로 테스트 전 아래와 같이 로컬 리소스를 준비하세요.

```bash
# PostgreSQL (테스트 전용 DB)
docker run --rm -p 5432:5432 -e POSTGRES_PASSWORD=windsor -e POSTGRES_USER=windsor -e POSTGRES_DB=windsor postgres:15

# Redis
docker run --rm -p 6379:6379 redis:7-alpine

# 별도 터미널에서 통합 테스트 실행
DATABASE_URL="postgresql://windsor:windsor@localhost:5432/windsor?schema=public" \
  REDIS_URL="redis://localhost:6379" \
  pnpm --filter api test:e2e -- --runTestsByPath test/integration/worker.integration.spec.ts
```

## 운영 모니터링 메모
- 워커(`apps/worker`)는 BullMQ 기반이며 각 작업 완료 시 `console.info` 로그로 처리 건수를 남깁니다. 운영 환경에서는 해당 로그를 수집하여 실패 건수를 모니터링하세요.
- Redis 대기열 길이(BullMQ metrics)를 주기적으로 확인하고, 적체 시 알림을 받을 수 있도록 Grafana/CloudWatch 등과 연계하는 것을 권장합니다.
```

## 환경 변수
루트에 `.env` 파일을 두고 각 앱에서 `dotenv` 또는 Nest ConfigModule을 통해 사용합니다.

필수 키 예시:
- `DATABASE_URL` (PostgreSQL)
- `REDIS_URL`
- `MBLOCK_API_KEY`
- `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`
- `SMTP_PORT`, `SMTP_SECURE`
- `TELEGRAM_BOT_TOKEN`
- `JWT_SECRET`
- `TURNSTILE_SECRET_KEY`
- `TURNSTILE_VERIFY_URL`
- `TURNSTILE_BYPASS`
- `EMAIL_FROM`
- `OTP_ISSUER`

## 프로젝트 구조
```
apps/
  web/        # Next.js 사용자/관리자 웹앱
  api/        # NestJS API 서버
  worker/     # BullMQ 기반 워커
packages/
  core/       # DTO/유틸/공용 타입
  ui/         # UI 컴포넌트 & 테마
  mblockapi/  # mblock API 어댑터 (docs: `packages/mblockapi/README.md`)
infra/
  docker/     # docker-compose 등 인프라 스크립트
  k8s/        # 배포 템플릿 초안
prisma/
  schema.prisma
  seed.ts
  README.md
```

## 인증 흐름 개요
- 회원가입 시 비밀번호는 Argon2로 해시되며 고유 추천코드가 발급됩니다.
- 이메일 검증 코드는 6자리 숫자로 생성되어 `EmailVerification` 테이블에 저장되고 30분간 유효합니다.
- 이메일 인증을 통과해야만 JWT 로그인이 가능하며, 토큰은 `/auth/login`에서 발급됩니다.
- 보호된 API는 `Authorization: Bearer <token>` 헤더로 접근하며, Nest 가드에서 사용자의 `UserRole`을 확인합니다.
- Turnstile 토큰 검증과 인증 메일 발송, OTP 시크릿 생성은 Nest 서비스에서 추상화된 프로바이더를 통해 처리됩니다.
- Turnstile 비활성화(비밀키 미설정 또는 `TURNSTILE_BYPASS=true`) 시 검증을 건너뛰고 서버 로그에 경고가 남습니다.
- `OTP_ISSUER`와 SMTP 설정을 지정하면 OTP/이메일이 실제 서비스에 연동되며, 미설정 시 콘솔 로깅으로 대체됩니다.

## 다음 단계 제안
1. 각 앱/package에서 실제 의존성을 설치하고 코드 구현을 확장합니다.
2. Turnstile·OTP·이메일 발송 등 외부 연동 로직을 구현하고 통합 테스트를 추가합니다.
3. 보안/비밀키 관리를 위한 Vault 혹은 SSM 도입.
4. QA/테스트 전략 수립(Jest, Playwright 등).
5. profit-import/bonus-distribute 워커 완료 후 재무 리포트를 자동 생성하는 후속 작업을 고려하세요.
6. CI에서 PostgreSQL 컨테이너를 공유하므로 데이터 경합 가능성을 검토하고, 필요 시 테스트 DB를 분리하거나 마이그레이션 전용 워크플로우를 추가하세요.

---
요구사항 및 상세 동작은 `01 Winsorbroker_prd_design_v_0.md` 및 `02 Winsorbroker_schema_api_wireframe_v_0.1.md` 문서를 참고하세요.
