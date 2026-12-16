import { TRANSLATIONS } from "../constants/Translations";
import { applyHiDPICamera } from "../game/hiDpiCamera";
import { GameState } from "../domain/GameState";
import { Card } from "../objects/Card";
import { CoinFlipModal } from "../objects/CoinFlipModal";
import { ToonButton } from "../objects/ToonButton";
import { FullscreenButton } from "../objects/FullscreenButton";
import type {
  BattleTranslations,
  Difficulty,
  EffectInstructions,
  GamePhase,
  GameSide,
  PlacementMode,
  Slot,
} from "../types/GameTypes";
import { CombatManager } from "../managers/combat/CombatManager";
import type { IBattleContext } from "../interfaces/IBattleContext";
import type { IFieldManager } from "../managers/field/IFieldManager";
import { LAYOUT_CONFIG } from "../constants/LayoutConfig";
import { THEME_CONFIG } from "../constants/ThemeConfig";
import { EventBus } from "../events/EventBus";
import { GameEvent, type TurnStartedPayload } from "../events/GameEvents";
import type { IAIManager } from "../managers/ai/interfaces/IAIManager";
import { AIManager } from "../managers/ai/AIManager";
import { Logger } from "../utils/Logger";
import { DeckGenerator } from "../utils/DeckGenerator";
import type { IGameState } from "../interfaces/IGameState";
import type { ICombatManager } from "../managers/combat/ICombatManager";
import { DeckManager } from "../managers/deck/DeckManager";
import type { IDeckManager } from "../managers/deck/IDeckManager";
import { EffectManager } from "../managers/effect/EffectManager";
import type { IEffectManager } from "../managers/effect/IEffectManager";
import { FieldManager } from "../managers/field/FieldManager";
import { HandManager } from "../managers/hand/HandManager";
import type { IHandManager } from "../managers/hand/IHandManager";
import type { IInputManager } from "../managers/input/IInputManager";
import { InputManager } from "../managers/input/InputManager";
import { LanguageManager } from "../managers/language/LanguageManager";
import type { IPhaseManager } from "../managers/phase/IPhaseManager";
import { PhaseManager } from "../managers/phase/PhaseManager";
import type { IUIManager } from "../managers/ui/IUIManager";
import { UIManager } from "../managers/ui/UIManager";
import type { IBattleLogManager } from "../managers/log/IBattleLogManager";
import { BattleLogManager } from "../managers/log/BattleLogManager";
import type { CardId } from "../constants/CardDatabase";

export interface BattleSceneConfig {
  playerName: string;
  playerDeckIds: CardId[];
  difficulty: Difficulty;
  retriesLeft?: number;
}

export class BattleScene extends Phaser.Scene implements IBattleContext {
  public engine = this;
  public gameState!: IGameState;
  public translationText!: BattleTranslations;
  public phaseManager!: IPhaseManager;
  public playerHand!: IHandManager;
  public opponentHand!: IHandManager;
  public field!: IFieldManager;
  public controls!: IInputManager;
  public playerDeck!: IDeckManager;
  public opponentDeck!: IDeckManager;
  public playerUI!: IUIManager;
  public opponentUI!: IUIManager;
  public combat!: ICombatManager;
  public effects!: IEffectManager;
  public npcAction!: IAIManager;
  protected historyLog!: IBattleLogManager;

  public phaseButton!: ToonButton;
  public pauseButton!: ToonButton;
  private fullscreenButton!: FullscreenButton;
  public playerDisplayName!: string;

  private isChangingPhase: boolean = false;
  private hasTriggeredGameOver: boolean = false;
  public selectedCard: Card | null = null;
  private overlayLayer!: Phaser.GameObjects.Container;
  private gameDifficulty: Difficulty = "EASY";
  private sceneConfig!: BattleSceneConfig;
  private retriesLeft: number = 1;

  constructor() {
    super("BattleScene");
  }

