import { useCallback, useEffect, useRef, useState } from "react";
import { EventBus } from "@/events/EventBus";
import {
  GameEvent,
  type OpenCardDetailsPayload,
  type OpenGraveyardPayload,
} from "@/events/GameEvents";
import type { CardData } from "@/types/CardTypes";
import { CardDetailsModal } from "./CardDetailsModal";
import { GraveyardModal } from "./GraveyardModal";
import { PauseModal } from "./PauseModal";

type ActiveModal =
  | { type: "none" }
  | { type: "pause" }
  | { type: "cardDetails"; card: CardData }
  | { type: "graveyard"; cards: CardData[]; isSelectionMode: boolean };

export interface BattleOverlaysProps {
  onReturnToMenu: () => void;
}

export function BattleOverlays({ onReturnToMenu }: BattleOverlaysProps) {
  const [activeModal, setActiveModal] = useState<ActiveModal>({ type: "none" });
  const cardDetailsCloseRef = useRef<(() => void) | undefined>(undefined);
  const graveyardSelectRef = useRef<((index: number) => void) | undefined>(
    undefined,
  );
  const graveyardCloseRef = useRef<(() => void) | undefined>(undefined);

  const clearCallbackRefs = useCallback(() => {
    cardDetailsCloseRef.current = undefined;
    graveyardSelectRef.current = undefined;
    graveyardCloseRef.current = undefined;
  }, []);

  useEffect(() => {
    const handleGamePaused = () => {
      clearCallbackRefs();
      setActiveModal({ type: "pause" });
    };

    const handleReturnToMenu = () => {
      clearCallbackRefs();
      setActiveModal({ type: "none" });
    };

    const handleOpenCardDetails = ({
      data,
      onClose,
    }: OpenCardDetailsPayload) => {
      clearCallbackRefs();
      cardDetailsCloseRef.current = onClose;
      setActiveModal({ type: "cardDetails", card: data });
    };

    const handleOpenGraveyard = ({
      cards,
      isSelectionMode = false,
      onSelect,
      onClose,
    }: OpenGraveyardPayload) => {
      clearCallbackRefs();
      graveyardSelectRef.current = onSelect;
      graveyardCloseRef.current = onClose;
      setActiveModal({ type: "graveyard", cards, isSelectionMode });
    };

    EventBus.on(GameEvent.GAME_PAUSED, handleGamePaused);
    EventBus.on(GameEvent.RETURN_TO_MENU, handleReturnToMenu);
    EventBus.on(GameEvent.OPEN_CARD_DETAILS, handleOpenCardDetails);
    EventBus.on(GameEvent.OPEN_GRAVEYARD, handleOpenGraveyard);
    return () => {
      EventBus.off(GameEvent.GAME_PAUSED, handleGamePaused);
      EventBus.off(GameEvent.RETURN_TO_MENU, handleReturnToMenu);
      EventBus.off(GameEvent.OPEN_CARD_DETAILS, handleOpenCardDetails);
      EventBus.off(GameEvent.OPEN_GRAVEYARD, handleOpenGraveyard);
    };
  }, [clearCallbackRefs]);

  const handleResume = useCallback(() => {
    setActiveModal({ type: "none" });
    EventBus.emit(GameEvent.GAME_RESUMED, { message: "resume" });
  }, []);

  const handleForfeit = useCallback(() => {
    clearCallbackRefs();
    setActiveModal({ type: "none" });
    onReturnToMenu();
  }, [clearCallbackRefs, onReturnToMenu]);

  const handleCloseCardDetails = useCallback(() => {
    const onClose = cardDetailsCloseRef.current;
    cardDetailsCloseRef.current = undefined;
    setActiveModal({ type: "none" });
    onClose?.();
  }, []);

  const handleSelectGraveyardCard = useCallback((index: number) => {
    const onSelect = graveyardSelectRef.current;
    graveyardSelectRef.current = undefined;
    graveyardCloseRef.current = undefined;
    setActiveModal({ type: "none" });
    onSelect?.(index);
  }, []);

  const handleCloseGraveyard = useCallback(() => {
    const onClose = graveyardCloseRef.current;
    graveyardSelectRef.current = undefined;
    graveyardCloseRef.current = undefined;
    setActiveModal({ type: "none" });
    onClose?.();
  }, []);

  return (
    <>
      <PauseModal
        open={activeModal.type === "pause"}
        onResume={handleResume}
        onForfeit={handleForfeit}
      />
      <CardDetailsModal
        card={activeModal.type === "cardDetails" ? activeModal.card : null}
        onClose={handleCloseCardDetails}
      />
      <GraveyardModal
        open={activeModal.type === "graveyard"}
        cards={activeModal.type === "graveyard" ? activeModal.cards : []}
        isSelectionMode={
          activeModal.type === "graveyard" ? activeModal.isSelectionMode : false
        }
        onSelect={handleSelectGraveyardCard}
        onClose={handleCloseGraveyard}
      />
    </>
  );
}
