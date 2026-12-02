import type { Card } from "../../objects/Card";
import type { GameSide } from "../../types/GameTypes";

export interface ICombatManager {
  isSelectingTarget: boolean;
  currentAttacker: Card | null;
  currentTarget: Card | null;
  isAnimating: boolean;
  prepareTargeting(attacker: Card): Promise<void>;
  handleCardSelection(target: Card): Promise<void>;
  destroyCard(card: Card, side: GameSide, silent?: boolean): void;
  cancelTarget(): void;
  handleGlobalClick(card: Card): void
}