  init(config: BattleSceneConfig) {
    this.hasTriggeredGameOver = false;
    this.sceneConfig = config;
    this.retriesLeft =
      config.retriesLeft !== undefined ? config.retriesLeft : 1;
    this.playerDisplayName = config.playerName || "PLAYER 1";
    this.gameDifficulty = config.difficulty;

    this.gameState = new GameState();
    this.phaseManager = new PhaseManager(this);
    this.field = new FieldManager(this);
    this.controls = new InputManager(this);
    this.combat = new CombatManager(this);
    this.effects = new EffectManager(this);
    this.historyLog = new BattleLogManager(this);

    this.playerUI = new UIManager(this, "PLAYER");
    this.opponentUI = new UIManager(this, "OPPONENT");

    this.playerHand = new HandManager(this, "PLAYER");
    this.opponentHand = new HandManager(this, "OPPONENT");

    this.playerDeck = new DeckManager(this, "PLAYER");
    this.opponentDeck = new DeckManager(this, "OPPONENT");

    const playerDeckIds = Phaser.Utils.Array.Shuffle([...config.playerDeckIds]);
    const NPCDeckIds = DeckGenerator.generateNPCDeck(this.gameDifficulty);

    this.gameState.setPlayerName(this.playerDisplayName);
    this.gameState.initializeDecks(playerDeckIds, NPCDeckIds);
  }

  create() {
    applyHiDPICamera(this);

    const { SCREEN, BATTLE } = LAYOUT_CONFIG;
    const { DEPTHS, COMPONENTS, COLORS } = THEME_CONFIG;

    const lang = LanguageManager.getInstance().currentLanguage;
    const currentTranslations = TRANSLATIONS[lang];
    this.translationText = TRANSLATIONS[lang].battle_scene;
    this.npcAction = new AIManager(this, this.gameDifficulty);

    const cleanupBattleListeners = () => {
      Logger.debug("SYSTEM", "Clean battle scene");
      EventBus.clearBattleListeners();
    };
    this.events.once("shutdown", cleanupBattleListeners);
    this.events.once("destroy", cleanupBattleListeners);

    const bg = this.add.image(
      SCREEN.CENTER_X,
      SCREEN.CENTER_Y,
      "battle-scene-background",
    );
    bg.setDisplaySize(SCREEN.WIDTH, SCREEN.HEIGHT).setDepth(DEPTHS.BACKGROUND);

    //light board dimmer to gently soften baked neon slot glow
    this.add
      .rectangle(
        SCREEN.CENTER_X,
        SCREEN.CENTER_Y,
        SCREEN.WIDTH,
        SCREEN.HEIGHT,
        COLORS.OVERLAY_BLACK,
        0.07,
      )
      .setDepth(DEPTHS.BACKGROUND + 1);

    //global stage: temp container ensures activated cards always render on top
    this.overlayLayer = this.add
      .container(0, 0)
      .setDepth(DEPTHS.OVERLAY_ACTIVATION);

    this.playerUI.setTranslations(currentTranslations);
    this.opponentUI.setTranslations(currentTranslations);

    this.playerUI.setupUI();
    this.opponentUI.setupUI();

    this.playerDeck.createDeckVisual();
    this.opponentDeck.createDeckVisual();

    this.field.setupFieldZones();

    this.phaseButton = new ToonButton(this, {
      x: BATTLE.PHASE_BUTTON.x,
      y: BATTLE.PHASE_BUTTON.y,
      text: "",
      fontSize: "15px",
      textColor: "#ffffff",
      color: COMPONENTS.BUTTONS.PHASE.color,
      hoverColor: COMPONENTS.BUTTONS.PHASE.hoverColor,
      borderColor: COMPONENTS.BUTTONS.PHASE.borderColor,
      width: BATTLE.PHASE_BUTTON.width,
      height: BATTLE.PHASE_BUTTON.height,
    });
    this.phaseButton.setVisible(false).setDepth(DEPTHS.UI_CONTROLS - 1);

    this.pauseButton = new ToonButton(this, {
      x: BATTLE.PAUSE_BUTTON.x,
      y: BATTLE.PAUSE_BUTTON.y,
      text: "⏸",
      textColor: COMPONENTS.BUTTONS.PRIMARY.textColor,
      color: COMPONENTS.BUTTONS.PHASE.color,
      hoverColor: COMPONENTS.BUTTONS.PHASE.hoverColor,
      borderColor: COLORS.GOLD_METAL,
      width: BATTLE.PAUSE_BUTTON.width,
      height: BATTLE.PAUSE_BUTTON.height,
    });
    this.pauseButton.setVisible(true).setDepth(DEPTHS.UI_CONTROLS - 1);

    this.fullscreenButton = new FullscreenButton(this, {
      x: BATTLE.FULLSCREEN_BUTTON.x,
      y: BATTLE.FULLSCREEN_BUTTON.y,
      width: BATTLE.FULLSCREEN_BUTTON.width,
      height: BATTLE.FULLSCREEN_BUTTON.height,
      depth: DEPTHS.UI_CONTROLS - 1,
    });

    this.phaseButton.on("pointerdown", () => {
      if (this.controls.isSelectionLocked()) return;

      this.handleNextPhase();
    });

    this.pauseButton.on("pointerdown", () => {
      this.togglePause();
    });

    this.controls.setupGlobalInputs();

    this.setupEventListeners();

    this.startCoinFlip();
  }

