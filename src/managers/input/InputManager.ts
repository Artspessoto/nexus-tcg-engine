import type { IInputManager } from "../input/IInputManager";
import type { IBattleContext } from "../../interfaces/IBattleContext";
import type { Card } from "../../objects/Card";
import { THEME_CONFIG } from "../../constants/ThemeConfig";
import { Logger } from "../../utils/Logger";

export class InputManager implements IInputManager {
  private context: IBattleContext;
  private touchFocusedCard: Card | null = null;

  constructor(context: IBattleContext) {
    this.context = context;
  }

  public setupGlobalInputs() {
    this.context.engine.input.mouse?.disableContextMenu();
    this.context.engine.input.dragDistanceThreshold = 16;

    this.context.engine.input.on(
      "pointerdown",
      (
        pointer: Phaser.Input.Pointer,
        currentlyOver: Phaser.GameObjects.GameObject[],
      ) => {
        Logger.debug(
          "SYSTEM",
          `X: ${Math.round(pointer.worldX)}, Y: ${Math.round(pointer.worldY)}`,
        );

        if (this.context.gameState.isGameOver) return;

        if (
          this.touchFocusedCard &&
          !currentlyOver.includes(this.touchFocusedCard)
        ) {
          this.clearTouchFocus();
        }

        if (pointer.rightButtonDown()) {
          if (this.context.effects.isSelectingResponse) {
            this.context.effects.cancelResponseAction();
            return;
          }
          if (this.context.currentPhase === "BATTLE") {
            this.context.combat.cancelTarget();
          }
        }

        //click action into void
        if (currentlyOver.length === 0) {
          const activeSide = this.context.gameState.activePlayer;

          if (this.context.effects.isSelectingResponse) {
            this.context.effects.cancelResponseAction();
            this.context.clearAllMenus();
            return;
          }

          if (this.context.gameState.activePlayer !== "PLAYER") {
            return;
          }

          if (this.isSelectionLocked()) return;

          this.context.cancelPlacement();
          this.context.clearAllMenus();
          this.context.getHand(activeSide).showHand();

          //cancel effect target
          if (this.context.effects.isSelectingTarget) {
            this.context.effects.cancelTargeting();
          }

          // cancel combat target
          if (this.context.currentPhase === "BATTLE") {
            this.context.combat.cancelTarget();
          }
        }
      },
    );

    this.context.engine.input.keyboard?.on("keydown-SPACE", () => {
      if (this.context.gameState.isGameOver) return;
      this.context.handlePlayerCard();
    });

    this.context.engine.input.keyboard?.on("keydown-ESC", () => {
      if (this.isSelectionLocked()) return;

      //cancel trap or monster effect response
      if (this.context.effects.isSelectingResponse) {
        this.context.effects.cancelResponseAction();
        this.context.clearAllMenus();
        return;
      }

      //cancel target into battle phase
      if (this.context.currentPhase == "BATTLE") {
        this.context.combat.cancelTarget();
      }
      this.clearTouchFocus();
      this.context.cancelPlacement();
    });
  }

  public setupCardInteractions(card: Card) {
    card.setInteractive({ draggable: true });
    this.context.engine.input.setDraggable(card);

    // hover effect (Zoom) — desktop only (pointerover/pointerout fire on tap release in touch)
    card.on("pointerover", (pointer?: Phaser.Input.Pointer) => {
      if (pointer?.wasTouch) return;
      this.handleCardHover(card);
    });
    card.on("pointerout", (pointer?: Phaser.Input.Pointer) => {
      if (pointer?.wasTouch) return;
      this.handleCardOut(card);
    });
    card.on("pointerdown", (pointer?: Phaser.Input.Pointer) => {
      if (!pointer?.wasTouch || this.shouldBlockHover()) return;

      if (this.touchFocusedCard && this.touchFocusedCard !== card) {
        this.clearTouchFocus();
      }

      if (this.touchFocusedCard !== card) {
        this.touchFocusedCard = card;
        this.handleCardHover(card);
      }
    });

    this.setupDragEvents(card);
  }

