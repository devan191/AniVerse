import type { Metadata } from "next";
import { AccountForm } from "@/components/account-form";

export const metadata: Metadata = { title: "Create an account" };

export default async function Page({ searchParams }: PageProps<"/sign-up">) {
  const { next } = await searchParams;
  return (
    <>
      <h1 className="title-type text-[clamp(2.2rem,5vw,3.6rem)]">Join AniVerse</h1>
      <p className="mt-3 text-soft">Rate what you have seen, keep a list, and argue about endings.</p>
      <AccountForm mode="sign-up" next={typeof next === "string" ? next : undefined} />
    </>
  );
}
