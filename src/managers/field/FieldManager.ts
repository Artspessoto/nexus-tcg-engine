import Phaser from "phaser";
import { LAYOUT_CONFIG } from "../../constants/LayoutConfig";
import { THEME_CONFIG } from "../../constants/ThemeConfig";
import { EventBus } from "../../events/EventBus";
import { GameEvent, type PhaseChangedPayload } from "../../events/GameEvents";
import type { IBattleContext } from "../../interfaces/IBattleContext";
import type { IFieldManager, IFieldPlayResult } from "../field/IFieldManager";
import type { Card } from "../../objects/Card";
import type { GameSide, PlacementMode } from "../../types/GameTypes";
import { playPositionEffect } from "../../utils/BattleVfx";

export class FieldManager implements IFieldManager {
  private context: IBattleContext;

  //null = empty slot, Card = slot full
  public monsterSlots = {
    PLAYER: [null, null, null] as (Card | null)[],
    OPPONENT: [null, null, null] as (Card | null)[],
  };

  public spellSlots = {
    PLAYER: [null, null, null] as (Card | null)[],
    OPPONENT: [null, null, null] as (Card | null)[],
  };

  public graveyardSlot = {
    PLAYER: [] as Card[],
    OPPONENT: [] as Card[],
  };

  private slotHighlightGraphics?: Phaser.GameObjects.Graphics;
  private slotHighlightTween?: Phaser.Tweens.Tween;

  constructor(context: IBattleContext) {
    this.context = context;

    EventBus.on(GameEvent.PHASE_CHANGED, (data: PhaseChangedPayload) => {
      if (data.newPhase == "CHANGE_TURN") {
        this.resetFieldFlags();
      }
    });
  }

  public setupFieldZones() {
    const { FIELD } = LAYOUT_CONFIG;
    const sides: GameSide[] = ["PLAYER", "OPPONENT"];

    sides.forEach((side) => {
      //Monster Zones
      FIELD[side].MONSTER.forEach((pos, i) => {
        this.context.add
          .zone(pos.x, pos.y, FIELD.ZONE_SIZE.W, FIELD.ZONE_SIZE.H)
          .setRectangleDropZone(FIELD.ZONE_SIZE.W, FIELD.ZONE_SIZE.H)
          .setData("type", "MONSTER")
          .setData("side", side)
          .setData("index", i);
      });

      //Spell/Trap Zones
      FIELD[side].SPELL.forEach((pos, i) => {
        this.context.add
          .zone(pos.x, pos.y, FIELD.ZONE_SIZE.W, FIELD.ZONE_SIZE.H)
          .setRectangleDropZone(FIELD.ZONE_SIZE.W, FIELD.ZONE_SIZE.H)
          .setData("type", "SPELL")
          .setData("side", side)
          .setData("index", i);
      });
    });

    this.drawSlotEmblems();
  }