  private clearTouchFocus() {
    if (!this.touchFocusedCard) return;

    const card = this.touchFocusedCard;
    this.touchFocusedCard = null;

    if (card.active && card.location === "HAND") {
      this.handleCardOut(card);
    }
  }

  //card on focus (hand)
  private handleCardHover(card: Card) {
    const { COMPONENTS, ANIMATIONS } = THEME_CONFIG;

    if (this.shouldBlockHover()) return;

    this.context.tweens.add({
      targets: card.visualElements,
      y: COMPONENTS.CARD.OFFSETS.HOVER_Y,
      scale: COMPONENTS.CARD.SCALES.ZOOM,
      duration: ANIMATIONS.DURATIONS.FAST,
      ease: ANIMATIONS.EASING.SPRING,
    });
    card.setDepth(200);
  }

  //card stop focus (hand)
  private handleCardOut(card: Card) {
    const { ANIMATIONS } = THEME_CONFIG;
    if (this.context.gameState.isDragging) return;

    this.context.tweens.add({
      targets: card.visualElements,
      y: 0,
      scale: 1,
      duration: ANIMATIONS.DURATIONS.FAST,
      ease: ANIMATIONS.EASING.SMOOTH,
    });

    this.context.getHand(card.owner).reorganizeHand();
  }

  public setupDragEvents(card: Card) {
    const { ANIMATIONS, COMPONENTS, DEPTHS } = THEME_CONFIG;

    card.on("dragstart", (pointer: Phaser.Input.Pointer) => {
      if (
        this.context.gameState.activePlayer !== "PLAYER" ||
        this.context.currentPhase !== "MAIN" ||
        this.isSelectionLocked() ||
        this.context.combat.isAnimating
      ) {
        this.context.engine.input.setDragState(pointer, 0);
        return;
      }

      if (this.touchFocusedCard === card) {
        this.touchFocusedCard = null;
      } else {
        this.clearTouchFocus();
      }

      this.context.gameState.setDragging(true);
      this.context.field.highlightValidSlots?.(card);
      this.context.tweens.killTweensOf(card);
      this.context.tweens.killTweensOf(card.visualElements);
      card.visualElements.setY(0);
      card.visualElements.setScale(1);

      this.context.tweens.add({
        targets: card,
        scale: COMPONENTS.CARD.SCALES.DEFAULT_HAND,
        duration: ANIMATIONS.DURATIONS.VERY_FAST,
        ease: ANIMATIONS.EASING.SMOOTH,
      });
      card.setDepth(DEPTHS.HAND_DRAG);
    });

    card.on(
      "drag",
      (_pointer: Phaser.Input.Pointer, dragX: number, dragY: number) => {
        if (this.isSelectionLocked()) return;

        card.visualElements.setY(0);
        card.visualElements.setScale(1);
        card.setPosition(dragX, dragY);
      },
    );

    card.on(
      "dragend",
      (
        _pointer: Phaser.Input.Pointer,
        _dragX: number,
        _dragY: number,
        dropped: boolean,
      ) => {
        this.context.gameState.setDragging(false);
        this.context.field.clearSlotHighlights?.();
        const activeSide = this.context.gameState.activePlayer;
        if (!dropped) this.context.getHand(activeSide).reorganizeHand();
      },
    );

    card.on(
      "drop",
      (_pointer: Phaser.Input.Pointer, targetZone: Phaser.GameObjects.Zone) => {
        this.context.field.clearSlotHighlights?.();
        if (this.isSelectionLocked()) return;
        this.context.handleCardDrop(targetZone, card);
      },
    );
  }

  //this lock prevents everything (void click, drag cards, hover effect) in revive mode or game over
  public isSelectionLocked(): boolean {
    return (
      this.context.gameState.isGameOver ||
      (this.context.effects.isSelectingTarget && !!this.context.selectedCard)
    );
  }

  //lock prevents hover action
  private shouldBlockHover(): boolean {
    return this.context.gameState.isDragging || this.isSelectionLocked();
  }
}
