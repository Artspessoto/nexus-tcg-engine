import { useEffect, useState } from "react";
import { AtlasSprite } from "@/components/AtlasSprite";
import { useLanguage } from "@/hooks/useLanguage";
import {
  getCachedAtlasFrame,
  loadAtlas,
  type AtlasKey,
} from "@/lib/atlasLoader";
import { cn } from "@/lib/utils";
import type { CardData, CardType } from "@/types/CardTypes";

export interface ToonCardProps {
  card: CardData;
  className?: string;
}

const FRAME_BY_TYPE: Record<CardType, string> = {
  MONSTER: "monster_card",
  EFFECT_MONSTER: "effect_monster_card",
  SPELL: "spell_card",
  TRAP: "trap_card",
};

const MANA_POS_BY_TYPE: Record<CardType, string> = {
  MONSTER: "left-[91%] top-[6.5%]",
  EFFECT_MONSTER: "left-[91%] top-[6.5%]",
  SPELL: "left-[93%] top-[5.5%]",
  TRAP: "left-[92%] top-[5.5%]",
};

function resolveIllustrationAtlas(atlasKey?: string): AtlasKey | null {
  if (atlasKey === "card_illustrations_monsters") return "monsters";
  if (atlasKey === "card_illustrations_supports") return "supports";
  return null;
}

function getCardFaceDescription(fullDesc: string): string {
  if (fullDesc.includes("\n\n")) {
    return fullDesc.split("\n\n")[1]?.trim() || "...";
  }
  return fullDesc || "...";
}

export function ToonCard({ card, className }: ToonCardProps) {
  const { getCardTranslation } = useLanguage();
  const translation = getCardTranslation(card.id);
  const frameKey = FRAME_BY_TYPE[card.type];
  const illustrationAtlas = resolveIllustrationAtlas(card.atlasKey);
  const isMonster = card.type === "MONSTER" || card.type === "EFFECT_MONSTER";
  const faceDescription = getCardFaceDescription(translation.description);

  const readyKey = `${frameKey}:${illustrationAtlas ?? ""}:${card.imageKey ?? ""}`;
  const isCachedSync =
    Boolean(getCachedAtlasFrame("battle_ui", frameKey)) &&
    (!illustrationAtlas ||
      !card.imageKey ||
      Boolean(getCachedAtlasFrame(illustrationAtlas, card.imageKey)));

  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const isReady = isCachedSync || loadedKey === readyKey;

  useEffect(() => {
    if (isCachedSync) return;

    let cancelled = false;
    const loads: Promise<unknown>[] = [loadAtlas("battle_ui")];
    if (illustrationAtlas) {
      loads.push(loadAtlas(illustrationAtlas));
    }

    void Promise.allSettled(loads).then(() => {
      if (!cancelled) {
        setLoadedKey(readyKey);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isCachedSync, illustrationAtlas, readyKey]);

  return (
    <div
      className={cn(
        "relative aspect-3/4 w-full select-none @container",
        className,
      )}
      aria-label={translation.name}
    >
      {!isReady ? (
        <div
          aria-hidden="true"
          className="h-full w-full rounded-[8%] border border-toon-metal/25 bg-[#1b1612]/90"
        />
      ) : (
        <>
          {/*card frame*/}
          <AtlasSprite
            atlas="battle_ui"
            frame={frameKey}
            className="absolute inset-0"
          />

          {/*monster or support image*/}
          {illustrationAtlas && card.imageKey && (
            <div className="pointer-events-none absolute top-[5.5%] left-[9%] h-[58%] w-[82%] overflow-hidden rounded-t-[50%_28%]">
              <div className="absolute top-[55%] left-1/2 aspect-2/3 w-[104%] -translate-x-1/2 -translate-y-1/2">
                <AtlasSprite atlas={illustrationAtlas} frame={card.imageKey} />
              </div>
            </div>
          )}

          {/*mana*/}
          <span
            className={cn(
              "font-heading pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-[7.3cqw] leading-none font-normal text-white [paint-order:stroke_fill] [-webkit-text-stroke:1.4cqw_#000]",
              MANA_POS_BY_TYPE[card.type],
            )}
          >
            {card.manaCost}
          </span>

          {/*name*/}
          <span className="pointer-events-none absolute top-[67.5%] left-1/2 w-[56%] -translate-x-1/2 -translate-y-1/2 truncate text-center text-[4.8cqw] leading-none font-extrabold tracking-tight text-[#4a3d28] uppercase">
            {translation.name}
          </span>

          {/*desc*/}
          <p className="pointer-events-none absolute top-[80.5%] left-1/2 line-clamp-4 w-[62%] -translate-x-1/2 -translate-y-1/2 text-center text-[4.2cqw] leading-[1.15] font-bold text-[#3a2d1d]">
            {faceDescription}
          </p>

          {/*atk -- def*/}
          {isMonster && (
            <>
              <span className="font-heading pointer-events-none absolute top-[90%] left-[9.3%] -translate-x-1/2 -translate-y-1/2 text-[7.3cqw] leading-none font-normal text-white [paint-order:stroke_fill] [-webkit-text-stroke:1.4cqw_#000]">
                {card.atk ?? 0}
              </span>
              <span className="font-heading pointer-events-none absolute top-[90%] left-[90.7%] -translate-x-1/2 -translate-y-1/2 text-[7.3cqw] leading-none font-normal text-white [paint-order:stroke_fill] [-webkit-text-stroke:1.4cqw_#000]">
                {card.def ?? 0}
              </span>
            </>
          )}
        </>
      )}
    </div>
  );
}
