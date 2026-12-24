import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * With SMTP_URL set, sends through that mail server. While developing, and in
 * tests, mail is saved as text files instead, so nothing leaves the computer.
 */
const folder = process.env.MAIL_DIR || (process.env.NODE_ENV === "development" ? ".data/mail" : null);
const server = process.env.SMTP_URL;
export const canSendMail = () => Boolean(server ? process.env.MAIL_FROM : folder);

export async function sendMail({ to, subject, text }: { to: string; subject: string; text: string }) {
  if (server) {
    const { createTransport } = await import("nodemailer");
    await createTransport(server).sendMail({ from: process.env.MAIL_FROM, to, subject, text });
    return;
  }
  if (!folder) throw new Error("Set SMTP_URL and MAIL_FROM to send mail.");
  await mkdir(join(/* turbopackIgnore: true */ process.cwd(), folder), { recursive: true });
  const file = join(/* turbopackIgnore: true */ process.cwd(), folder, `${Date.now()}-${to.replace(/[^\w@.-]/g, "_")}.txt`);
  await writeFile(file, `To: ${to}\nSubject: ${subject}\n\n${text}\n`);
}
