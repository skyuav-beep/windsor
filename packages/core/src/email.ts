export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
  from?: string;
  html?: string;
}

export interface EmailProvider {
  send(payload: EmailPayload): Promise<void>;
}
