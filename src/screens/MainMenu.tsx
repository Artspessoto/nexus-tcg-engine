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
      className="relative flex h-dvh w-full flex-col items-center justify-center overflow-hidden bg-cover bg-center px-4"
      style={{ backgroundImage: "url('/assets/system/menu_background.jpg')" }}
    >
      <div className="pointer-events-none absolute inset-0 bg-linear-to-b from-black/50 via-black/40 to-black/65" />

      <header className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] left-[max(1rem,env(safe-area-inset-left))] z-20 flex items-center justify-between tall:top-5 tall:right-6 tall:left-6">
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
      <main className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-4 py-4 text-center tall:gap-10 tall:py-10">
        <h1 className="font-heading text-5xl leading-none font-normal tracking-wider text-toon-gold drop-shadow-[0_6px_0_#000] [paint-order:stroke_fill] [-webkit-text-stroke:5px_#000] tall:text-7xl tall:[-webkit-text-stroke:7px_#000]">
          {t.menu.title}
        </h1>

        <section
          aria-label={t.menu.select_diff}
          className="flex flex-col items-center gap-2.5 tall:gap-5"
        >
          <p className="text-base font-extrabold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] tall:text-xl">
            {t.menu.select_diff}
          </p>

          <div className="flex flex-row gap-4 tall:gap-6">
            {difficulties.map((diff) => {
              const isSelected = difficulty === diff.id;
              return (
                <button
                  key={diff.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setDifficulty(diff.id)}
                  className={`font-heading h-11 w-32 cursor-pointer rounded-xl border-2 text-xl font-normal tracking-wide transition-all active:translate-y-0.5 tall:h-16 tall:w-44 tall:text-3xl ${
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

        <div className="flex flex-col items-center gap-2.5 tall:gap-3.5">
          <Button
            type="button"
            onClick={() => onStartGame(difficulty)}
            className="font-heading h-11 w-60 cursor-pointer rounded-xl border-2 border-[#0c0907] bg-toon-gold text-xl font-normal tracking-wider text-[#14110f] shadow-[0_5px_0_#996600,0_10px_22px_rgba(0,0,0,0.6)] transition hover:bg-[#ffd633] active:translate-y-0.5 tall:h-14 tall:w-72 tall:text-2xl"
          >
            {t.menu.start}
          </Button>

          <Button
            type="button"
            variant="secondary"
            onClick={onStartTutorial}
            className="font-heading h-10 w-60 cursor-pointer rounded-xl border-2 border-toon-metal bg-[#151210]/92 text-lg font-normal tracking-wider text-foreground shadow-[0_5px_0_#090705,0_8px_18px_rgba(0,0,0,0.55)] transition hover:border-toon-gold hover:bg-[#241f1b] hover:text-white active:translate-y-0.5 tall:h-13 tall:w-72 tall:text-xl"
          >
            {t.menu.tutorial}
          </Button>
        </div>
      </main>
    </div>
  );
}
