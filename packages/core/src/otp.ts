export interface OtpProvider {
  generateSecret(userId: string): Promise<{ secret: string; otpauthUrl: string }>;
  verifyCode(userId: string, code: string): Promise<boolean>;
}
