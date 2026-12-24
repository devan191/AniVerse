"use client";

import { createAuthClient } from "better-auth/client";
import Link from "next/link";
import { useState } from "react";
import { useReady } from "@/lib/ready";
import { rememberViewer } from "@/lib/viewer";

const auth = createAuthClient();
const link = "font-bold text-ink underline underline-offset-4";
const trouble = (status: number | undefined) =>
  status === 429 ? "Too many tries. Wait a while, then try again." : "The sign-in service did not answer. Try again in a moment.";

export function ForgotPassword() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ready = useReady();
  const [error, setError] = useState<string | null>(null);
  if (sentTo)
    return <p role="status" className="mt-5 text-lg">If <strong>{sentTo}</strong> has an account, a link is on its way. It works for one hour. Look in your spam folder too.</p>;
  return (
    <form
      method="post"
      className="mt-6 grid gap-5"
      onSubmit={async (event) => {
        event.preventDefault();
        const email = String(new FormData(event.currentTarget).get("email")).trim();
        setBusy(true);
        setError(null);
        const { error: problem } = await auth.requestPasswordReset({ email });
        setBusy(false);
        if (problem) setError(trouble(problem.status));
        else setSentTo(email);
      }}
    >
      <p className="text-soft">Tell us the email you signed up with, and we will send you a link to choose a new one.</p>
      <label className="grid gap-1.5 font-bold">Email<input name="email" type="email" required autoComplete="email" className="field" /></label>
      {error && <p role="alert" className="text-alert">{error}</p>}
      <button disabled={busy || !ready} className="button button-main">Send the link</button>
      <p className="text-soft">Remembered it? <Link href="/sign-in" className={link}>Sign in</Link></p>
    </form>
  );
}

export function ResetPassword({ token }: { token: string | null }) {
  const [state, setState] = useState<"ready" | "done" | "expired">(token ? "ready" : "expired");
  const [busy, setBusy] = useState(false);
  const ready = useReady();
  const [error, setError] = useState<string | null>(null);
  if (state === "expired")
    return <p role="alert" className="mt-5 text-lg">This link has expired or was already used. <Link href="/forgot-password" className={link}>Ask for a new one</Link></p>;
  if (state === "done")
    return <p role="status" className="mt-5 text-lg">Your new password is set, and every device has been signed out. <Link href="/sign-in" className={link}>Sign in</Link></p>;
  return (
    <form
      method="post"
      className="mt-6 grid gap-5"
      onSubmit={async (event) => {
        event.preventDefault();
        const newPassword = String(new FormData(event.currentTarget).get("password")).trim();
        setBusy(true);
        setError(null);
        const { error: problem } = await auth.resetPassword({ newPassword, token: token! });
        setBusy(false);
        if (problem?.code === "INVALID_TOKEN") setState("expired");
        else if (problem) setError(problem.status === 400 && problem.message ? problem.message : trouble(problem.status));
        else { rememberViewer(null); setState("done"); }
      }}
    >
      <label className="grid gap-1.5 font-bold">New password
        <input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" className="field" aria-describedby="password-help" />
        <span id="password-help" className="text-sm font-normal text-soft">At least 8 characters.</span>
      </label>
      {error && <p role="alert" className="text-alert">{error}</p>}
      <button disabled={busy || !ready} className="button button-main">Save new password</button>
    </form>
  );
}
