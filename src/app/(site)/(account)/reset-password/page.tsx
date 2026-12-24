import type { Metadata } from "next";
import { ResetPassword } from "@/components/password-forms";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

export default async function Page({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  return (
    <>
      <h1 className="title-type text-[clamp(2.2rem,5vw,3.6rem)]">Choose a new password</h1>
      <ResetPassword token={typeof token === "string" ? token : null} />
    </>
  );
}
