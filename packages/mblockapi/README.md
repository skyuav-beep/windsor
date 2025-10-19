# @windsor/mblockapi

mblock API(USDT 송금, 지갑 관리)를 호출하기 위한 경량 TypeScript 클라이언트입니다. `axios` 위에薄 래퍼를 제공하며, 통일된 오류 타입(`MblockApiError`)과 멱등 헤더 지원을 포함합니다.

## 설치
모노레포 내부에서는 pnpm 워크스페이스 의존성으로 이미 연결되어 있습니다. 외부 패키지로 배포하려면 `private` 플래그를 제거하고 npm publish 절차를 수행하세요.

## 사용 예시
```ts
import { MblockApiClient, MblockApiError } from '@windsor/mblockapi';

const client = new MblockApiClient({
  baseURL: process.env.MBLOCK_BASE_URL!,
  apiKey: process.env.MBLOCK_API_KEY!,
  timeoutMs: 15_000
});

async function payout() {
  try {
    const { txHash } = await client.sendUSDT({
      fromWalletId: 'wallet-123',
      to: '0xRecipient',
      amount: '100',
      idempotencyKey: 'withdrawal-42'
    });
    console.log('Transfer complete:', txHash);
  } catch (error) {
    if (error instanceof MblockApiError) {
      console.error('mblock error', error.code, error.status, error.message);
      return;
    }
    throw error;
  }
}
```

## 오류 처리
서버가 `{ error: { code, message, retryAfter } }` 형태의 페이로드를 반환하면 `MblockApiError`로 변환됩니다. HTTP/네트워크 오류도 동일한 클래스 형태로 감싸기 때문에 호출 측에서는 `instanceof` 체크로 분기할 수 있습니다.

## 테스트
```bash
pnpm --filter @windsor/mblockapi test
```
`axios-mock-adapter`를 사용해 API 호출을 모킹합니다.

## 향후 개선 아이디어
- OpenAPI 스펙을 기반으로 한 타입 자동 생성
- axios retry/backoff 정책 내장
- mblockapi 서버의 health/status 체크 API 래핑