  private startCoinFlip(): void {
    this.pauseButton.setVisible(false);
    this.fullscreenButton.setVisible(false);

    new CoinFlipModal(this, this.translationText.coin_flip, (winnerSide) => {
      this.pauseButton.setVisible(true);
      if (this.scale.fullscreen.available) {
        this.fullscreenButton.setVisible(true);
      }
      this.gameState.setActivePlayer(winnerSide);
      this.startInitialDraw();
    });
  }

  public get currentPhase(): GamePhase {
    return this.gameState.currentPhase;
  }

  private setupEventListeners(): void {
    EventBus.on(GameEvent.MANA_CHANGED, (data) => {
      this.applyManaChanged(data.side, data.amount);
    });

    EventBus.on(GameEvent.LP_CHANGED, (data) => {
      this.applyDamage(data.side, data.amount);
    });

    EventBus.on(GameEvent.GAME_OVER, (data) => {
      if (this.hasTriggeredGameOver) return;
      this.hasTriggeredGameOver = true;
      this.gameState.setGameOver(true);

      this.time.delayedCall(1000, () => {
        this.triggerGameOver(data.loserSide, data.reason);
      });
    });

    EventBus.on(GameEvent.DIRECT_ATTACK, (data) => {
      this.applyDamage(data.targetSide, -data.damage);
    });

    EventBus.on(GameEvent.BATTLE_RESOLVED, (data) => {
      //attacker wins
      if (data.winner == data.attacker) {
        this.applyDamage(data.target.owner, -data.damage);
      }

      //defender wins
      else if (data.winner == data.target) {
        this.applyDamage(data.attacker.owner, -data.damage);
      }
    });

    EventBus.on(GameEvent.GAME_RESUMED, () => {
      if (this.scene.isPaused()) {
        this.scene.resume();
      }
      this.pauseButton.setVisible(true);
      if (this.scale.fullscreen.available) {
        this.fullscreenButton.setVisible(true);
      }
    });

    EventBus.on(GameEvent.TURN_STARTED, (data) => {
      this.handleAITurnBasedAction(data);
    });

    EventBus.on(GameEvent.FIELD_CARD_CLICKED, (data) => {
      this.handleInteractionOrchestrator(data.card);
    });
  }

  private getManagerBySide<T>(
    side: GameSide,
    playerManager: T,
    opponentManager: T,
  ): T {
    return side === "PLAYER" ? playerManager : opponentManager;
  }

  //based on the target
  public getUI(side: GameSide): IUIManager {
    return this.getManagerBySide(side, this.playerUI, this.opponentUI);
  }

  public getHand(side: GameSide): IHandManager {
    return this.getManagerBySide(side, this.playerHand, this.opponentHand);
  }

  public getDeck(side: GameSide): IDeckManager {
    return this.getManagerBySide(side, this.playerDeck, this.opponentDeck);
  }

  //based on the current player
  public get currentDeck(): IDeckManager {
    return this.getDeck(this.gameState.activePlayer);
  }

  public get currentHand(): IHandManager {
    return this.getHand(this.gameState.activePlayer);
  }

  public get currentUI(): IUIManager {
    return this.getUI(this.gameState.activePlayer);
  }

