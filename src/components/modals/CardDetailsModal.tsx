import { CardDetailPanel } from "@/components/CardDetailPanel";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLanguage } from "@/hooks/useLanguage";
import { cn } from "@/lib/utils";
import type { CardData, CardType } from "@/types/CardTypes";

export interface CardDetailsModalProps {
  card: CardData | null;
  onClose: () => void;
}

const MODAL_BORDER_BY_TYPE: Record<CardType, string> = {
  MONSTER: "border-[#ddaa55]",
  EFFECT_MONSTER: "border-toon-glow",
  SPELL: "border-[#55aaff]",
  TRAP: "border-[#bc55ff]",
};

export function CardDetailsModal({ card, onClose }: CardDetailsModalProps) {
  const { getCardTranslation } = useLanguage();
  const title = card ? getCardTranslation(card.id).name : "";

  return (
    <Dialog
      open={Boolean(card)}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent
        className={cn(
          "max-h-[90dvh] max-w-2xl overflow-y-auto px-5 py-5 tall:px-8 tall:py-7",
          card ? MODAL_BORDER_BY_TYPE[card.type] : "border-toon-metal",
        )}
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <DialogDescription className="sr-only">{title}</DialogDescription>

        {card && <CardDetailPanel card={card} layout="horizontal" />}
      </DialogContent>
    </Dialog>
  );
}
