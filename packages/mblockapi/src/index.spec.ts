import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import { MblockApiClient, MblockApiError } from './index';

describe('MblockApiClient', () => {
  const baseURL = 'https://api.example.com';
  const apiKey = 'test-key';
  let mock: MockAdapter;
  let client: MblockApiClient;

  beforeEach(() => {
    mock = new MockAdapter(axios);
    client = new MblockApiClient({ baseURL, apiKey, httpClient: axios });
  });

  afterEach(() => {
    mock.reset();
    delete (axios.defaults.headers.common as Record<string, unknown>)['X-API-Key'];
  });

  it('sends requests with API key header', async () => {
    mock.onPost('/wallets').reply(config => {
      expect(config.headers?.['X-API-Key']).toBe(apiKey);
      return [200, { walletId: 'w1', address: '0x123' }];
    });

    const result = await client.createAddress('label');
    expect(result).toEqual({ walletId: 'w1', address: '0x123' });
  });

  it('propagates idempotency key header on sendUSDT', async () => {
    mock.onPost('/tx/send').reply(config => {
      expect(config.headers?.['Idempotency-Key']).toBe('job-1');
      return [200, { txHash: '0xabc' }];
    });

    const result = await client.sendUSDT({
      fromWalletId: 'wallet-1',
      to: '0xabc',
      amount: '100',
      idempotencyKey: 'job-1'
    });

    expect(result).toEqual({ txHash: '0xabc' });
  });

  it('wraps API errors as MblockApiError', async () => {
    mock.onPost('/tx/send').reply(400, {
      error: {
        code: 'INSUFFICIENT_FUNDS',
        message: 'Not enough balance',
        retryAfter: 10
      }
    });

    await expect(
      client.sendUSDT({ fromWalletId: 'wallet-1', to: '0xabc', amount: '10' })
    ).rejects.toMatchObject({
      name: 'MblockApiError',
      code: 'INSUFFICIENT_FUNDS',
      retryAfter: 10,
      status: 400
    });
  });
});
