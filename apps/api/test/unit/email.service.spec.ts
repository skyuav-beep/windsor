import { ConfigService } from '@nestjs/config';
import { EmailService } from '../../src/common/services/email.service';

jest.mock('nodemailer', () => {
  const sendMail = jest.fn().mockResolvedValue(undefined);
  return {
    __esModule: true,
    default: {
      createTransport: jest.fn().mockReturnValue({ sendMail })
    },
    createTransport: jest.fn().mockReturnValue({ sendMail })
  };
});

const nodemailer = jest.requireMock('nodemailer');

describe('EmailService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const createConfig = (values: Record<string, unknown>) =>
    ({
      get: <T>(key: string, defaultValue?: T) =>
        (key in values ? (values[key] as T) : (defaultValue as T))
    }) as unknown as ConfigService;

  it('uses SMTP transporter when host/port provided', async () => {
    const service = new EmailService(
      createConfig({
        SMTP_HOST: 'smtp.example.com',
        SMTP_PORT: 465,
        SMTP_USER: 'user',
        SMTP_PASS: 'pass',
        SMTP_SECURE: 'true',
        EMAIL_FROM: 'no-reply@example.com'
      })
    );

    await service.sendVerificationEmail('alice@example.com', '123456');

    expect(nodemailer.createTransport).toHaveBeenCalledWith({
      host: 'smtp.example.com',
      port: 465,
      secure: true,
      auth: { user: 'user', pass: 'pass' }
    });

    const sendMail = nodemailer.createTransport.mock.results[0].value.sendMail as jest.Mock;
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'no-reply@example.com',
        to: 'alice@example.com',
        subject: expect.stringContaining('이메일 인증 코드')
      })
    );
  });

  it('falls back to console provider when SMTP config missing', async () => {
    const service = new EmailService(createConfig({ EMAIL_FROM: 'no-reply@example.com' }));

    await expect(service.sendVerificationEmail('bob@example.com', '654321')).resolves.toBeUndefined();

    expect(nodemailer.createTransport).not.toHaveBeenCalled();
  });
});
