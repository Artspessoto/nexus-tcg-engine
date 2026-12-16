import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Layers } from "lucide-react";
import { CardGridPanel } from "@/components/CardGridPanel";
import { Button } from "@/components/ui/button";
import { CARD_DATABASE, type CardId } from "@/constants/CardDatabase";
import { PLAYER_INITIAL_DECK } from "@/constants/DeckConfig";
import { useLanguage } from "@/hooks/useLanguage";
import { cn } from "@/lib/utils";
import type { CardData, CardType } from "@/types/CardTypes";

export interface DeckPreviewProps {
  playerName: string;
  onStartDuel: (playerDeckIds: CardId[]) => void;
  onBack: () => void;
}

type TypeFilter = "ALL" | CardType;
type SortBy = "NAME" | "MANA" | "ATK" | "DEF";
type SortOrder = "ASC" | "DESC";

const TYPE_CHIP_STYLES: Record<
  TypeFilter,
  { active: string; inactive: string }
> = {
  ALL: {
    active: "border-toon-gold bg-toon-gold/20 text-toon-glow",
    inactive:
      "border-toon-metal/50 bg-[#151210]/85 text-[#cfc7b8] hover:border-toon-gold/70 hover:text-white",
  },
  MONSTER: {
    active: "border-[#ddaa55] bg-[#ddaa55]/20 text-[#f3cc82]",
    inactive:
      "border-[#ddaa55]/40 bg-[#151210]/85 text-[#cfc7b8] hover:border-[#ddaa55] hover:text-white",
  },
  EFFECT_MONSTER: {
    active: "border-[#9c27b0] bg-[#9c27b0]/25 text-[#e19ef0]",
    inactive:
      "border-[#9c27b0]/45 bg-[#151210]/85 text-[#cfc7b8] hover:border-[#9c27b0] hover:text-white",
  },
  SPELL: {
    active: "border-[#55aaff] bg-[#55aaff]/20 text-[#8ec7ff]",
    inactive:
      "border-[#55aaff]/40 bg-[#151210]/85 text-[#cfc7b8] hover:border-[#55aaff] hover:text-white",
  },
  TRAP: {
    active: "border-[#bc55ff] bg-[#bc55ff]/20 text-[#d99dff]",
    inactive:
      "border-[#bc55ff]/40 bg-[#151210]/85 text-[#cfc7b8] hover:border-[#bc55ff] hover:text-white",
  },
};