  private startInitialDraw() {
    let delay = 0;
    for (let i = 0; i < 5; i++) {
      this.time.delayedCall(delay, () => {
        const playerData = this.gameState.setDeckState("PLAYER");
        if (playerData) {
          this.playerHand.drawCard(this.playerDeck.position, playerData);
        }

        const opponentData = this.gameState.setDeckState("OPPONENT");
        if (opponentData) {
          this.opponentHand.drawCard(this.opponentDeck.position, opponentData);
        }
      });
      delay += 200;
    }
    this.time.delayedCall(delay, () => {
      if (this.gameState.activePlayer === "PLAYER") {
        this.setPhase("MAIN");
      } else {
        this.npcAction.executeTurn();
      }
    });
  }

  private handleAITurnBasedAction(data: TurnStartedPayload) {
    if (this.gameState.isGameOver) return;

    const isFirstTurn = data.turnCount == 1;
    const side = data.side;

    if (!isFirstTurn) {
      const manaGain = 2;

      EventBus.emit(GameEvent.MANA_CHANGED, {
        side: this.gameState.activePlayer,
        amount: manaGain,
      });
    }

    if (side == "OPPONENT") {
      const drawnCardData = this.gameState.setDeckState("OPPONENT");

      if (drawnCardData) {
        this.getHand(side).drawCard(
          this.getDeck("OPPONENT").position,
          drawnCardData,
        );
      } else {
        //deck out
        Logger.warn("SYSTEM", "Opponent deck out");
        EventBus.emit(GameEvent.GAME_OVER, {
          loserSide: "OPPONENT",
          reason: "DECK OUT",
        });
        return;
      }

      this.time.delayedCall(1000, () => {
        if (!this.gameState.isGameOver) {
          this.npcAction.executeTurn();
        }
      });
    }
  }

  public handlePlayerCard() {
    if (this.currentPhase == "DRAW" && this.gameState.currentTurn !== 1) {
      const activeSide = this.gameState.activePlayer;

      const cardData = this.gameState.setDeckState(activeSide);

      if (cardData) {
        this.setPhase("MAIN");

        this.currentHand.drawCard(this.currentDeck.position, cardData);
      } else {
        //deck out
        EventBus.emit(GameEvent.GAME_OVER, {
          loserSide: activeSide,
          reason: "DECK OUT",
        });
      }
    }
  }

  public setPhase(newPhase: GamePhase) {
    if (this.gameState.isGameOver) return;

    this.gameState.setPhase(newPhase);

    const activePlayer = this.gameState.activePlayer;

    if (newPhase === "CHANGE_TURN") {
      this.gameState.advanceTurnCount();
    }

    EventBus.emit(GameEvent.PHASE_CHANGED, {
      newPhase,
      activePlayer,
    });

    if (newPhase === "DRAW") {
      const actor = activePlayer == "PLAYER" ? this.playerDisplayName : "CPU";
      EventBus.emit(GameEvent.TURN_STARTED, {
        side: this.gameState.activePlayer,
        actor,
        turnCount: this.gameState.currentTurn,
      });
    }
  }

  public finalizeTurnTransition() {
    this.gameState.nextTurn(); // change to oponent and reset to draw phase
    this.setPhase("DRAW");
  }

  private handleNextPhase() {
    if (this.isChangingPhase || this.combat.isAnimating) return;

    this.isChangingPhase = true;
    this.time.delayedCall(500, () => {
      this.isChangingPhase = false;
    });

    const currentTurn = this.gameState.currentTurn;
    if (this.currentPhase === "MAIN") {
      if (currentTurn == 1) {
        this.setPhase("CHANGE_TURN");
      } else {
        this.setPhase("BATTLE");
      }
    } else if (this.currentPhase === "BATTLE") {
      this.setPhase("CHANGE_TURN");
    }
  }

