import { useState } from "react";
import { Layers, Sparkles } from "lucide-react";
import { CardGridPanel } from "@/components/CardGridPanel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLanguage } from "@/hooks/useLanguage";
import type { CardData } from "@/types/CardTypes";

export interface GraveyardModalProps {
  open: boolean;
  cards: CardData[];
  isSelectionMode?: boolean;
  onSelect?: (index: number) => void;
  onClose: () => void;
}

export function GraveyardModal({
  open,
  cards,
  isSelectionMode = false,
  onSelect,
  onClose,
}: GraveyardModalProps) {
  const { t } = useLanguage();
  const [selectedIndex, setSelectedIndex] = useState(0);

  const safeIndex = selectedIndex < cards.length ? selectedIndex : 0;

  const handleClose = () => {
    setSelectedIndex(0);
    onClose();
  };

  const handleConfirm = () => {
    if (cards.length === 0 || !onSelect) return;
    const indexToRevive = safeIndex;
    setSelectedIndex(0);
    onSelect(indexToRevive);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) handleClose();
      }}
    >
      <DialogContent className="flex h-[84dvh] max-w-5xl flex-col gap-3 p-4 tall:gap-4 tall:p-6">
        <DialogHeader className="shrink-0 flex-row items-center justify-between pr-10 text-left">
          <div className="flex items-center gap-3">
            <DialogTitle className="text-xl tall:text-2xl">
              {t.battle_scene.graveyard}
            </DialogTitle>
            <span className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-toon-metal/70 bg-[#0c0907]/85 px-2.5 text-xs font-extrabold text-foreground">
              <Layers className="h-3.5 w-3.5 text-toon-gold" />
              {cards.length}{" "}
              <span className="uppercase">{t.deck_preview.cards}</span>
            </span>
          </div>
          <DialogDescription className="sr-only">
            {t.battle_scene.graveyard}
          </DialogDescription>
        </DialogHeader>

        <CardGridPanel
          cards={cards}
          effectOnly
          onCardSelect={(_, idx) => setSelectedIndex(idx)}
          className="min-h-0 flex-1 border border-toon-metal/45 bg-[#100d0b]/80 shadow-none"
        />

        {isSelectionMode && cards.length > 0 && (
          <DialogFooter className="shrink-0">
            <Button
              type="button"
              onClick={handleConfirm}
              className="font-heading h-10 w-52 cursor-pointer gap-2 rounded-xl border-2 border-[#0c0907] bg-toon-gold text-lg font-normal tracking-wider text-[#14110f] shadow-[0_5px_0_#996600,0_10px_22px_rgba(0,0,0,0.6)] transition hover:bg-[#ffd633] active:translate-y-0.5 tall:h-12 tall:w-60 tall:text-xl"
            >
              <Sparkles className="h-4 w-4" />
              {t.battle_scene.revive}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
