import { BrandMark, BrandName } from "@/components/layout/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <aside className="flex flex-col justify-between bg-navy-900 px-6 py-8 text-navy-200 sm:px-10 lg:min-h-dvh lg:w-[42%] lg:max-w-[600px] lg:px-14 lg:py-14">
        <div className="flex items-center gap-3">
          <BrandMark size="lg" />
          <BrandName className="text-[30px]" />
        </div>
        <div className="mt-8 lg:mt-0">
          <div className="mb-7 hidden h-0.5 w-14 bg-gold-500 lg:block" />
          <h2 className="font-serif text-[30px] leading-[1.08] font-bold text-white lg:text-[46px]">Forum International Leadership</h2>
          <p className="mt-4 hidden max-w-md text-[16px] leading-relaxed text-navy-300 lg:block">
            Management &amp; Operations System — la plateforme de pilotage de l&apos;organisation du Forum international du leadership
            féminin.
          </p>
        </div>
        <p className="mt-6 hidden text-[12.5px] text-navy-400 lg:block">Accès réservé aux personnes autorisées par l&apos;administration.</p>
      </aside>
      <main className="flex flex-1 items-center justify-center bg-white px-6 py-10">
        <div className="w-full max-w-[400px]">{children}</div>
      </main>
    </div>
  );
}
