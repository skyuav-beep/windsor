# Windsor Broker K8s 매니페스트 초안

- `api-deployment.yaml`: NestJS API 서버
- `web-deployment.yaml`: Next.js 프론트엔드 (Static/SSG 기준)
- `worker-deployment.yaml`: BullMQ 워커
- `redis.yaml`, `postgres.yaml`: 상태 저장 서비스 (관리형 서비스 사용 권장)

> 실제 배포 시 Helm 차트 혹은 Kustomize로 전환하고, Sealed Secrets/Vault로 비밀 값을 관리하세요.
