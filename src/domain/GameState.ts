import type { GamePhase, GameSide } from "../types/GameTypes";
import { LAYOUT_CONFIG } from "../constants/LayoutConfig";
import type { CardData } from "../types/CardTypes";
import { CARD_DATABASE, type CardId } from "../constants/CardDatabase";
import type { IGameState } from "../interfaces/IGameState";

export class GameState implements IGameState {
  private _currentPhase: GamePhase = "DRAW";
  private _isDragging: boolean = false;
  private _isGameOver: boolean = false;
  private _activePlayer: GameSide = "PLAYER";
  private _playerDeck: CardId[] = [];
  private _opponentDeck: CardId[] = [];
  private _playerName!: string;

  public playerHP: number = LAYOUT_CONFIG.GAME_STATE.BASE_LP;
  public opponentHP: number = LAYOUT_CONFIG.GAME_STATE.BASE_LP;
  public playerMana: number = LAYOUT_CONFIG.GAME_STATE.BASE_MANA;
  public opponentMana: number = LAYOUT_CONFIG.GAME_STATE.BASE_MANA;
  public currentTurn: number = 1;

  constructor() {}

  get activePlayer(): GameSide {
    return this._activePlayer;
  }

  get currentPhase(): GamePhase {
    return this._currentPhase;
  }

  get playerName(): string {
    return this._playerName;
  }

  get isDragging(): boolean {
    return this._isDragging;
  }

  get isGameOver(): boolean {
    return this._isGameOver;
  }

  get playerDeck(): CardId[] {
    return this._playerDeck;
  }

  public initializeDecks(playerDeck?: CardId[], opponentDeck?: CardId[]): void {
    this._playerDeck = playerDeck || [];
    this._opponentDeck = opponentDeck || [];
  }

  public getHP(side: GameSide): number {
    return side === "PLAYER" ? this.playerHP : this.opponentHP;
  }

  public getMana(side: GameSide): number {
    return side === "PLAYER" ? this.playerMana : this.opponentMana;
  }

  public modifyHP(side: GameSide, amount: number) {
    const currentLP = this.getHP(side);
    const newLP = currentLP + amount;

    const finalLP = Math.max(0, newLP);

    this.setHP(side, finalLP);
  }

  public modifyMana(side: GameSide, amount: number) {
    if (side === "PLAYER") this.playerMana += amount;
    else this.opponentMana += amount;
  }

  public setActivePlayer(side: GameSide): void {
    this._activePlayer = side;
  }

  public setHP(side: GameSide, amount: number) {
    if (side === "PLAYER") this.playerHP = amount;
    else this.opponentHP = amount;
  }

  public setPhase(phase: GamePhase) {
    this._currentPhase = phase;
  }

  public setPlayerName(name: string) {
    return (this._playerName = name);
  }

  public setDeckState(side: GameSide): CardData | null {
    const deck = side == "PLAYER" ? this._playerDeck : this._opponentDeck;

    //deck out condition
    if (deck.length == 0) return null;

    const cardId = deck.pop();

    if (!cardId) return null;

    return CARD_DATABASE[cardId];
  }

  public getDeckCount(side: GameSide): number {
    return side == "PLAYER"
      ? this._playerDeck.length
      : this._opponentDeck.length;
  }

  public nextTurn() {
    this._activePlayer =
      this._activePlayer === "PLAYER" ? "OPPONENT" : "PLAYER";
    this._currentPhase = "DRAW"; //reset to initial phase in next turn
  }

  public advanceTurnCount() {
    this.currentTurn++;
  }

  public setDragging(value: boolean) {
    this._isDragging = value;
  }

  public setGameOver(value: boolean) {
    this._isGameOver = value;
  }
}
