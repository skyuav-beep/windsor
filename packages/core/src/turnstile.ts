export interface TurnstileVerifyRequest {
  secretKey: string;
  responseToken: string;
  remoteIp?: string;
}

export interface TurnstileVerifyResult {
  success: boolean;
  challenge_ts?: string;
  hostname?: string;
  'error-codes'?: string[];
  action?: string;
  cdata?: string;
}

export interface TurnstileProvider {
  verify(input: TurnstileVerifyRequest): Promise<TurnstileVerifyResult>;
}
