import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailPayload, EmailProvider } from '@windsor/core';
import { createTransport, Transporter } from 'nodemailer';

class ConsoleEmailProvider implements EmailProvider {
  private readonly logger = new Logger(ConsoleEmailProvider.name);

  async send(payload: EmailPayload): Promise<void> {
    this.logger.log(`Email to ${payload.to}: ${payload.subject}`);
    this.logger.debug(payload.text);
  }
}

class SmtpEmailProvider implements EmailProvider {
  private readonly transporter: Transporter;

  constructor(options: { host: string; port: number; secure: boolean; user?: string; pass?: string }) {
    this.transporter = createTransport({
      host: options.host,
      port: options.port,
      secure: options.secure,
      auth: options.user
        ? {
            user: options.user,
            pass: options.pass
          }
        : undefined
    });
  }

  async send(payload: EmailPayload): Promise<void> {
    await this.transporter.sendMail({
      from: payload.from,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
      html: payload.html
    });
  }
}

@Injectable()
export class EmailService {
  private readonly provider: EmailProvider;
  private readonly fromAddress: string;
  private readonly logger = new Logger(EmailService.name);

  constructor(private readonly config: ConfigService) {
    this.fromAddress = this.config.get<string>('EMAIL_FROM') ?? 'no-reply@windsor.local';
    const host = this.config.get<string>('SMTP_HOST');
    const port = this.config.get<number>('SMTP_PORT');

    if (host && port) {
      const secure = this.config.get<string>('SMTP_SECURE', 'false') === 'true' || Number(port) === 465;
      const user = this.config.get<string>('SMTP_USER');
      const pass = this.config.get<string>('SMTP_PASS');
      this.provider = new SmtpEmailProvider({ host, port: Number(port), secure, user, pass });
      this.logger.log(`SMTP provider configured for ${host}:${port}`);
    } else {
      this.provider = new ConsoleEmailProvider();
      this.logger.warn('SMTP configuration missing. Falling back to console logger.');
    }
  }

  async sendVerificationEmail(to: string, code: string): Promise<void> {
    const subject = '[Windsor Broker] 이메일 인증 코드';
    const text = `안녕하세요. 인증 코드는 ${code} 입니다. 30분 이내에 입력해주세요.`;
    await this.provider.send({
      from: this.fromAddress,
      to,
      subject,
      text,
      html: `<p>${text}</p>`
    });
  }
}
