import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env.js";

export type Mail = { to: string; subject: string; text: string; html: string };

/** Tests read sent mail from here instead of an SMTP server. */
export const testOutbox: Mail[] = [];

export function isMailConfigured(): boolean {
  return env.NODE_ENV === "test" || Boolean(env.SMTP_USER && env.SMTP_PASS);
}

let transporter: Transporter | undefined;

export async function sendMail(mail: Mail): Promise<void> {
  if (env.NODE_ENV === "test") {
    testOutbox.push(mail);
    return;
  }
  if (!env.SMTP_USER || !env.SMTP_PASS) throw new Error("Email is not configured (SMTP_USER / SMTP_PASS)");

  transporter ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465, // 465 is TLS from the start; 587 upgrades with STARTTLS
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
  await transporter.sendMail({ from: env.MAIL_FROM ?? `MindVault AI <${env.SMTP_USER}>`, ...mail });
}

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]!);
