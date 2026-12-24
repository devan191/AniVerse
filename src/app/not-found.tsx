import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page grid min-h-dvh content-center gap-5">
      <h1 className="title-type text-[clamp(2.2rem,5vw,4rem)]">There is nothing at this address</h1>
      <p className="text-soft">The title may have moved. Searching for it by name usually finds it.</p>
      <Link href="/browse" className="justify-self-start rounded-full bg-ink px-6 py-3 font-bold text-stage">Browse anime</Link>
    </main>
  );
}
