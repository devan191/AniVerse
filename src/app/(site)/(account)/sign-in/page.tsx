import type { Metadata } from "next";
import { AccountForm } from "@/components/account-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function Page({ searchParams }: PageProps<"/sign-in">) {
  const { next } = await searchParams;
  return (
    <>
      <h1 className="title-type text-[clamp(2.2rem,5vw,3.6rem)]">Welcome back</h1>
      <p className="mt-3 text-soft">Your list, ratings and reviews are where you left them.</p>
      <AccountForm mode="sign-in" next={typeof next === "string" ? next : undefined} />
    </>
  );
}
