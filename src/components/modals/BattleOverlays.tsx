import { EventBus } from "@/events/EventBus";
import { GameEvent } from "@/events/GameEvents";
import { useCallback, useEffect, useState } from "react";
import { PauseModal } from "./PauseModal";
import type { CardData } from "@/types/CardTypes";

type ActiveModal =
  | { type: "none" }
  | { type: "pause" }
  | {
      type: "cardDetails";
      card: CardData;
    }
  | { type: "graveyard"; cardList: CardData[] };

interface BattleOverlaysProps {
  onReturnToMenu: () => void;
}

export function BattleOverlays({ onReturnToMenu }: BattleOverlaysProps) {
  const [activeModal, setActiveModal] = useState<ActiveModal>({ type: "none" });

  useEffect(() => {
    const handleGamePaused = () => setActiveModal({ type: "pause" });

    const handleReturnToMenu = () => setActiveModal({ type: "none" });

    EventBus.on(GameEvent.GAME_PAUSED, handleGamePaused);
    EventBus.on(GameEvent.RETURN_TO_MENU, handleReturnToMenu);
    return () => {
      EventBus.off(GameEvent.GAME_PAUSED, handleGamePaused);
      EventBus.off(GameEvent.RETURN_TO_MENU, handleReturnToMenu);
    };
  }, []);

  const handleResume = useCallback(() => {
    setActiveModal({ type: "none" });
    EventBus.emit(GameEvent.GAME_RESUMED, { message: "resume" });
  }, []);

  const handleForfeit = useCallback(() => {
    setActiveModal({ type: "none" });
    onReturnToMenu();
  }, []);

  return (
    <>
      <PauseModal
        open={activeModal.type === "pause"}
        onResume={handleResume}
        onForfeit={handleForfeit}
      />
    </>
  );
}
