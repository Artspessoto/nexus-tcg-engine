import type { ICardModel, StatUpdateResult } from "../interfaces/ICardModel";
import type {
  CardLocation,
  CardType,
  CardData,
  PassiveEffect,
} from "../types/CardTypes";
import type { GameSide, DefaultMode } from "../types/GameTypes";

export class CardModel implements ICardModel {
  //obj control
  public location: CardLocation = "DECK"; //card initial location
  public readonly originalOwner: GameSide; //real owner of card
  public owner: GameSide; //card controller
  public hasAttacked: boolean = false; //attack controller
  public hasActivatedEffect: boolean = false; //effect controller
  public setTurn: number = -1;
  public hasChangedPosition: boolean = false;

  private _isFaceDown: boolean = false;
  private _mode: DefaultMode = "ATK";

  private baseData: CardData;
  private currentData: CardData;
  public cardType: CardType;

  constructor(data: CardData, owner: GameSide, originalOwner: GameSide) {
    this.owner = owner;
    this.originalOwner = originalOwner;

    this.currentData = { ...data };
    this.baseData = { ...data };

    this.cardType = data.type;
  }

  public getCardData(): CardData {
    return this.currentData;
  }

  public getBaseData(): CardData {
    return this.baseData;
  }

  public getType(): CardType {
    return this.cardType;
  }

  public get isFaceDown(): boolean {
    return this._isFaceDown;
  }

  public get isAtkMode(): boolean {
    return this._mode === "ATK";
  }

  public get isDefMode(): boolean {
    return this._mode === "DEF";
  }

  public setMode(mode: DefaultMode): void {
    this._mode = mode;
  }

  public setLocation(newLocation: CardLocation, currentTurn?: number): void {
    this.location = newLocation;

    if (this.location == "FIELD" && currentTurn !== undefined) {
      this.setTurn = currentTurn;
    }
  }

  public setOwner(cardOwner: GameSide): void {
    this.owner = cardOwner;
  }

  public setFaceDown(): void {
    this._isFaceDown = true;
  }

  public setFaceUp(): void {
    this._isFaceDown = false;
  }

  public updateStat(
    newValue: number,
    statType: "atk" | "def",
  ): StatUpdateResult {
    this.currentData[statType] = newValue;

    const baseValue = this.baseData[statType];
    const isBuff = baseValue !== undefined && newValue > baseValue;
    const isNerf = baseValue !== undefined && newValue < baseValue;

    return { newValue, baseValue, isBuff, isNerf };
  }

  public resetStats(): void {
    this.currentData = { ...this.baseData };
  }

  public hasPassive(passive: PassiveEffect): boolean {
    return this.currentData.passive?.includes(passive) ?? false;
  }

  public updateData(data: CardData): void {
    //update a card without create new instance
    this.baseData = { ...data };
    this.currentData = { ...data };
    this.cardType = data.type;
  }
}
