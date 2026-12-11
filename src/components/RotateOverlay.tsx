import { Smartphone } from "lucide-react";
import { useLanguage } from "@/hooks/useLanguage";

export function RotateOverlay() {
  const { t } = useLanguage();

  return (
    <div
      role="dialog"
      aria-live="polite"
      className="fixed inset-0 z-50 hidden items-center justify-center bg-[radial-gradient(circle_at_center,#261d17_0%,#110d0b_100%)] p-6 text-center [@media(pointer:coarse)_and_(orientation:portrait)]:flex"
    >
      <div className="max-w-xs rounded-[18px] border-2 border-toon-metal bg-card/95 px-6 py-7 shadow-2xl">
        <Smartphone
          className="mx-auto mb-4 h-16 w-16 text-toon-gold animate-[rotate-phone_2.2s_ease-in-out_infinite]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <h2 className="font-heading mb-2.5 text-2xl tracking-wide text-toon-gold drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
          {t.rotate_overlay.title}
        </h2>
        <p className="text-sm font-bold leading-relaxed text-foreground">
          {t.rotate_overlay.subtitle}
        </p>
      </div>
    </div>
  );
}
