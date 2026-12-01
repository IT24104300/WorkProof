import nodemailer from 'nodemailer';
import { env } from '../../config/env';
import { logger, maskEmail } from '../../common/logger';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/** Vendor-neutral email port (spec §11: providers behind adapters). */
export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

/** Emails "sent" in tests, newest last. Tests read links (verify, reset) from here. */
export const sentEmails: EmailMessage[] = [];

function createSender(): EmailSender {
  switch (env.EMAIL_TRANSPORT) {
    case 'memory':
      return {
        async send(message) {
          sentEmails.push(message);
        },
      };
    case 'smtp': {
      if (!env.SMTP_URL) throw new Error('EMAIL_TRANSPORT=smtp needs SMTP_URL');
      const transport = nodemailer.createTransport(env.SMTP_URL);
      return {
        async send(message) {
          await transport.sendMail({ from: env.EMAIL_FROM, ...message });
        },
      };
    }
    case 'log':
      return {
        // Local development without a mail server: the full text (with links) is
        // printed so the developer can click through. Never use in production.
        async send(message) {
          logger.info(
            { to: maskEmail(message.to), subject: message.subject },
            `Email (not sent, EMAIL_TRANSPORT=log):\n${message.text}`,
          );
        },
      };
  }
}

export const email: EmailSender = createSender();
