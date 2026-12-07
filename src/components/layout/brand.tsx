import { cn } from "@/components/ui";

export function BrandMark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const s = { sm: "size-8 text-[19px]", md: "size-9 text-[22px]", lg: "size-12 text-[28px]" }[size];
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-lg border-[1.5px] border-gold-500 font-serif font-bold text-gold-500", s)} aria-hidden>
      F
    </span>
  );
}

export function BrandName({ className }: { className?: string }) {
  return <span className={cn("font-serif font-bold tracking-[0.08em] text-white", className)}>FILFOS</span>;
}
