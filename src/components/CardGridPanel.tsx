import type { CardData } from "@/types/CardTypes";
import { useState } from "react";
import { ToonPanel } from "./ToonPanel";
import { ToonCard } from "./ToonCard";
import { cn } from "@/lib/utils";
import { CardDetailPanel } from "./CardDetailPanel";

export interface CardGridPanelProps {
  cards: CardData[];
  effectOnly?: boolean;
  emptyMessage?: string;
  onCardSelect?: (card: CardData, index: number) => void;
  className?: string;
}

export function CardGridPanel({
  cards,
  className,
  effectOnly,
  emptyMessage,
  onCardSelect,
}: CardGridPanelProps) {
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  //prevents after filtered to index return undefined (solution not using useEffect)
  const safeIndex = selectedIndex < cards.length ? selectedIndex : 0;
  const selectedCard = cards[safeIndex];

  return (
    <ToonPanel className={cn("flex min-h-0 w-full overflow-hidden", className)}>
      <div className="toon-scroll flex-1 overflow-y-auto touch-pan-y p-3 tall:p-5">
        {cards.length === 0 && emptyMessage ? (
          <div className="flex h-full items-center justify-center text-sm font-bold text-muted-foreground">
            {emptyMessage}
          </div>
        ) : (
          <div className="grid content-start grid-cols-4 gap-2.5 sm:grid-cols-5 lg:grid-cols-6 tall:gap-3">
            {cards.map((card, index) => {
              const isSelected = index === safeIndex;
              return (
                <button
                  type="button"
                  aria-pressed={isSelected}
                  className={cn(
                    "relative cursor-pointer rounded-lg p-1 transition hover:z-10 hover:scale-105 focus-visible:ring-2 focus-visible:ring-toon-gold focus-visible:outline-none",
                    isSelected
                      ? "bg-toon-glow/15 ring-2 ring-toon-glow"
                      : "hover:bg-white/5",
                  )}
                  key={`${card.id}-${index}`}
                  onClick={() => {
                    setSelectedIndex(index);
                    onCardSelect?.(card, index);
                  }}
                >
                  <ToonCard card={card} />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/*selected card*/}
      <section className="toon-scroll w-60 shrink-0 overflow-y-auto touch-pan-y border-l border-toon-metal/40 p-3 tall:w-80 tall:p-5">
        {selectedCard && (
          <CardDetailPanel card={selectedCard} effectOnly={effectOnly} />
        )}
      </section>
    </ToonPanel>
  );
}
