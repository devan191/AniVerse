import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Privacy notice", description: "What AniVerse keeps about you, why, for how long, and how to remove it." };

/** Change this, and the date, whenever the site starts keeping or sending something new. */
const UPDATED = "24 December 2026";
const contact = process.env.CONTACT_EMAIL;

const KEPT = [
  ["Name, email and password", "To let you sign in, and to show your name next to what you write. Your email is never shown. The password is stored only in scrambled form, so nobody can read it.", "Until you delete your account"],
  ["Ratings, reviews, comments, likes and list", "To show them on the site and count them in averages. Reviews and comments are public. Your list is not.", "Until you remove them or delete your account"],
  ["Sign-ins: network address and browser type", "To keep you signed in and notice misuse.", "Up to 7 days after your last visit"],
  ["Network address, while signing in or signing up", "To stop people from guessing passwords.", "About a day"],
  ["Reports you send", "So that a moderator can decide. The writer never sees who reported them.", "Until you, or the writer, delete the account or the text"],
] as const;

export default function Privacy() {
  return (
    <div className="page pt-8">
      <h1 className="title-type text-[clamp(2rem,4vw,3.2rem)]">Privacy notice</h1>
      <p className="mt-3 max-w-prose text-soft">Last changed on {UPDATED}. AniVerse is a personal project with no adverts, no tracking and nothing for sale.</p>

      <Part title="What we keep">
        <p>You can look around without an account, and then we keep nothing about you. If you create one, we keep this:</p>
        <dl className="mt-4 divide-y divide-white/12 border-y border-white/12">
          {KEPT.map(([what, why, until]) => (
            <div key={what} className="grid gap-x-8 gap-y-1 py-4 md:grid-cols-[16rem_1fr_15rem]">
              <dt className="font-black">{what}</dt><dd>{why}</dd><dd className="text-soft">{until}</dd>
            </div>
          ))}
        </dl>
      </Part>
      <Part title="What stays in your browser">
        <p>One cookie keeps you signed in. Your browser also remembers your name, to show it at once, and where you stopped in a film. None of it is used to follow you to other sites.</p>
      </Part>
      <Part title="Who else is involved">
        <p>
          Trailers load from YouTube once you press play, and films from Wikimedia Commons. As with any website, they see your network address when that happens. Posters and stills are Kitsu’s, but reach you through our own server, so Kitsu does not see you.
          The companies that run our server, database and mail handle data for us. We do not sell or give your data to anyone else.
        </p>
      </Part>
      <Part title="Seeing, correcting and deleting it">
        <p>
          <Link href="/library" className="underline underline-offset-4 hover:text-tint">My list</Link> shows what we hold about you, and you can change or remove your ratings, reviews and comments on each anime’s page.
          “Delete account” on the same page removes your account and everything you wrote, at once and for good.
        </p>
        {contact && <p className="mt-3">For a copy of your data, a correction or a question, write to <a href={`mailto:${contact}`} className="underline underline-offset-4 hover:text-tint">{contact}</a>.</p>}
      </Part>
    </div>
  );
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section aria-label={title} className="mt-10"><h2 className="heading">{title}</h2><div className="mt-2 max-w-5xl [&>p]:max-w-prose">{children}</div></section>
);
