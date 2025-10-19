# Prisma 마이그레이션 가이드

Prisma 스키마는 저장소 루트 `prisma/schema.prisma`에 위치합니다. 아래 절차로 데이터베이스 스키마를 생성/갱신하세요.

## 1. 환경 변수 준비
루트 `.env`에 `DATABASE_URL`을 설정합니다. 로컬 개발은 `infra/docker/docker-compose.yml`로 PostgreSQL을 실행한 뒤 다음 값을 사용할 수 있습니다.

```
DATABASE_URL="postgresql://windsor:windsor@localhost:5432/windsor?schema=public"
```

## 2. 마이그레이션 생성
새로운 모델을 추가했다면 아래 명령으로 마이그레이션을 생성합니다.

```bash
pnpm db:migrate -- --name <migration-name>
```

> 예: `pnpm db:migrate -- --name add-email-verification`

`prisma/migrations/<timestamp>_<name>/` 디렉터리에 SQL이 생성되며, 저장소에 커밋해야 합니다.

## 3. 클라이언트 생성
Prisma Client를 갱신하려면 다음 명령을 실행합니다.

```bash
pnpm db:generate
```

NestJS API, 워커 등에서 최신 타입이 반영됩니다.

## 4. 시드 데이터 주입(선택)
기본 관리자와 설정값은 `prisma/seed.ts`에 정의되어 있습니다. 다음 명령으로 실행할 수 있습니다.

```bash
pnpm --filter api prisma db seed
```

> `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PW_HASH` 환경 변수를 지정하면 관리자 계정 값을 커스터마이징할 수 있습니다.

## 알림
- 마이그레이션 실행 전에는 항상 최신 `main` 브랜치를 병합하고 충돌 여부를 확인하세요.
- 프로덕션 데이터베이스에 적용하기 전에 반드시 스테이징/테스트 환경에서 검증하세요.
- 마이그레이션 파일을 수동으로 수정할 필요가 없도록 가능한 Prisma CLI를 사용하세요.
