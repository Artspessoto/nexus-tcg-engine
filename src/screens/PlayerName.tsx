import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToonPanel } from "@/components/ToonPanel";
import { useLanguage } from "@/hooks/useLanguage";
import { preloadAllAtlases } from "@/lib/atlasLoader";
import React, { useEffect, useState } from "react";

interface PlayerNameProps {
  onConfirm: (name: string) => void;
  onBack: () => void;
}

const MAX_NAME_LENGTH = 12;

export function PlayerName({ onBack, onConfirm }: PlayerNameProps) {
  const { t } = useLanguage();
  const [name, setName] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const trimmed = name.trim();

    if (!trimmed) {
      setError(t.name_scene.warnings.empty_name);
      return;
    }

    if (trimmed.length > MAX_NAME_LENGTH) {
      setError(
        t.name_scene.warnings.too_long_name.replace(
          "{max}",
          String(MAX_NAME_LENGTH),
        ),
      );
      return;
    }

    onConfirm(trimmed);
  };

  //preload card atlases while the player types their name so DeckPreview opens instantly
  useEffect(() => {
    void preloadAllAtlases();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onBack();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onBack]);

  return (
    <div
      className="relative flex h-dvh w-full flex-col overflow-y-auto touch-pan-y bg-cover bg-center px-4"
      style={{ backgroundImage: "url('/assets/system/menu_background.jpg')" }}
    >
      <div className="pointer-events-none fixed inset-0 bg-linear-to-b from-black/50 via-black/40 to-black/80" />
      <main className="relative z-10 flex min-h-full w-full flex-col items-center justify-center py-4 text-center tall:py-10">
        <ToonPanel
          asChild
          className="relative z-10 flex w-full max-w-md flex-col items-center gap-2.5 px-5 py-4 tall:gap-5 tall:px-10 tall:py-9"
        >
          <form onSubmit={handleSubmit}>
            <h1 className="font-heading text-3xl font-normal tracking-wide text-toon-gold drop-shadow-[0_4px_0_#000] [paint-order:stroke_fill] [-webkit-text-stroke:3px_#000] tall:text-4xl">
              {t.name_scene.title}
            </h1>
            <Input
              className="h-11 w-60 rounded-xl border-2 border-toon-metal bg-[#0c0907]/90 text-center text-lg font-bold tracking-wide text-foreground focus-visible:border-toon-gold focus-visible:ring-toon-gold/30 md:text-xl tall:h-14 tall:w-72"
              value={name}
              maxLength={MAX_NAME_LENGTH}
              autoComplete="off"
              enterKeyHint="done"
              aria-invalid={Boolean(error)}
              onChange={(event) => {
                setName(event.target.value);
                if (error) setError(null);
              }}
            />
            <p className="min-h-5 text-sm font-bold text-red-400" role="alert">
              {error ?? ""}
            </p>
            <div className="flex flex-col items-center gap-2.5 tall:gap-3.5">
              <Button
                type="submit"
                className="font-heading h-11 w-60 cursor-pointer rounded-xl border-2 border-[#0c0907] bg-toon-gold text-xl font-normal tracking-wider text-[#14110f] shadow-[0_5px_0_#996600,0_10px_22px_rgba(0,0,0,0.6)] transition hover:bg-[#ffd633] active:translate-y-0.5 tall:h-14 tall:w-72 tall:text-2xl"
              >
                {t.name_scene.confirm}
              </Button>

              <Button
                type="button"
                variant="secondary"
                onClick={onBack}
                className="font-heading h-10 w-60 cursor-pointer rounded-xl border-2 border-toon-metal bg-[#151210]/92 text-lg font-normal tracking-wider text-foreground shadow-[0_5px_0_#090705,0_8px_18px_rgba(0,0,0,0.55)] transition hover:border-toon-gold hover:bg-[#241f1b] hover:text-white active:translate-y-0.5 tall:h-13 tall:w-72 tall:text-xl"
              >
                {t.name_scene.back_to_menu}
              </Button>
            </div>
          </form>
        </ToonPanel>
      </main>
    </div>
  );
}
