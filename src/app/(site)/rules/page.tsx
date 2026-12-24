import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Community rules", description: "What is welcome in reviews and comments, and what gets hidden." };

const RULES = [
  ["Argue about the anime, not the person.", "Insults, threats, harassment and hate towards any group are hidden."],
  ["Mark your spoilers.", "Tick “Contains spoilers”, so people can choose to look."],
  ["No advertising.", "That includes repeating the same message and posting links to sell something."],
  ["No links to pirated episodes.", "Point people to the services listed on each page instead."],
  ["Keep private things private.", "Do not post anyone’s address, phone number or messages, including your own."],
  ["Nothing sexual, above all about characters who are children.", "This is hidden at once and the account is blocked."],
] as const;

export default function Rules() {
  return (
    <div className="page pt-8">
      <h1 className="title-type text-[clamp(2rem,4vw,3.2rem)]">Community rules</h1>
      <ul className="mt-6 max-w-3xl divide-y divide-white/12 border-y border-white/12">
        {RULES.map(([rule, why]) => <li key={rule} className="py-4"><p className="text-lg font-black">{rule}</p><p className="mt-1 text-soft">{why}</p></li>)}
      </ul>
      <h2 className="mt-10 heading">When something breaks them</h2>
      <p className="mt-2 max-w-prose">
        Choose “Report” next to a review or comment. The writer is not told who sent the report. If three people report the same thing, it is hidden until a moderator has looked at it.
        A moderator can hide it for good or put it back, and can stop an account from posting. The writer can still see what was hidden.
      </p>
      <p className="mt-4 max-w-prose">How we handle what you write and tell us is in the <Link href="/privacy" className="underline underline-offset-4 hover:text-tint">privacy notice</Link>.</p>
    </div>
  );
}
