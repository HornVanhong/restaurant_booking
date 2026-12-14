export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="font-serif text-3xl tracking-tight text-stone-900">{title}</h1>
      {subtitle && <p className="mt-2 text-stone-600">{subtitle}</p>}
      <div className="mt-8 rounded-3xl border border-stone-200 bg-white p-5 shadow-lift sm:p-8">{children}</div>
    </div>
  );
}
