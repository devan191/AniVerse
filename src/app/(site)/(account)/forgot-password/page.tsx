import type { Metadata } from "next";
import { connection } from "next/server";
import { ForgotPassword } from "@/components/password-forms";
import { canSendMail } from "@/lib/mail";

export const metadata: Metadata = { title: "Forgotten password", robots: { index: false } };

export default async function Page() {
  await connection();
  return (
    <>
      <h1 className="title-type text-[clamp(2.2rem,5vw,3.6rem)]">Forgotten your password?</h1>
      {canSendMail()
        ? <ForgotPassword />
        : <p className="mt-3 text-soft">This site cannot send email yet, so passwords cannot be changed here for now.</p>}
    </>
  );
}
