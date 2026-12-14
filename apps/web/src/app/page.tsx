import Link from "next/link";

export default function Home() {
  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-6 py-24">
      <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">Restaurant Booking Platform</h1>
      <p className="text-lg text-stone-600">
        Restaurant discovery and table booking for Cambodia. Restaurant search and booking are not available yet; you
        can already create an account.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/register" className="rounded-lg bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-stone-800">
          Create an account
        </Link>
        <Link
          href="/register?type=owner"
          className="rounded-lg border border-stone-300 bg-white px-5 py-2.5 text-sm font-semibold text-stone-900 hover:bg-stone-50"
        >
          List your restaurant
        </Link>
      </div>
    </section>
  );
}