  public handleCardDrop(targetZone: Phaser.GameObjects.Zone, card: Card) {
    const result = this.field.validatePlay(card, targetZone);
    const slot = result.slot!;
    const activeSide = this.gameState.activePlayer;
    const zoneType: "MONSTER" | "SPELL" = targetZone.getData("type");

    if (!result.valid) {
      //mana or slot invalid
      if (result.reason == "MANA") {
        EventBus.emit(GameEvent.INSUFFICIENT_MANA, { side: activeSide });
      } else if (result.reason == "SLOT") {
        EventBus.emit(GameEvent.ZONE_OCCUPIED, { side: activeSide });
      }
      this.currentHand.reorganizeHand();
      return;
    }

    const removedSuccessfully = this.currentHand.removeCard(card);

    if (!removedSuccessfully) {
      this.currentHand.reorganizeHand();
      return;
    }

    this.gameState.setDragging(false);
    this.selectedCard = card;

    this.currentHand.hideHand();

    this.field.previewPlacement(card, slot.x, slot.y);
    this.currentUI.showSelectionMenu(
      slot.x,
      slot.y,
      card,
      async (mode: PlacementMode) => {
        this.selectedCard = null; //apply null to drop card
        await this.executePlay(card, activeSide, zoneType, slot, mode);

        const cardType = card.getType();
        const effect = card.getCardData().effects;

        //fast spell activation
        const isSpellActivated = cardType == "SPELL" && mode == "FACE_UP";

        //effect monster summoned fast activation (ON_SUMMONED and ATK position)
        const isMonsterOnSummon =
          cardType == "EFFECT_MONSTER" &&
          mode == "ATK" &&
          effect?.trigger == "ON_SUMMON";

        if (isSpellActivated || isMonsterOnSummon) {
          const { DURATIONS } = THEME_CONFIG.ANIMATIONS;
          const activationDelay = isMonsterOnSummon
            ? DURATIONS.VERY_SLOW
            : DURATIONS.SLOW;
          await new Promise((resolve) =>
            this.time.delayedCall(activationDelay, resolve),
          );
          await this.cardActivation(card, activeSide);
        }
      },
      () => this.cancelPlacement(),
    );
  }

  public cancelPlacement() {
    this.currentUI.clearSelectionMenu();
    this.currentHand.showHand();

    if (!this.selectedCard) return;
    const card = this.selectedCard;

    const isRevivingTarget = this.effects.isSelectingTarget;

    this.tweens.killTweensOf(card);

    if (isRevivingTarget) {
      this.field.moveToGraveyard(card);
      this.effects.cancelTargeting();
    } else {
      //return card to hand
      this.currentHand.addCardBack(this.selectedCard);
    }

    this.selectedCard.setInteractive();
    this.selectedCard.setDepth(100);

    this.selectedCard = null;
  }

  public async executePlay(
    card: Card,
    side: GameSide,
    type: "MONSTER" | "SPELL",
    slot: Slot,
    mode: PlacementMode,
  ) {
    const hand = side == "PLAYER" ? this.playerHand : this.opponentHand;
    const { manaCost } = card.getCardData();

    EventBus.emit(GameEvent.MANA_CHANGED, {
      side: card.owner,
      amount: -manaCost,
    });

    if (hand.isCardInHand(card)) {
      hand.removeCard(card);
    }

    this.field.occupySlot(side, type, slot.index, card);
    await this.field.playCardToZone(card, slot.x, slot.y, mode);

    Logger.debug("SYSTEM", `Card ${card.getName()} is set`);
  }

  private handleInteractionOrchestrator(card: Card) {
    if (this.gameState.isGameOver) return;

    const { x, y } = card;

    // effect priority
    if (this.effects.isSelectingTarget) {
      this.effects.handleGlobalClick(card);
      return;
    }

    // trigger response
    if (this.effects.isSelectingResponse) {
      this.effects.handleGlobalClick(card);
      return;
    }

    // battle
    if (this.combat.isSelectingTarget) {
      this.combat.handleCardSelection(card);
      return;
    }

    EventBus.emit(GameEvent.REQUEST_CARD_MENU, { card, x, y });
  }

