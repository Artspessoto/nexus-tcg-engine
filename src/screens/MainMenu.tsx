import { useEffect, useState } from "react";
import { Maximize, Minimize } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/useLanguage";
import type { Difficulty } from "@/types/GameTypes";

export interface MainMenuProps {
  onStartGame: (difficulty: Difficulty) => void;
  onStartTutorial: () => void;
}

const DIFFICULTY_STYLES: Record<
  Difficulty,
  { active: string; inactive: string }
> = {
  EASY: {
    active:
      "border-[#5cd67a] bg-[#163620]/95 text-[#5cd67a] shadow-[0_5px_0_#246135,0_8px_20px_rgba(0,0,0,0.5)]",
    inactive:
      "border-[#7a6842] bg-[#151210]/90 text-[#cfc7b8] shadow-[0_4px_0_#0a0806] hover:border-[#b89b52] hover:bg-[#241f1b] hover:text-white",
  },
  MEDIUM: {
    active:
      "border-[#ffd43b] bg-[#3b2f0e]/95 text-[#ffd43b] shadow-[0_5px_0_#7a6214,0_8px_20px_rgba(0,0,0,0.5)]",
    inactive:
      "border-[#7a6842] bg-[#151210]/90 text-[#cfc7b8] shadow-[0_4px_0_#0a0806] hover:border-[#b89b52] hover:bg-[#241f1b] hover:text-white",
  },
};

export function MainMenu({ onStartGame, onStartTutorial }: MainMenuProps) {
  const { language, setLanguage, t } = useLanguage();
  const [difficulty, setDifficulty] = useState<Difficulty>("MEDIUM");
  const [isFullscreen, setIsFullscreen] = useState(() =>
    Boolean(document.fullscreenElement),
  );

  const canFullscreen =
    typeof document !== "undefined" && Boolean(document.fullscreenEnabled);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen({
          navigationUI: "hide",
        });
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore user-gesture or browser rejections gracefully
    }
  };

  const difficulties: { id: Difficulty; label: string }[] = [
    { id: "EASY", label: t.menu.easy },
    { id: "MEDIUM", label: t.menu.medium },
  ];

  const isPT = language === "pt-BR";

  return (
    <div
      className="relative flex h-dvh w-full flex-col items-center justify-center overflow-hidden bg-cover bg-[center_18%] px-4"
      style={{ backgroundImage: "url('/assets/system/menu_background.jpg')" }}
    >
      <div className="pointer-events-none absolute inset-0 bg-linear-to-b from-black/50 via-black/40 to-black/65" />

      <header className="absolute top-3 right-4 left-4 z-20 flex items-center justify-between sm:top-5 sm:right-6 sm:left-6">
        <div>
          {canFullscreen && (
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              className="flex h-10 w-11 cursor-pointer items-center justify-center rounded-[10px] border-2 border-toon-metal bg-[#151210]/90 text-foreground shadow-[0_4px_10px_rgba(0,0,0,0.55)] transition hover:border-toon-gold hover:text-toon-gold active:translate-y-0.5"
            >
              {isFullscreen ? (
                <Minimize className="h-5 w-5" />
              ) : (
                <Maximize className="h-5 w-5" />
              )}
            </button>
          )}
        </div>

        {/*lang pick*/}
        <div className="flex h-10 items-center gap-2 rounded-[10px] border-2 border-toon-metal bg-[#151210]/90 px-3.5 shadow-[0_4px_10px_rgba(0,0,0,0.55)]">
          <button
            type="button"
            onClick={() => setLanguage("pt-BR")}
            aria-pressed={isPT}
            className={`cursor-pointer text-sm font-extrabold tracking-wide transition ${
              isPT ? "text-toon-glow" : "text-[#8a90a2] hover:text-white"
            }`}
          >
            PT
          </button>
          <span className="text-sm font-bold text-[#52586a]">|</span>
          <button
            type="button"
            onClick={() => setLanguage("en")}
            aria-pressed={!isPT}
            className={`cursor-pointer text-sm font-extrabold tracking-wide transition ${
              !isPT ? "text-toon-glow" : "text-[#8a90a2] hover:text-white"
            }`}
          >
            EN
          </button>
        </div>
      </header>

      {/*content*/}
      <main className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-[clamp(1.25rem,5.5dvh,3.25rem)] py-[clamp(1rem,5dvh,3rem)] text-center">
        <h1 className="font-heading font-normal text-[length:clamp(2.6rem,11dvh,5.75rem)] leading-none tracking-wider text-toon-gold drop-shadow-[0_6px_0_#000] [paint-order:stroke_fill] [-webkit-text-stroke:5px_#000] sm:[-webkit-text-stroke:7px_#000]">
          {t.menu.title}
        </h1>

        <section
          aria-label={t.menu.select_diff}
          className="flex flex-col items-center gap-[clamp(0.65rem,2.4dvh,1.5rem)]"
        >
          <p className="text-[length:clamp(0.95rem,2.7dvh,1.35rem)] font-extrabold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
            {t.menu.select_diff}
          </p>

          <div className="flex flex-row gap-4 sm:gap-6">
            {difficulties.map((diff) => {
              const isSelected = difficulty === diff.id;
              return (
                <button
                  key={diff.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setDifficulty(diff.id)}
                  className={`font-heading font-normal h-[clamp(2.85rem,9.5dvh,4.5rem)] w-[clamp(8rem,20vw,10.75rem)] cursor-pointer rounded-[14px] border-2 text-[length:clamp(1.2rem,3.6dvh,1.8rem)] tracking-wide transition-all active:translate-y-0.5 ${
                    isSelected
                      ? DIFFICULTY_STYLES[diff.id].active
                      : DIFFICULTY_STYLES[diff.id].inactive
                  }`}
                >
                  {diff.label}
                </button>
              );
            })}
          </div>
        </section>

        <div className="flex flex-col items-center gap-[clamp(0.65rem,2dvh,1rem)]">
          <Button
            type="button"
            onClick={() => onStartGame(difficulty)}
            className="font-heading font-normal h-[clamp(2.9rem,8.4dvh,3.85rem)] w-[clamp(15rem,34vw,18.5rem)] cursor-pointer rounded-[14px] border-2 border-[#0c0907] bg-toon-gold text-[length:clamp(1.15rem,3.1dvh,1.5rem)] tracking-wider text-[#14110f] shadow-[0_5px_0_#996600,0_10px_22px_rgba(0,0,0,0.6)] transition hover:bg-[#ffd633] active:translate-y-0.5"
          >
            {t.menu.start}
          </Button>

          <Button
            type="button"
            variant="secondary"
            onClick={onStartTutorial}
            className="font-heading font-normal h-[clamp(2.7rem,7.8dvh,3.55rem)] w-[clamp(15rem,34vw,18.5rem)] cursor-pointer rounded-[14px] border-2 border-toon-metal bg-[#151210]/92 text-[length:clamp(1.05rem,2.8dvh,1.35rem)] tracking-wider text-foreground shadow-[0_5px_0_#090705,0_8px_18px_rgba(0,0,0,0.55)] transition hover:border-toon-gold hover:bg-[#241f1b] hover:text-white active:translate-y-0.5"
          >
            {t.menu.tutorial}
          </Button>
        </div>
      </main>
    </div>
  );
}