export function DeckPreview({
  onBack,
  onStartDuel,
  playerName,
}: DeckPreviewProps) {
  const { t, getCardTranslation } = useLanguage();
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [sortBy, setSortBy] = useState<SortBy>("NAME");
  const [sortOrder, setSortOrder] = useState<SortOrder>("ASC");

  const allDeckCards = useMemo<CardData[]>(
    () => PLAYER_INITIAL_DECK.map((id) => CARD_DATABASE[id]),
    [],
  );

  //count each type of 20 initial cards
  const typeCounts = useMemo(() => {
    const counts: Record<TypeFilter, number> = {
      ALL: allDeckCards.length,
      MONSTER: 0,
      EFFECT_MONSTER: 0,
      SPELL: 0,
      TRAP: 0,
    };
    for (const card of allDeckCards) {
      counts[card.type] += 1;
    }
    return counts;
  }, [allDeckCards]);

  //filter by mana, atk, name and def (asc or desc)
  const filteredCards = useMemo(() => {
    const base =
      typeFilter === "ALL"
        ? [...allDeckCards]
        : allDeckCards.filter((card) => card.type === typeFilter);

    return base.sort((a, b) => {
      const nameA = getCardTranslation(a.id).name;
      const nameB = getCardTranslation(b.id).name;

      let diff = 0;
      if (sortBy === "NAME") {
        diff = nameA.localeCompare(nameB);
      } else if (sortBy === "MANA") {
        diff = a.manaCost - b.manaCost;
      } else if (sortBy === "ATK") {
        diff = (a.atk ?? 0) - (b.atk ?? 0);
      } else if (sortBy === "DEF") {
        diff = (a.def ?? 0) - (b.def ?? 0);
      }

      if (diff === 0) return nameA.localeCompare(nameB);
      return sortOrder === "ASC" ? diff : -diff;
    });
  }, [allDeckCards, typeFilter, sortBy, sortOrder, getCardTranslation]);

  //silently prefetch phaser engine chunk while the player reviews their deck
  useEffect(() => {
    void import("@/game/createPhaserGame");
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onBack();
      } else if (
        e.key === "Enter" &&
        !(e.target instanceof HTMLButtonElement)
      ) {
        onStartDuel([...PLAYER_INITIAL_DECK]);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onBack, onStartDuel]);

  const handleSelectSort = (nextSort: SortBy) => {
    if (sortBy === nextSort) {
      setSortOrder((prev) => (prev === "DESC" ? "ASC" : "DESC"));
      return;
    }
    setSortBy(nextSort);
    setSortOrder(nextSort === "NAME" ? "ASC" : "DESC");
  };

  const filterChips: { id: TypeFilter; label: string }[] = [
    { id: "ALL", label: t.deck_preview.labels.all },
    { id: "MONSTER", label: t.deck_preview.labels.monster },
    { id: "EFFECT_MONSTER", label: t.deck_preview.labels.effect_monster },
    { id: "SPELL", label: t.deck_preview.labels.spells },
    { id: "TRAP", label: t.deck_preview.labels.traps },
  ];

  const sortOptions: { id: SortBy; label: string }[] = [
    { id: "NAME", label: "A–Z" },
    { id: "MANA", label: t.deck_preview.labels.mana },
    { id: "ATK", label: "ATK" },
    { id: "DEF", label: "DEF" },
  ];

  const [subtitleBefore, subtitleAfter] =
    t.deck_preview.subtitle.split("{name}");

  const isFiltered = typeFilter !== "ALL";

  return (
    <div
      className="relative flex h-dvh w-full flex-col overflow-hidden bg-cover bg-center"
      style={{ backgroundImage: "url('/assets/system/menu_background.jpg')" }}
    >
      <div className="pointer-events-none absolute inset-0 bg-linear-to-b from-black/70 via-black/65 to-black/85" />

      <main className="relative z-10 flex h-full w-full flex-col items-center gap-1.5 px-3 py-1.5 tall:gap-4 tall:px-6 tall:py-5">
        <header className="flex w-full max-w-6xl shrink-0 flex-col gap-1.5 tall:gap-3">
          {/*deck count/title and player/filter*/}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="flex items-center justify-start">
              <div className="inline-flex h-8 items-center gap-1.5 rounded-xl border-2 border-toon-metal bg-[#151210]/90 px-3 text-xs font-extrabold tracking-wide text-foreground shadow-md tall:h-10 tall:gap-2 tall:px-3.5 tall:text-sm">
                <Layers className="h-3.5 w-3.5 text-toon-gold tall:h-4 tall:w-4" />
                <span>
                  {isFiltered
                    ? `${filteredCards.length}/${allDeckCards.length}`
                    : allDeckCards.length}{" "}
                  <span className="uppercase">{t.deck_preview.cards}</span>
                </span>
              </div>
            </div>

            <div className="text-center">
              <h1 className="font-heading text-xl leading-none font-normal tracking-wider text-toon-gold drop-shadow-[0_4px_0_#000] [paint-order:stroke_fill] [-webkit-text-stroke:3px_#000] tall:text-3xl tall:[-webkit-text-stroke:4px_#000]">
                {t.deck_preview.title}
              </h1>
              <p className="mt-0.5 text-xs font-bold text-[#cfc7b8] tall:mt-1 tall:text-sm">
                {subtitleBefore}
                <span className="font-extrabold text-toon-glow">
                  {playerName}
                </span>
                {subtitleAfter}
              </p>
            </div>

            <div className="flex items-center justify-end gap-1.5">
              <div
                role="group"
                aria-label="Sort cards"
                className="inline-flex h-8 items-center rounded-xl border-2 border-toon-metal/80 bg-[#151210]/90 p-0.5 shadow-md tall:h-10 tall:p-1"
              >
                {sortOptions.map((option) => {
                  const isActive = sortBy === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => handleSelectSort(option.id)}
                      className={cn(
                        "h-full cursor-pointer rounded-lg px-2 text-[11px] font-extrabold tracking-wide transition tall:px-2.5 tall:text-xs",
                        isActive
                          ? "bg-toon-gold text-[#14110f] shadow-sm"
                          : "text-[#cfc7b8] hover:text-white",
                      )}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() =>
                  setSortOrder((prev) => (prev === "DESC" ? "ASC" : "DESC"))
                }
                aria-label={
                  sortOrder === "ASC" ? "Sort ascending" : "Sort descending"
                }
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border-2 border-toon-metal/80 bg-[#151210]/90 text-toon-gold shadow-md transition hover:border-toon-gold hover:bg-[#241f1b] active:translate-y-0.5 tall:h-10 tall:w-10"
              >
                {sortOrder === "ASC" ? (
                  <ArrowUp className="h-4 w-4" />
                ) : (
                  <ArrowDown className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/*chips row */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 tall:gap-2">
            {filterChips.map((chip) => {
              const isActive = typeFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setTypeFilter(chip.id)}
                  className={cn(
                    "inline-flex h-6 cursor-pointer items-center gap-1 rounded-full border-2 px-2.5 text-[10px] font-extrabold tracking-wide uppercase transition tall:h-8 tall:gap-1.5 tall:px-3.5 tall:text-xs",
                    isActive
                      ? TYPE_CHIP_STYLES[chip.id].active
                      : TYPE_CHIP_STYLES[chip.id].inactive,
                  )}
                >
                  <span>{chip.label}</span>
                  <span className="opacity-75">({typeCounts[chip.id]})</span>
                </button>
              );
            })}
          </div>
        </header>

        <CardGridPanel
          cards={filteredCards}
          className="min-h-0 w-full max-w-6xl flex-1"
        />

        <footer className="flex shrink-0 items-center justify-center gap-4">
          <Button
            type="button"
            variant="secondary"
            onClick={onBack}
            className="font-heading h-9 w-40 cursor-pointer rounded-xl border-2 border-toon-metal bg-[#151210]/92 text-base font-normal tracking-wider text-foreground shadow-[0_5px_0_#090705,0_8px_18px_rgba(0,0,0,0.55)] transition hover:border-toon-gold hover:bg-[#241f1b] hover:text-white active:translate-y-0.5 tall:h-13 tall:w-56 tall:text-xl"
          >
            {t.name_scene.back}
          </Button>
          <Button
            type="button"
            onClick={() => onStartDuel([...PLAYER_INITIAL_DECK])}
            className="font-heading h-9 w-44 cursor-pointer rounded-xl border-2 border-[#0c0907] bg-toon-gold text-base font-normal tracking-wider text-[#14110f] shadow-[0_5px_0_#996600,0_10px_22px_rgba(0,0,0,0.6)] transition hover:bg-[#ffd633] active:translate-y-0.5 tall:h-13 tall:w-60 tall:text-2xl"
          >
            {t.deck_preview.start_duel}
          </Button>
        </footer>
      </main>
    </div>
  );
}
