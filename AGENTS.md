# AGENTS

## 프로젝트 개요
- Windsor Broker 모노레포로 웹(`apps/web`), API(`apps/api`), 워커(`apps/worker`) 앱과 공용 패키지(`packages/*`)를 한 저장소에서 관리합니다.
- 프론트엔드는 Next.js 14 + React 18, 백엔드는 NestJS 10 + Prisma, 워커는 BullMQ 기반 NestJS로 구현됩니다.
- 패키지 관리는 `pnpm` 워크스페이스와 Turborepo를 사용하며, 공용 Prisma 스키마는 `prisma/`에 있습니다.

## 커뮤니케이션 & 일반 원칙
- 별도 요청이 없으면 모든 에이전트 답변은 한국어로 제공합니다.
- 변경 요약, 영향 범위, 필요한 후속 조치가 있다면 간결하게 함께 전달합니다.
- 사용자 로컬 변경 사항이나 비밀 정보(`.env` 등)는 수정하거나 노출하지 않습니다.

## 개발 환경
- 권장 Node.js 버전은 20 LTS 이상이며, `pnpm@9`를 사용합니다. 필요 시 `corepack enable` 후 `corepack prepare pnpm@9.6.0 --activate`로 버전을 맞춥니다.
- 의존성 설치는 항상 루트에서 `pnpm install`을 사용하고, 개별 앱/패키지 작업 시 `pnpm --filter <name>` 패턴을 활용합니다.
- 환경 변수는 루트 `.env`에서 관리합니다. 새 변수 추가 시 반드시 README와 해당 앱의 설정 모듈에서 동기화 여부를 확인합니다.

## 주요 스크립트
- `pnpm dev:web` / `pnpm dev:api` / `pnpm dev:worker`: 각 앱 개발 서버.
- `pnpm build`: Turborepo를 통해 전 앱/패키지 빌드.
- `pnpm lint`: 설정된 ESLint 작업 실행.
- `pnpm format`: Prettier로 전체 포맷. 자동 생성 파일에는 실행을 피하세요.

## 코드 작성 지침
- TypeScript 기반이며, 각 앱의 `tsconfig.json`을 확인해 경로 별칭(`@/`, `@core/*` 등)을 준수합니다.
- UI 작업은 가급적 `packages/ui`에 공용 컴포넌트로 추출하고, 도메인 로직/DTO/유틸은 `packages/core`에 정리합니다.
- API/워커에서 Prisma 스키마를 수정할 경우 `prisma/schema.prisma`를 변경한 뒤 마이그레이션 전략과 시드(`prisma/seed.ts`)에 미치는 영향을 검토합니다.
- 코드 스타일은 Prettier 기본값을 따르고, ESLint 경고가 없는지 확인합니다. 테스트 도입 시 Jest/Playwright 사용을 권장합니다(현재 정식 테스트 스크립트 없음).

## 작업 가이드 & 체크리스트
- 루트 `TASKS.md`에 작업 유형별(공통 준비, 기능 개발, 버그 수정, 인프라/데이터, 릴리스, 회고) 체크리스트 템플릿이 정리되어 있습니다.
- 새 작업을 시작할 때 해당 템플릿을 이슈/PR 본문에 복사하고 각 단계 완료 시 체크박스를 업데이트합니다. 진행 상황 공유 시에도 동일한 체크리스트를 사용합니다.
- 프로젝트 내 Task 항목은 체크리스트 필드를 그대로 사용할 수 있도록 구성되어 있으므로, 새 Task를 만들 때 `TASKS.md` 템플릿을 그대로 붙여 넣고 작업 단계가 끝날 때마다 체크 상태를 즉시 반영합니다. 체크리스트와 실제 진행 상황이 어긋나면 Task와 PR 설명을 모두 업데이트합니다.
- 체크리스트는 구현·테스트·문서 업데이트와 같은 필수 단계를 빠뜨리지 않도록 하기 위한 최소 기준입니다. 추가 작업 항목이 생기면 템플릿에 주석을 달거나 TASKS.md를 보강합니다.
- 작업이 끝나면 회고 섹션을 통해 개선점을 기록하고, 필요한 문서 수정이 있다면 즉시 반영합니다.

## 참고 자료 및 문서
- 도메인 요구사항과 상세 흐름은 루트의 `01 Winsorbroker_prd_design_v_0.md` 및 `02 Winsorbroker_schema_api_wireframe_v_0.1.md` 문서를 참고합니다.
- 인프라 관련 초안은 `infra/` 디렉터리에 있으며, Docker/K8s 정의는 실험적인 상태이므로 수정 시 주석과 문서를 보강합니다.

## 작업 시 유의사항
- 모노레포 특성상 변경 범위를 명확히 하기 위해 작업 전후 `pnpm lint`와 필요한 앱만 선택해 `pnpm --filter <target> build` 등을 실행해 검증합니다.
- 데이터베이스/Redis 연결이 필요한 기능 테스트는 로컬 개발 환경에서만 수행하며, 샌드박스나 스테이징 URL을 하드코딩하지 않습니다.
- 새로운 스크립트나 툴을 도입할 때는 루트 `package.json`과 관련 문서(README 혹은 이 파일)에 사용법을 업데이트합니다.