  private drawSlotEmblems(): void {
    const { FIELD } = LAYOUT_CONFIG;
    const { DEPTHS } = THEME_CONFIG;
    const emblemDepth = DEPTHS.BACKGROUND + 2;
    const sides: GameSide[] = ["PLAYER", "OPPONENT"];

    const gfx = this.context.add.graphics().setDepth(emblemDepth);

    sides.forEach((side) => {
      // Subtle sword emblem engraved on monster zones
      FIELD[side].MONSTER.forEach((pos) => {
        this.context.add
          .image(pos.x, pos.y, "crossed-swords")
          .setDisplaySize(32, 32)
          .setTint(0xffe082)
          .setAlpha(0.15)
          .setDepth(emblemDepth);
      });

      // Subtle arcane diamond emblem engraved on spell/trap zones
      FIELD[side].SPELL.forEach((pos) => {
        const s = 14;
        gfx.lineStyle(2, 0x8be9fd, 0.22);
        gfx.lineBetween(pos.x, pos.y - s, pos.x + s, pos.y);
        gfx.lineBetween(pos.x + s, pos.y, pos.x, pos.y + s);
        gfx.lineBetween(pos.x, pos.y + s, pos.x - s, pos.y);
        gfx.lineBetween(pos.x - s, pos.y, pos.x, pos.y - s);
        gfx.fillStyle(0x8be9fd, 0.16);
        gfx.fillCircle(pos.x, pos.y, 3);
      });

      // Graveyard tombstone emblem so left slots are immediately recognizable
      const gy = FIELD[side].GRAVEYARD;
      const stoneW = 28;
      const stoneH = 32;
      const topY = gy.y - stoneH / 2;

      gfx.fillStyle(0xcfb35d, 0.16);
      gfx.fillRoundedRect(gy.x - stoneW / 2, topY, stoneW, stoneH, {
        tl: 14,
        tr: 14,
        bl: 3,
        br: 3,
      });
      gfx.lineStyle(2, 0xcfb35d, 0.42);
      gfx.strokeRoundedRect(gy.x - stoneW / 2, topY, stoneW, stoneH, {
        tl: 14,
        tr: 14,
        bl: 3,
        br: 3,
      });
      // Base pedestal
      gfx.fillStyle(0xcfb35d, 0.35);
      gfx.fillRoundedRect(
        gy.x - stoneW / 2 - 4,
        topY + stoneH - 3,
        stoneW + 8,
        5,
        2,
      );
      // Engraved cross inside tombstone
      gfx.lineStyle(2, 0xcfb35d, 0.45);
      gfx.lineBetween(gy.x, topY + 9, gy.x, topY + 23);
      gfx.lineBetween(gy.x - 5, topY + 14, gy.x + 5, topY + 14);
    });
  }

