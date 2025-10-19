import { ConfigService } from '@nestjs/config';
import { authenticator } from 'otplib';
import { PrismaService } from '../../src/prisma/prisma.service';
import { OtpService } from '../../src/common/services/otp.service';

describe('OtpService', () => {
  const prismaMock = {
    user: {
      findUnique: jest.fn(),
      update: jest.fn()
    }
  } as unknown as PrismaService;

  const configMock = {
    get: <T>(key: string, defaultValue?: T) =>
      (key === 'OTP_ISSUER' ? ('Custom Issuer' as T) : (defaultValue as T))
  } as unknown as ConfigService;

  let service: OtpService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new OtpService(prismaMock, configMock);
  });

  it('generates secret and updates user with issuer applied', async () => {
    prismaMock.user.findUnique = jest.fn().mockResolvedValue({ id: 'user-1', email: 'user@example.com' });
    prismaMock.user.update = jest.fn().mockResolvedValue(undefined);

    const result = await service.generateSecret('user-1');

    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: expect.objectContaining({ otpSecret: expect.any(String), otpEnabled: false })
    });

    expect(result.secret).toBeDefined();
    expect(result.otpauthUrl).toContain('Custom%20Issuer');
  });

  it('throws if user missing during generateSecret', async () => {
    prismaMock.user.findUnique = jest.fn().mockResolvedValue(null);

    await expect(service.generateSecret('missing')).rejects.toThrow('USER_NOT_FOUND');
  });

  it('verifies OTP code and enables flag', async () => {
    const secret = authenticator.generateSecret();
    const token = authenticator.generate(secret);
    prismaMock.user.findUnique = jest
      .fn()
      .mockResolvedValue({ id: 'user-1', email: 'user@example.com', otpSecret: secret, otpEnabled: false });
    prismaMock.user.update = jest.fn().mockResolvedValue(undefined);

    await expect(service.verify('user-1', token)).resolves.toBeUndefined();
    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { otpEnabled: true }
    });
  });

  it('throws when OTP not set', async () => {
    prismaMock.user.findUnique = jest.fn().mockResolvedValue({ id: 'user-1', email: 'user@example.com', otpSecret: null });

    await expect(service.verify('user-1', '000000')).rejects.toThrow('OTP_NOT_SETUP');
  });
});
