import { useLanguage } from "@/hooks/useLanguage";
import type { CardData } from "@/types/CardTypes";
import { parseCardDescription } from "@/utils/CardTextUtils";
import { ToonCard } from "./ToonCard";
import { cn } from "@/lib/utils";

export interface CardDetailPanelProps {
  card: CardData;
  effectOnly?: boolean; //show desc + effect or just effect text
  layout?: "vertical" | "horizontal";
  className?: string;
}

const BADGE_BORDER: Record<string, string> = {
  MONSTER: "border-[#ddaa55]",
  SPELL: "border-[#55aaff]",
  TRAP: "border-[#bc55ff]",
  EFFECT: "border-[#9c27b0]",
};

const EFFECT_ACCENT = {
  SPELL: {
    box: "border-[#55aaff]/35 border-l-[#55aaff]",
    label: "text-[#55aaff]",
  },
  TRAP: {
    box: "border-[#bc55ff]/35 border-l-[#bc55ff]",
    label: "text-[#bc55ff]",
  },
  DEFAULT: {
    box: "border-toon-glow/35 border-l-toon-glow",
    label: "text-toon-glow",
  },
};

export function CardDetailPanel({
  card,
  className,
  effectOnly,
  layout = "vertical",
}: CardDetailPanelProps) {
  const { t, getCardTranslation } = useLanguage();
  const { name, description } = getCardTranslation(card.id);
  const { lore, effectTrigger, effectBody } = parseCardDescription(
    description,
    card.type,
  );
  const typeText = t.battle_scene.card_types;

  const isEffectMonster = card.type === "EFFECT_MONSTER";
  const primaryType = isEffectMonster ? "MONSTER" : card.type;
  const isHorizontal = layout === "horizontal";

  const accent =
    card.type === "SPELL"
      ? EFFECT_ACCENT.SPELL
      : card.type === "TRAP"
        ? EFFECT_ACCENT.TRAP
        : EFFECT_ACCENT.DEFAULT;

  const effectHeader = effectTrigger
    ? `✦ ${typeText.EFFECT} • ${effectTrigger.toUpperCase()}`
    : `✦ ${typeText.EFFECT}`;

  return (
    <div
      className={cn(
        isHorizontal
          ? "flex flex-row items-center gap-5 text-left tall:gap-7"
          : "flex flex-col items-center gap-1.5 text-center tall:gap-3",
        className,
      )}
    >
      <ToonCard
        card={card}
        className={isHorizontal ? "w-40 shrink-0 tall:w-56" : "w-24 tall:w-48"}
      />

      <div
        className={cn(
          "flex flex-col gap-1.5 tall:gap-3",
          isHorizontal ? "min-w-0 flex-1 items-start" : "w-full items-center",
        )}
      >
        <h2
          className={cn(
            "font-heading font-normal text-white",
            isHorizontal
              ? "text-2xl tracking-wide tall:text-3xl"
              : "text-base tall:text-2xl",
          )}
        >
          {name}
        </h2>

        <div
          className={cn(
            "flex flex-wrap gap-2",
            isHorizontal ? "justify-start" : "justify-center",
          )}
        >
          <span
            className={cn(
              "rounded-full border-2 bg-[#242424]/95 px-3 py-0.5 text-xs font-bold text-white uppercase",
              BADGE_BORDER[primaryType],
            )}
          >
            {typeText[primaryType]}
          </span>
          {isEffectMonster && (
            <span
              className={cn(
                "rounded-full border-2 bg-[#242424]/95 px-3 py-0.5 text-xs font-bold text-white uppercase",
                BADGE_BORDER.EFFECT,
              )}
            >
              {typeText.EFFECT}
            </span>
          )}
        </div>

        {lore && (!effectOnly || !effectBody) && (
          <p
            className={cn(
              "text-xs italic text-[#a89f91] tall:text-sm",
              isHorizontal ? "text-left" : "text-center",
            )}
          >
            "{lore}"
          </p>
        )}

        {effectBody && (
          <div
            className={cn(
              "w-full rounded-lg border border-l-4 bg-[#211c17]/95 px-3 py-2.5 text-left",
              accent.box,
            )}
          >
            <p
              className={cn(
                "text-[11px] font-bold tracking-wider uppercase",
                accent.label,
              )}
            >
              {effectHeader}
            </p>
            <p className="mt-1 text-xs leading-snug font-bold text-white tall:text-sm">
              {effectBody}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
