import axios, { AxiosInstance, AxiosError } from 'axios';

export interface MblockApiClientOptions {
  baseURL: string;
  apiKey: string;
  timeoutMs?: number;
  httpClient?: AxiosInstance;
}

export interface MblockApiErrorPayload {
  code?: string;
  message?: string;
  retryAfter?: number;
}

export class MblockApiError extends Error {
  readonly status?: number;
  readonly code?: string;
  readonly retryAfter?: number;

  constructor(message: string, options: { status?: number; code?: string; retryAfter?: number; cause?: unknown }) {
    super(message, { cause: options.cause });
    this.name = 'MblockApiError';
    this.status = options.status;
    this.code = options.code;
    this.retryAfter = options.retryAfter;
  }
}

export class MblockApiClient {
  private readonly http: AxiosInstance;

  constructor(options: MblockApiClientOptions) {
    this.http = options.httpClient ??
      axios.create({
        baseURL: options.baseURL,
        timeout: options.timeoutMs ?? 30_000
      });

    this.http.defaults.headers.common['X-API-Key'] = options.apiKey;
  }

  async createAddress(label: string): Promise<{ walletId: string; address: string }> {
    return this.request(() => this.http.post('/wallets', { label }));
  }

  async getBalance(walletId: string, asset: 'BNB' | 'USDT'): Promise<{ asset: string; balance: string }> {
    return this.request(() =>
      this.http.get(`/wallets/${walletId}/balance`, {
        params: { asset }
      })
    );
  }

  async estimateGasUSDT(payload: {
    fromWalletId: string;
    to: string;
    amount: string;
  }): Promise<{ estimatedGasBNB: string }> {
    return this.request(() =>
      this.http.post('/tx/estimate', {
        ...payload,
        asset: 'USDT'
      })
    );
  }

  async sendUSDT(payload: {
    fromWalletId: string;
    to: string;
    amount: string;
    idempotencyKey?: string;
  }): Promise<{ txHash: string }> {
    const headers = payload.idempotencyKey
      ? { 'Idempotency-Key': payload.idempotencyKey }
      : undefined;
    return this.request(() =>
      this.http.post(
        '/tx/send',
        {
          fromWalletId: payload.fromWalletId,
          to: payload.to,
          asset: 'USDT',
          amount: payload.amount
        },
        { headers }
      )
    );
  }

  private async request<T>(factory: () => Promise<{ data: T }>): Promise<T> {
    try {
      const { data } = await factory();
      return data;
    } catch (error) {
      throw this.toMblockError(error);
    }
  }

  private toMblockError(error: unknown): MblockApiError {
    if (axios.isAxiosError(error)) {
      const response = error.response;
      const payload = (response?.data?.error ?? {}) as MblockApiErrorPayload;
      const message = payload.message ?? error.message;
      return new MblockApiError(message, {
        status: response?.status,
        code: payload.code,
        retryAfter: payload.retryAfter,
        cause: error
      });
    }

    if (error instanceof Error) {
      return new MblockApiError(error.message, { cause: error });
    }

    return new MblockApiError('Unknown mblockapi error', { cause: error });
  }
}