  public cardActivation(
    card: Card,
    side: GameSide,
    instructions?: EffectInstructions,
  ): Promise<void> {
    if (card.location === "GRAVEYARD") {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const { SCREEN, BATTLE } = LAYOUT_CONFIG;
      const { COLORS, ANIMATIONS } = THEME_CONFIG;
      const isEffectMonster = card.getType() === "EFFECT_MONSTER";

      card.disableInteractive();
      card.suspendHighlights();

      //save original position
      const originalPos = {
        x: card.x,
        y: card.y,
        angle: card.angle,
        scale: card.scale,
      };

      card.activate();
      card.setHandVisuals();
      if (card.fieldStatsBadge) card.fieldStatsBadge.setVisible(false);

      //creating a temporary point to store position data
      const tempPoint = new Phaser.Math.Vector2();

      //capture the card's absolute world position for coord mapping
      card.visualElements.getWorldPoint(tempPoint);

      //add black background into overlay container
      const background = this.add
        .rectangle(
          SCREEN.CENTER_X,
          SCREEN.CENTER_Y,
          SCREEN.WIDTH,
          SCREEN.HEIGHT,
          COLORS.OVERLAY_BLACK,
          0.7,
        )
        .setAlpha(0)
        .setDepth(0)
        .setInteractive();

      this.tweens.add({
        targets: background,
        alpha: 0.7,
        duration: ANIMATIONS.DURATIONS.BASE,
      });

      if (card.parentContainer) {
        //remove from parent container to add into temp overlay
        card.parentContainer.remove(card);
      }

      // add background and card into temp container
      this.overlayLayer.add([background, card]);
      card.setPosition(tempPoint.x, tempPoint.y);
      card.setDepth(100); // background depth 0, card 100

      this.tweens.add({
        targets: card,
        x: BATTLE.ACTIVATION_CENTER.x, // x center (1280 / 2)
        y: BATTLE.ACTIVATION_CENTER.y, // y center (720 / 2)
        angle: 0,
        scale: 1,
        duration: ANIMATIONS.DURATIONS.MEDIUM_SLOW,
        ease: ANIMATIONS.EASING.SPRING,
      });

      this.time.delayedCall(1000, () => {
        this.tweens.add({
          targets: background,
          alpha: 0,
          duration: ANIMATIONS.DURATIONS.BASE,
          onComplete: async () => {
            background.destroy();
            this.overlayLayer.remove(card);
            this.add.existing(card);
            if (!this.gameState.isGameOver && !this.combat.currentAttacker) {
              this.currentHand.showHand();
            }

            if (!isEffectMonster) {
              // remove card from slot
              this.field.releaseSlot(card, side);

              // move card to graveyard
              this.field.moveToGraveyard(card);
            } else {
              await new Promise<void>((done) => {
                //effect monster returns into original position after active effect
                this.tweens.add({
                  targets: card,
                  x: originalPos.x,
                  y: originalPos.y,
                  angle: originalPos.angle,
                  scale: originalPos.scale,
                  duration: ANIMATIONS.DURATIONS.MEDIUM_SLOW,
                  ease: ANIMATIONS.EASING.SMOOTH,
                  onComplete: () => {
                    card.setFieldVisuals();
                    if (
                      !this.gameState.isGameOver &&
                      !this.combat.currentAttacker
                    ) {
                      this.currentHand.showHand();
                    }

                    card.setInteractive({ useHandCursor: true });
                    card.setDepth(10); //back to default card depth in field
                    card.resumeHighlights();

                    done();
                  },
                });
              });
            }

            try {
              await this.effects.applyCardEffect(card, instructions);
            } catch (error) {
              Logger.error("Erro durante a execução do efeito:", error);
            } finally {
              resolve();
            }
          },
        });
      });
    });
  }

  public async onAttackDeclared(attacker: Card, target?: Card): Promise<void> {
    this.combat.currentAttacker = attacker;
    attacker.startAttackHighlight();

    if (target) {
      this.combat.isSelectingTarget = true;
      await this.combat.handleCardSelection(target);
    } else {
      await this.combat.prepareTargeting(attacker);
    }
  }

  public triggerGameOver(
    loserSide: GameSide,
    reason: "DEFEAT" | "DECK OUT",
  ): void {
    const { SCREEN } = LAYOUT_CONFIG;
    const { COLORS, DEPTHS, ANIMATIONS, FONTS } = THEME_CONFIG;

    this.clearAllMenus();
    this.combat.cancelTarget();
    this.effects.cancelTargeting();
    this.field.clearSlotHighlights?.();

    //reset any active card hover zoom before hiding the hand behind the overlay
    this.playerHand.hand.forEach((card) => {
      this.tweens.killTweensOf(card.visualElements);
      card.visualElements.setY(0);
      card.visualElements.setScale(1);
    });
    this.playerHand.hideHand();

    this.pauseButton.setVisible(false);
    this.fullscreenButton.setVisible(false);
    this.phaseButton.setVisible(false);

    // Interactive full-screen blocker absorbs hover and click events from cards underneath
    const overLay = this.add
      .rectangle(
        SCREEN.CENTER_X,
        SCREEN.CENTER_Y,
        SCREEN.WIDTH,
        SCREEN.HEIGHT,
        COLORS.OVERLAY_BLACK,
      )
      .setAlpha(0)
      .setDepth(DEPTHS.OVERLAY_BANNER - 1)
      .setInteractive();

    this.tweens.add({
      targets: overLay,
      alpha: 0.82,
      duration: ANIMATIONS.DURATIONS.SLOW,
    });

    const isPlayerWinner = loserSide === "OPPONENT";
    const displayMessage = isPlayerWinner
      ? this.translationText.win_battle
      : this.translationText.lose_battle;
    const textColor = isPlayerWinner ? COLORS.LP_HEAL : COLORS.LP_DAMAGE;

    const gameOverText = this.add
      .text(SCREEN.CENTER_X, SCREEN.CENTER_Y - 85, displayMessage, {
        fontSize: "64px",
        fontFamily: FONTS.FAMILY_DISPLAY,
        fontStyle: "italic",
        stroke: "#000000",
        strokeThickness: 6,
        color: textColor,
        padding: { x: 10, y: 10 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTHS.OVERLAY_BANNER)
      .setScale(5)
      .setAlpha(0);

    const subtitleElements: Phaser.GameObjects.Text[] = [];

    if (reason === "DECK OUT") {
      const reasonMsg = isPlayerWinner
        ? this.translationText.game_over.deck_out_win
        : this.translationText.game_over.deck_out_lose;

      const reasonText = this.add
        .text(SCREEN.CENTER_X, SCREEN.CENTER_Y - 18, reasonMsg, {
          fontSize: "22px",
          fontFamily: FONTS.FAMILY_PRIMARY,
          fontStyle: "bold",
          color: COLORS.GOLD_GLOW,
          stroke: "#000000",
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(DEPTHS.OVERLAY_BANNER)
        .setAlpha(0);

      subtitleElements.push(reasonText);
    }

    const summaryMsg = this.translationText.game_over.summary
      .replace("{turns}", String(this.gameState.currentTurn))
      .replace("{lp}", String(this.gameState.getHP("PLAYER")));

    const summaryText = this.add
      .text(
        SCREEN.CENTER_X,
        reason === "DECK OUT" ? SCREEN.CENTER_Y + 22 : SCREEN.CENTER_Y - 5,
        summaryMsg,
        {
          fontSize: "19px",
          fontFamily: FONTS.FAMILY_PRIMARY,
          fontStyle: "bold",
          color: "#EAEAEA",
          stroke: "#000000",
          strokeThickness: 3,
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTHS.OVERLAY_BANNER)
      .setAlpha(0);

    subtitleElements.push(summaryText);

    this.tweens.add({
      targets: gameOverText,
      scale: 1,
      alpha: 1,
      duration: ANIMATIONS.DURATIONS.MEDIUM_SLOW,
      ease: ANIMATIONS.EASING.SNAPPY,
      onComplete: () => {
        this.tweens.add({
          targets: subtitleElements,
          alpha: 1,
          duration: ANIMATIONS.DURATIONS.BASE,
          ease: ANIMATIONS.EASING.SMOOTH,
        });

        this.time.delayedCall(450, () => {
          this.showGameOverButtons(loserSide);
        });
      },
    });
  }

  private applyDamage(side: GameSide, amount: number) {
    if (amount == 0) return;

    const startLP = this.gameState.getHP(side);

    this.gameState.modifyHP(side, amount);

    const targetLP = this.gameState.getHP(side);

    this.getUI(side).animateLPChange(amount, startLP, targetLP);

    if (targetLP <= 0) {
      this.time.delayedCall(1500, () => {
        EventBus.emit(GameEvent.GAME_OVER, {
          loserSide: side,
          reason: "DEFEAT",
        });
      });
    }
  }

  private showGameOverButtons(loserSide: GameSide): void {
    const { SCREEN } = LAYOUT_CONFIG;
    const { DEPTHS } = THEME_CONFIG;
    const { battle_buttons } = this.translationText;

    const isPlayerWinner = loserSide == "OPPONENT";
    let isTransitioning = false;

    const fadeAndRun = (callback: () => void) => {
      if (isTransitioning) return;
      isTransitioning = true;
      this.cameras.main.fadeOut(500, 0, 0, 0);
      this.cameras.main.once("camerafadeoutcomplete", callback);
    };

    if (isPlayerWinner) {
      //quick-duel flow
      const menuBtn = new ToonButton(this, {
        x: SCREEN.CENTER_X - 125,
        y: SCREEN.CENTER_Y + 100,
        text: battle_buttons.back_to_menu,
        width: 220,
        height: 50,
        ...THEME_CONFIG.COMPONENTS.BUTTONS.SECONDARY,
      }).setDepth(DEPTHS.OVERLAY_BANNER);

      menuBtn.on("pointerdown", () => {
        fadeAndRun(() => EventBus.emit(GameEvent.RETURN_TO_MENU, {}));
      });

      const playAgainBtn = new ToonButton(this, {
        x: SCREEN.CENTER_X + 125,
        y: SCREEN.CENTER_Y + 100,
        text: battle_buttons.play_again,
        width: 220,
        height: 50,
      }).setDepth(DEPTHS.OVERLAY_BANNER);

      playAgainBtn.on("pointerdown", () => {
        fadeAndRun(() =>
          this.scene.restart({
            ...this.sceneConfig,
            retriesLeft: 1,
          }),
        );
      });
      return;
    }

    //player lost but he has one more chance
    if (this.retriesLeft > 0) {
      const retryBtn = new ToonButton(this, {
        x: SCREEN.CENTER_X + 125,
        y: SCREEN.CENTER_Y + 100,
        text: battle_buttons.rematch,
        width: 220,
        height: 50,
      }).setDepth(DEPTHS.OVERLAY_BANNER);

      retryBtn.on("pointerdown", () => {
        fadeAndRun(() =>
          this.scene.restart({
            ...this.sceneConfig,
            retriesLeft: this.retriesLeft - 1,
          }),
        );
      });

      const giveUpBtn = new ToonButton(this, {
        x: SCREEN.CENTER_X - 125,
        y: SCREEN.CENTER_Y + 100,
        text: battle_buttons.surrender,
        width: 220,
        height: 50,
        ...THEME_CONFIG.COMPONENTS.BUTTONS.SECONDARY,
      }).setDepth(DEPTHS.OVERLAY_BANNER);

      giveUpBtn.on("pointerdown", () => {
        fadeAndRun(() => EventBus.emit(GameEvent.RETURN_TO_MENU, {}));
      });
    } else {
      const menuBtn = new ToonButton(this, {
        x: SCREEN.CENTER_X,
        y: SCREEN.CENTER_Y + 100,
        text: battle_buttons.back_to_menu,
        width: 220,
        height: 50,
        ...THEME_CONFIG.COMPONENTS.BUTTONS.SECONDARY,
      }).setDepth(DEPTHS.OVERLAY_BANNER);

      menuBtn.on("pointerdown", () => {
        fadeAndRun(() => EventBus.emit(GameEvent.RETURN_TO_MENU, {}));
      });
    }
  }

  public applyManaChanged(side: GameSide, amount: number): void {
    this.gameState.modifyMana(side, amount);

    const newMana = this.gameState.getMana(side);

    this.getUI(side).animateManaChange(newMana);
  }

  public clearAllMenus(): void {
    this.playerUI.clearSelectionMenu();
    this.opponentUI.clearSelectionMenu();
  }

  public togglePause(): void {
    this.pauseButton.setVisible(false);
    this.fullscreenButton.setVisible(false);

    this.scene.pause();

    EventBus.emit(GameEvent.GAME_PAUSED, { message: "pause" });
  }
}
