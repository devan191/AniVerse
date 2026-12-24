"use client";

import { createAuthClient } from "better-auth/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useReady } from "@/lib/ready";
import { rememberViewer } from "@/lib/viewer";

const auth = createAuthClient();

/** Only sends people back to pages on this site. */
const safe = (next: string | undefined) => (next && /^\/(?![/\\])/.test(next) ? next : "/library");

export function AccountForm({ mode, next }: { mode: "sign-in" | "sign-up"; next?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ready = useReady();
  const joining = mode === "sign-up";
  const other = `${joining ? "/sign-in" : "/sign-up"}${next ? `?next=${encodeURIComponent(next)}` : ""}`;
  return (
    <form
      method="post"
      className="mt-8 grid gap-5"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const [name, email, password] = ["name", "email", "password"].map((field) => String(form.get(field) ?? "").trim());
        setBusy(true);
        setError(null);
        const { data, error: problem } = joining
          ? await auth.signUp.email({ name: name!, email: email!, password: password! })
          : await auth.signIn.email({ email: email!, password: password! });
        if (problem || !data) {
          setBusy(false);
          setError(
            problem?.status === 429 ? "Too many tries. Wait a minute, then try again."
              : problem?.code?.startsWith("USER_ALREADY_EXISTS") ? "There is already an account with this email. Sign in instead."
              : problem?.status === 401 ? "That email and password do not match an account."
              : problem?.status && problem.status < 500 && problem.message ? problem.message
              : "The sign-in service did not answer. Try again in a moment.",
          );
          return;
        }
        rememberViewer(data.user);
        router.push(safe(next));
      }}
    >
      {joining && (
        <label className="grid gap-1.5 font-bold">Name
          <input name="name" required minLength={2} maxLength={40} autoComplete="nickname" className="field" aria-describedby="name-help" />
          <span id="name-help" className="text-sm font-normal text-soft">Shown next to your reviews and comments.</span>
        </label>
      )}
      <label className="grid gap-1.5 font-bold">Email
        <input name="email" type="email" required autoComplete="email" className="field" />
      </label>
      <label className="grid gap-1.5 font-bold">Password
        <input name="password" type="password" required minLength={8} maxLength={128} autoComplete={joining ? "new-password" : "current-password"} className="field" aria-describedby={joining ? "password-help" : undefined} />
        {joining && <span id="password-help" className="text-sm font-normal text-soft">At least 8 characters.</span>}
      </label>
      {joining
        ? <p className="text-sm text-soft">By joining you agree to the <Link href="/rules" prefetch={false} className="text-ink underline underline-offset-4">community rules</Link>. The <Link href="/privacy" prefetch={false} className="text-ink underline underline-offset-4">privacy notice</Link> says what we keep about you.</p>
        : <p className="-mt-2 text-sm"><Link href="/forgot-password" prefetch={false} className="inline-block py-1 text-soft underline underline-offset-4 hover:text-ink">Forgotten your password?</Link></p>}
      {error && <p role="alert" className="text-alert">{error}</p>}
      <button disabled={busy || !ready} className="button button-main mt-1">{joining ? "Create account" : "Sign in"}</button>
      <p className="text-soft">{joining ? "Already have an account?" : "New here?"} <Link href={other} className="font-bold text-ink underline underline-offset-4">{joining ? "Sign in" : "Create an account"}</Link></p>
    </form>
  );
}

export function SignOut() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const leave = () => { rememberViewer(null); router.push("/"); router.refresh(); };
  return (
    <div className="flex flex-wrap items-end gap-3">
      <button type="button" className="button button-quiet" onClick={async () => { await auth.signOut(); leave(); }}>Sign out</button>
      {confirming ? (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            const password = String(new FormData(event.currentTarget).get("password"));
            const { error: problem } = await auth.deleteUser({ password });
            if (problem) setError("That password is not right, so nothing was deleted.");
            else leave();
          }}
        >
          <label className="grid gap-1 text-sm">Password, to delete your account, list and reviews for good
            <input name="password" type="password" required autoComplete="current-password" className="field" />
          </label>
          <button className="button bg-alert text-black">Delete for good</button>
          <button type="button" className="button button-quiet" onClick={() => setConfirming(false)}>Keep it</button>
          {error && <p role="alert" className="text-alert">{error}</p>}
        </form>
      ) : (
        <button type="button" className="button text-soft hover:text-ink" onClick={() => setConfirming(true)}>Delete account</button>
      )}
    </div>
  );
}
