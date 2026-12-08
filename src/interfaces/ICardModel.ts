import type {
  CardData,
  CardLocation,
  CardType,
  PassiveEffect,
} from "../types/CardTypes";
import type { DefaultMode, GameSide } from "../types/GameTypes";

export interface ICardModel {
  //obj control
  location: CardLocation; //card initial location
  readonly originalOwner: GameSide; //real owner of card
  readonly isFaceDown: boolean;
  readonly isAtkMode: boolean;
  readonly isDefMode: boolean;
  owner: GameSide; //card controller
  hasAttacked: boolean; //attack controller
  hasActivatedEffect: boolean; //effect controller
  setTurn: number;
  hasChangedPosition: boolean;
  cardType: CardType;

  getCardData(): CardData;
  getBaseData(): CardData;
  getType(): CardType;
  setMode(mode: DefaultMode): void;
  setLocation(newLocation: CardLocation, currentTurn?: number): void;
  setOwner(cardOwner: GameSide): void;
  setFaceDown(): void;
  setFaceUp(): void;
  updateStat(newValue: number, statType: "atk" | "def"): StatUpdateResult;
  resetStats(): void;
  hasPassive(passive: PassiveEffect): boolean;
  updateData(data: CardData): void;
}

export interface StatUpdateResult {
  newValue: number;
  baseValue: number | undefined;
  isBuff: boolean;
  isNerf: boolean;
}