  public highlightValidSlots(card: Card): void {
    this.clearSlotHighlights();

    if (
      this.context.currentPhase !== "MAIN" ||
      this.context.gameState.activePlayer !== "PLAYER"
    ) {
      return;
    }

    const cardData = card.getCardData();
    const currentMana = this.context.gameState.getMana("PLAYER");
    if (cardData.manaCost > currentMana) return;

    const cardType = card.getType();
    const zoneType: "MONSTER" | "SPELL" = cardType.includes("MONSTER")
      ? "MONSTER"
      : "SPELL";

    const slots =
      zoneType === "MONSTER"
        ? this.monsterSlots.PLAYER
        : this.spellSlots.PLAYER;
    const coords = LAYOUT_CONFIG.FIELD.PLAYER[zoneType];
    const { W, H } = LAYOUT_CONFIG.FIELD.ZONE_SIZE;
    const { COLORS, DEPTHS } = THEME_CONFIG;

    const hexStr =
      zoneType === "MONSTER"
        ? COLORS.GOLD_GLOW
        : cardType === "TRAP"
          ? COLORS.TYPE_TRAP
          : COLORS.TYPE_SPELL;
    const glowColor = Phaser.Display.Color.HexStringToColor(hexStr).color;

    if (!this.slotHighlightGraphics) {
      this.slotHighlightGraphics = this.context.add
        .graphics()
        .setDepth(DEPTHS.BOARD_FIELD - 2);
    }

    const gfx = this.slotHighlightGraphics;
    gfx.clear();

    let hasAny = false;
    slots.forEach((occupied, i) => {
      if (occupied !== null) return;
      hasAny = true;
      const pos = coords[i];
      gfx.fillStyle(glowColor, 0.14);
      gfx.fillRoundedRect(pos.x - W / 2, pos.y - H / 2, W, H, 6);
      gfx.lineStyle(3, glowColor, 0.95);
      gfx.strokeRoundedRect(pos.x - W / 2, pos.y - H / 2, W, H, 6);
    });

    if (!hasAny) return;

    gfx.setAlpha(0.55);
    this.slotHighlightTween = this.context.tweens.add({
      targets: gfx,
      alpha: 1,
      duration: 500,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }

  public clearSlotHighlights(): void {
    if (this.slotHighlightTween) {
      this.slotHighlightTween.stop();
      this.slotHighlightTween = undefined;
    }
    if (this.slotHighlightGraphics) {
      this.slotHighlightGraphics.clear();
      this.slotHighlightGraphics.setAlpha(0);
    }
  }

  public getFirstAvailableSlot(side: GameSide, type: "MONSTER" | "SPELL") {
    const { FIELD } = LAYOUT_CONFIG;
    const slots =
      type == "MONSTER" ? this.monsterSlots[side] : this.spellSlots[side];
    const coords = type === "MONSTER" ? FIELD[side].MONSTER : FIELD[side].SPELL;

    for (let i = 0; i < slots.length; i++) {
      //return first slot to use
      if (slots[i] == null) {
        //response format: { x: 505, y: 450, index: i }
        return { ...coords[i], index: i };
      }
    }

    return null;
  }

  public occupySlot(
    side: GameSide,
    type: "MONSTER" | "SPELL",
    index: number,
    card: Card,
  ) {
    if (type == "MONSTER") this.monsterSlots[side][index] = card;
    else this.spellSlots[side][index] = card;
  }

  public releaseSlot(card: Card, side: GameSide) {
    const isMonster = card.getType().includes("MONSTER");
    const fieldSlots = isMonster
      ? this.monsterSlots[side]
      : this.spellSlots[side];

    //find card position into array
    const fieldIndex = fieldSlots.indexOf(card);

    //card found and remove from slots
    if (fieldIndex !== -1) {
      fieldSlots[fieldIndex] = null;

      EventBus.emit(GameEvent.CARD_LEFT_FIELD, { card, side });
      return;
    }

    // try to remove from graveyard
    const graveyard = this.graveyardSlot[side];
    const gyIndex = graveyard.indexOf(card);
    if (gyIndex !== -1) {
      graveyard.splice(gyIndex, 1);

      EventBus.emit(GameEvent.CARD_REMOVED_FROM_GRAVEYARD, { card, side });
    }
  }

  public getValidSlotToPlay(
    card: Card,
    side: GameSide,
    zoneType: "MONSTER" | "SPELL",
  ): IFieldPlayResult {
    const cardType = card.getType();
    const cardData = card.getCardData();
    const currentMana = this.context.gameState.getMana(side);

    //type card validation
    const isMonsterValid =
      cardType.includes("MONSTER") && zoneType === "MONSTER";
    const isSupportValid =
      (cardType === "SPELL" || cardType === "TRAP") && zoneType === "SPELL";

    if (!isMonsterValid && !isSupportValid) {
      return { valid: false }; // Tipo incompatível com a zona
    }

    //mana cost validation
    if (cardData.manaCost > currentMana)
      return { valid: false, reason: "MANA" };

    //phase validation
    if (this.context.currentPhase !== "MAIN") return { valid: false };

    //available slot validation
    const slot = this.getFirstAvailableSlot(side, zoneType);
    if (!slot) return { valid: false, reason: "SLOT" };

    return { valid: true, slot };
  }

  public validatePlay(
    card: Card,
    zone: Phaser.GameObjects.Zone,
  ): IFieldPlayResult {
    const zoneType: "MONSTER" | "SPELL" = zone.getData("type");
    const zoneSide: GameSide = zone.getData("side");
    const activeSide = this.context.gameState.activePlayer;

    //block to drop card into opponent slot
    if (zoneSide !== activeSide) return { valid: false };

    const result = this.getValidSlotToPlay(card, zoneSide, zoneType);

    if (!result.valid && result.reason) {
      return { valid: false, reason: result.reason };
    }

    return result;
  }

  public playCardToZone(
    card: Card,
    targetX: number,
    targetY: number,
    mode: PlacementMode,
  ): Promise<void> {
    return new Promise((resolve) => {
      const { SCALES } = THEME_CONFIG.COMPONENTS.CARD;
      const { DURATIONS, SHAKES, EASING } = THEME_CONFIG.ANIMATIONS;
      const currentTurn = this.context.gameState.currentTurn;
      this.context.add.existing(card);

      card.disableInteractive();
      this.context.tweens.killTweensOf(card.visualElements);

      card.visualElements.setY(0);
      card.visualElements.setScale(1);
      card.setFieldVisuals();
      card.setLocation("FIELD", currentTurn); //save actual turn and location into card obj

      const isDefense = mode === "DEF";
      const isSet = mode === "SET";
      const isMonster = card.getType().includes("MONSTER");

      const finalAngle = isDefense ? 270 : 0;
      const finalScale = isDefense ? SCALES.FIELD_DEF : SCALES.FIELD_ATK;

      if (isSet || (isMonster && isDefense)) {
        card.setFaceDown();
      } else {
        // mode == ATK or FACE_UP, card face up
        //opponent need this to face up card into field slot (default -> card face down into opponent hand)
        card.setFaceUp();
      }

      EventBus.emit(GameEvent.CARD_PLAYED, {
        card,
        side: card.owner,
        mode,
      });

      // Slot animation movement
      this.context.tweens.add({
        targets: card,
        x: targetX,
        y: targetY,
        angle: finalAngle,
        scale: finalScale,
        duration: DURATIONS.MEDIUM_FAST,
        ease: EASING.SPRING,
        onComplete: () => {
          // card impact animation effect
          this.context.cameras.main.shake(
            SHAKES.LIGHT.duration,
            SHAKES.LIGHT.intensity,
          );

          if (isMonster) {
            playPositionEffect(
              this.context.engine,
              targetX,
              targetY,
              isDefense ? "DEF" : "ATK",
            );
          }
          card.setDepth(10);

          this.setupFieldInteractions(card);
          resolve();
        },
      });
    });
  }

  public previewPlacement(card: Card, targetX: number, targetY: number) {
    const { ANIMATIONS, COMPONENTS, DEPTHS } = THEME_CONFIG;
    card.disableInteractive();
    this.context.tweens.killTweensOf(card);

    card.visualElements.setY(0);
    card.visualElements.setScale(1);
    card.setHandVisuals();

    this.context.tweens.add({
      targets: card,
      x: targetX,
      y: targetY,
      scale: COMPONENTS.CARD.SCALES.PREVIEW,
      angle: 0,
      duration: ANIMATIONS.DURATIONS.FAST,
      ease: ANIMATIONS.EASING.SMOOTH,
    });

    card.setDepth(DEPTHS.OVERLAY_PREVIEW);
  }

  public moveToGraveyard(card: Card) {
    const { FIELD } = LAYOUT_CONFIG;
    const { COMPONENTS, ANIMATIONS } = THEME_CONFIG;
    this.context.tweens.killTweensOf(card.visualElements);

    const realSide = card.originalOwner;
    const coords = FIELD[realSide].GRAVEYARD;

    const previousTopCard = this.graveyardSlot[realSide][0];

    if (previousTopCard) {
      previousTopCard.active = false;
    }

    card.active = true;
    //sent to original owner location
    card.setOwner(realSide);

    card.setLocation("GRAVEYARD");

    card.setFieldVisuals();

    card.setFaceUp();

    this.graveyardSlot[realSide].unshift(card);
    card.resetStats();
    card.hasActivatedEffect = false;

    EventBus.emit(GameEvent.CARD_SENT_TO_GRAVEYARD, {
      card,
      side: realSide,
    });

    this.context.tweens.add({
      targets: card,
      x: coords.x,
      y: coords.y,
      scale: COMPONENTS.CARD.SCALES.FIELD_ATK,
      angle: 0,
      duration: ANIMATIONS.DURATIONS.SLOW,
      ease: ANIMATIONS.EASING.SMOOTH,
      onStart: () => {
        card.visualElements.setDepth(1000);
      },
      onComplete: () => {
        const arraySize = this.graveyardSlot[realSide].length;
        card.setDepth(10 + arraySize);

        this.setupFieldInteractions(card);
      },
    });
  }

  private setupFieldInteractions(card: Card) {
    card.setInteractive({ cursor: "pointer" });
    card.removeAllListeners();

    card.on("pointerdown", () => {
      EventBus.emit(GameEvent.FIELD_CARD_CLICKED, { card });
    });
  }

  public resetFieldFlags() {
    const sides: GameSide[] = ["PLAYER", "OPPONENT"];

    sides.forEach((side) => {
      this.monsterSlots[side].forEach((card) => {
        if (card) {
          this.context.tweens.killTweensOf(card);
          this.context.tweens.killTweensOf(card.visualElements);

          card.hasAttacked = false;
          card.setAlpha(1);
          card.visualElements.setAlpha(1);
          card.hasChangedPosition = false;
        }
      });
    });

    EventBus.emit(GameEvent.FIELD_STATS_RESET, { sides });
  }
}
