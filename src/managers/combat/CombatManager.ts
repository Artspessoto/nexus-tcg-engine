import { THEME_CONFIG } from "../../constants/ThemeConfig";
import { EventBus } from "../../events/EventBus";
import { GameEvent, type CardSentToGYPayload } from "../../events/GameEvents";
import type { IBattleContext } from "../../interfaces/IBattleContext";
import type { ICombatManager } from "./ICombatManager";
import type { Card } from "../../objects/Card";
import type { GameSide } from "../../types/GameTypes";
import { Logger } from "../../utils/Logger";
import {
  playCardDestroyEffect,
  playHitSparkEffect,
  type DestroyCause,
} from "../../utils/BattleVfx";
import type { PassiveEffect } from "../../types/CardTypes";

export class CombatManager implements ICombatManager {
  private context: IBattleContext;
  public isSelectingTarget: boolean = false;
  public currentAttacker: Card | null = null;
  public currentTarget: Card | null = null;
  public isAnimating: boolean = false;

  constructor(context: IBattleContext) {
    this.context = context;

    EventBus.on(GameEvent.PHASE_CHANGED, () => {
      this.cancelTarget();
    });

    EventBus.on(
      GameEvent.CARD_SENT_TO_GRAVEYARD,
      (data: CardSentToGYPayload) => {
        //if currentAttacker sent to graveyard by trap or other effect during the battle phase
        if (this.currentAttacker == data.card) {
          this.cancelTarget(); //prevents bug (ghost attack)
        }
      },
    );
  }

  private get notices() {
    return this.context.translationText.combat_notices;
  }

  public async prepareTargeting(attacker: Card): Promise<void> {
    this.currentAttacker = attacker;

    const opponentSide = attacker.owner == "PLAYER" ? "OPPONENT" : "PLAYER";
    const existsMonstersIntoField = this.context.field.monsterSlots[
      opponentSide
    ].some((slot) => slot !== null);

    if (!existsMonstersIntoField) {
      await this.triggerActivation(opponentSide);

      const isExecuteDirectAttackValid =
        attacker && this.canAttackerStillAttack(attacker);

      if (!isExecuteDirectAttackValid) {
        if (attacker && attacker.location === "FIELD") {
          //apply turn attack to block bug or loop
          attacker.hasAttacked = true;
        }
        this.cancelTarget();
        return;
      }

      //revalidation (because trap card can trigger revive action)
      const hasMonstersOnEnemyField = this.context.field.monsterSlots[
        opponentSide
      ].some((slot) => slot !== null);
      if (hasMonstersOnEnemyField) {
        Logger.debug(
          "COMBAT",
          "Direct attack canceled: new monsters entered the field during response window.",
        );
        this.cancelTarget();
        return;
      }

      EventBus.emit(GameEvent.NOTICE_REQUESTED, {
        message: this.notices.direct_attack,
        type: "WARNING",
      });

      attacker.setAlpha(0.7);

      await this.delay(200);

      await this.executeDirectAttack(attacker, opponentSide);
      this.currentAttacker = null;
      return;
    }

    this.currentAttacker = attacker;
    this.isSelectingTarget = true;

    EventBus.emit(GameEvent.TARGETING_STARTED, {
      source: attacker,
      type: "ATTACK",
    });
    // attacker.setAlpha(0.7);
  }

  public async handleCardSelection(target: Card): Promise<void> {
    if (!this.isSelectingTarget || !this.currentAttacker || this.isAnimating)
      return;

    const attackOwnCard = target.owner === this.currentAttacker.owner;
    const isValidTargetType = target.getType().includes("MONSTER");

    if (this.context.gameState.currentPhase !== "BATTLE") {
      this.cancelTarget();
      return;
    }

    if (!isValidTargetType) {
      EventBus.emit(GameEvent.NOTICE_REQUESTED, {
        message: this.notices.select_attack_target,
        type: "WARNING",
      });
      this.currentTarget = null;
      return;
    }

    if (attackOwnCard) {
      EventBus.emit(GameEvent.NOTICE_REQUESTED, {
        message: this.notices.invalid_own_card,
        type: "WARNING",
      });
      this.cancelTarget();
      return;
    }

    this.isSelectingTarget = false;

    const isActiveTaunt = (card: Card): boolean =>
      !card.isFaceDown && this.hasPassive(card, "TAUNT");

    const tauntCandidates = this.context.field.monsterSlots[target.owner]
      .filter((slot): slot is Card => slot !== null && isActiveTaunt(slot))
      .sort((a, b) => (b.getCardData().def || 0) - (a.getCardData().def || 0));

    let effectiveTarget = target;

    if (tauntCandidates.length > 0 && !isActiveTaunt(target)) {
      const tauntMonster = tauntCandidates[0];

      //show initial target
      target.startTargetHighlight();
      await this.delay(300);
      target.stopTargetHighlight();

      //change focus to monster with taunt passive
      effectiveTarget = tauntMonster;
      effectiveTarget.startTargetHighlight();
      await effectiveTarget.animateTauntIntercept();
      await this.delay(300);
    } else {
      effectiveTarget.startTargetHighlight();
      await this.delay(600);
    }

    this.currentTarget = effectiveTarget;

    await this.triggerActivation(target.owner);

    const isCombatStillValid =
      this.currentAttacker &&
      this.canAttackerStillAttack(this.currentAttacker) &&
      effectiveTarget &&
      effectiveTarget.active &&
      effectiveTarget.location === "FIELD";

    if (!isCombatStillValid) {
      if (this.currentAttacker && this.currentAttacker.location === "FIELD") {
        //apply turn attack for block other attacks in the same turn (loop)
        this.currentAttacker.hasAttacked = true;
      }
      this.cancelTarget();
      return;
    }

    await this.executeAttack(this.currentAttacker, this.currentTarget);

    this.cancelTarget();
  }

  private async triggerActivation(side: GameSide): Promise<void> {
    if (!this.currentAttacker) return;

    let triggerCard: Card | null = null;
    let effectTarget: Card | null = null;

    if (side == "PLAYER") {
      const checkResponse = await this.checkOpponentResponse();

      if (checkResponse)
        triggerCard =
          await this.context.effects.selectResponseActivationSource();
    } else {
      const npcMove = await this.context.npcAction.getCombatResponse(
        this.currentAttacker,
      );

      if (npcMove && npcMove.type == "ACTIVATE_EFFECT") {
        triggerCard = npcMove.card;
        effectTarget = npcMove.target; //AI target to apply response effect
      }

      if (triggerCard) {
        await this.delay(800);
        const effect = triggerCard.getCardData().effects;
        const reviveMode =
          effect?.type === "REVIVE" &&
          effectTarget?.getType().includes("MONSTER")
            ? (effectTarget.getCardData().def || 0) >=
              (effectTarget.getCardData().atk || 0)
              ? "DEF"
              : "ATK"
            : undefined;
        await this.context.cardActivation(triggerCard, side, {
          target: effectTarget,
          mode: reviveMode,
        });
      }
    }

    if (
      !this.currentAttacker ||
      !this.canAttackerStillAttack(this.currentAttacker)
    ) {
      Logger.debug(
        "COMBAT",
        "Attack canceled. The attacking monster/warrior was negated/switched position or destroyed by the effect",
      );
      if (this.currentAttacker && this.currentAttacker.location === "FIELD") {
        this.currentAttacker.hasAttacked = true;
      }
      this.cancelTarget();
      return;
    }

    if (triggerCard) {
      await this.delay(1200);
    }
  }

  public cancelTarget() {
    if (this.currentAttacker) {
      this.currentAttacker.stopAttackHighlight();

      EventBus.emit(GameEvent.ATTACK_CANCELED, {
        attacker: this.currentAttacker,
      });

      if (!this.currentAttacker.hasAttacked) {
        this.currentAttacker.setAlpha(1);
      }
    }

    if (this.currentTarget) this.currentTarget.stopTargetHighlight();

    this.isSelectingTarget = false;
    this.currentAttacker = null;
    this.currentTarget = null;
  }

  private executeAttack(attacker: Card, target: Card): Promise<void> {
    if (!attacker.active || !target.active) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const { DURATIONS, EASING } = THEME_CONFIG.ANIMATIONS;
      attacker.hasAttacked = true;
      attacker.setAlpha(0.7);

      this.isAnimating = true;

      EventBus.emit(GameEvent.ATTACK_DECLARED, { attacker, target });

      this.context.tweens.add({
        targets: attacker,
        x: target.x,
        y: target.y,
        duration: DURATIONS.BASE,
        ease: EASING.SPRING,
        yoyo: true, //attacker return into original pos
        onYoyoAll: () => {
          this.triggerImpactEffects(target);

          const isTargetDefenseMode =
            target.angle == 270 || target.angle == -90;

          if (isTargetDefenseMode) {
            if (target.isFaceDown) target.setFaceUp();
            this.resolveAtkVsDef(attacker, target);
          } else {
            if (target.isFaceDown) target.setFaceUp();
            this.resolveAtkVsAtk(attacker, target);
          }
        },
        onComplete: () => {
          this.isAnimating = false;
          attacker.stopAttackHighlight();
          target.stopTargetHighlight();
          resolve();
        },
      });
    });
  }

  private executeDirectAttack(
    attacker: Card,
    targetSide: GameSide,
  ): Promise<void> {
    return new Promise((resolve) => {
      const { DURATIONS, EASING, SHAKES } = THEME_CONFIG.ANIMATIONS;
      const damage = attacker.getCardData().atk ?? 0;

      attacker.hasAttacked = true;
      attacker.setAlpha(0.7);

      this.isAnimating = true;

      const targetY = targetSide === "OPPONENT" ? 50 : 650;
      const targetX = 650;

      this.context.tweens.add({
        targets: attacker,
        y: targetY,
        x: targetX,
        duration: DURATIONS.BASE,
        ease: EASING.SPRING,
        yoyo: true, //attacker return into original pos
        onYoyoAll: () => {
          this.context.cameras.main.shake(
            SHAKES.MEDIUM.duration,
            SHAKES.MEDIUM.intensity,
          );
          EventBus.emit(GameEvent.DIRECT_ATTACK, {
            attacker,
            targetSide,
            damage,
          });
          this.applyLifesteal(attacker, damage);
        },
        onComplete: () => {
          this.isAnimating = false;
          attacker.stopAttackHighlight();
          resolve();
        },
      });
    });
  }

  private resolveAtkVsDef(attacker: Card, target: Card) {
    const attackerAtk = attacker.getCardData().atk ?? 0;
    const targetDef = target.getCardData().def ?? 0;

    const targetSide = target.owner;

    let diff: number = 0;
    let winner: Card | null = null;

    switch (true) {
      case attackerAtk > targetDef:
        winner = attacker;
        if (this.hasPassive(winner, "PIERCING")) {
          diff = attackerAtk - targetDef;
        }
        this.destroyCard(target, targetSide);
        break;
      case attackerAtk < targetDef:
        winner = target;
        diff = targetDef - attackerAtk;
        break;
      default:
        break;
    }

    EventBus.emit(GameEvent.BATTLE_RESOLVED, {
      attacker,
      target,
      damage: diff,
      winner,
    });

    //PIERCING passive (for attacker or defender winner)
    if (winner && diff > 0) {
      this.applyLifesteal(winner, diff);
    }
  }

  private resolveAtkVsAtk(attacker: Card, target: Card) {
    const attackerAtk = attacker.getCardData().atk ?? 0;
    const targetAtk = target.getCardData().atk ?? 0;

    const attackerSide = attacker.owner;
    const targetSide = target.owner;

    let winner: Card | null = null;
    let damageToApply: number = 0;

    switch (true) {
      case attackerAtk > targetAtk: {
        winner = attacker;
        damageToApply = attackerAtk - targetAtk;
        this.destroyCard(target, targetSide);
        break;
      }
      case targetAtk > attackerAtk: {
        winner = target;
        damageToApply = targetAtk - attackerAtk;
        this.destroyCard(attacker, attackerSide);
        break;
      }
      default:
        //destroy both
        this.destroyCard(target, targetSide);
        this.destroyCard(attacker, attackerSide, true);
        break;
    }

    EventBus.emit(GameEvent.BATTLE_RESOLVED, {
      attacker,
      damage: damageToApply,
      target,
      winner,
    });

    if (winner && damageToApply > 0) {
      this.applyLifesteal(winner, damageToApply);
    }
  }

  public triggerImpactEffects(target: Card) {
    const { COLORS, ANIMATIONS } = THEME_CONFIG;
    const { MEDIUM } = ANIMATIONS.SHAKES;
    this.context.cameras.main.shake(MEDIUM.duration, MEDIUM.intensity);
    playHitSparkEffect(this.context.engine, target.x, target.y);

    this.applyTint(target, COLORS.TINT_IMPACT);
    this.context.time.delayedCall(100, () => this.applyTint(target, null));
  }

  public destroyCard(
    card: Card,
    side: GameSide,
    silentEffect: boolean = false,
    cause: DestroyCause = "COMBAT",
  ) {
    const { DURATIONS, EASING, SHAKES } = THEME_CONFIG.ANIMATIONS;
    const { FIELD_ATK } = THEME_CONFIG.COMPONENTS.CARD.SCALES;
    const currentSlots = card.getType().includes("MONSTER")
      ? this.context.field["monsterSlots"][side]
      : this.context.field["spellSlots"][side];

    // if card isnt in slot returns
    if (currentSlots.indexOf(card) === -1) return;

    card.active = false;
    this.context.field.releaseSlot(card, side);
    card.disableInteractive();
    card.stopTargetHighlight();

    if (silentEffect) {
      this.context.tweens.add({
        targets: card,
        alpha: 0,
        duration: DURATIONS.BASE,
        onComplete: () => {
          card.setFaceUp();
          this.applyTint(card, null);

          this.context.field.moveToGraveyard(card);
          card.setAlpha(1);
        },
      });
      return;
    }

    if (cause === "EFFECT") {
      this.context.cameras.main.shake(
        SHAKES.LIGHT.duration,
        SHAKES.LIGHT.intensity,
      );
    }

    playCardDestroyEffect(this.context.engine, card.x, card.y, cause);

    const destroyTint = cause === "EFFECT" ? 0xc77dff : 0xff7b29;
    const currentScale = card.scale || FIELD_ATK;

    this.context.tweens.add({
      targets: card,
      alpha: 0,
      scale: currentScale * 0.55,
      angle: card.angle + 10,
      duration: DURATIONS.BASE,
      ease: EASING.COLLAPSE,
      onStart: () => {
        this.applyTint(card, destroyTint);
      },
      onComplete: () => {
        this.applyTint(card, null);
        card.setFaceUp();
        card.setScale(FIELD_ATK);
        card.setAlpha(1);
        this.context.field.moveToGraveyard(card);
      },
    });
  }

  private applyTint(card: Card, color: number | null) {
    card.visualElements.iterate((child: Phaser.GameObjects.Sprite) => {
      if (color === null) {
        if (child.clearTint) child.clearTint();
      } else {
        if (child.setTint) child.setTint(color);
      }
    });
  }

  private async checkOpponentResponse(): Promise<boolean> {
    const defenderSide: GameSide = "PLAYER";
    const currentTurn = this.context.gameState.currentTurn;
    const monsters = this.context.field.monsterSlots[defenderSide];
    const spells = this.context.field.spellSlots[defenderSide];

    const hasValidEffectMonster = monsters.some(
      (c) =>
        c?.getType() === "EFFECT_MONSTER" &&
        !c.hasActivatedEffect &&
        c.getCardData().effects?.trigger !== "ON_SUMMON" &&
        currentTurn > c.setTurn,
    );
    const hasTrap = spells.some(
      (c) => c?.getType() === "TRAP" && c.isFaceDown && currentTurn > c.setTurn,
    );

    if (!hasValidEffectMonster && !hasTrap) return false;

    return await this.context.getUI("PLAYER").showTrapResponseAction();
  }

  private canAttackerStillAttack(attacker: Card): boolean {
    if (!attacker || !attacker.active || attacker.location !== "FIELD")
      return false;

    if (attacker.isDefMode || attacker.isFaceDown || !attacker.isAtkMode)
      return false;

    return true;
  }

  private hasPassive(card: Card, passive: PassiveEffect): boolean {
    return card.getCardData().passive?.includes(passive) ?? false;
  }

  private applyLifesteal(card: Card, damageDealt: number): void {
    if (damageDealt <= 0 || !this.hasPassive(card, "LIFESTEAL")) return;

    EventBus.emit(GameEvent.LP_CHANGED, {
      amount: damageDealt,
      side: card.owner,
    });
  }

  private delay(ms: number) {
    return new Promise((resolve) => this.context.time.delayedCall(ms, resolve));
  }

  public handleGlobalClick(card: Card) {
    if (!this.isSelectingTarget) return;

    this.handleCardSelection(card);
  }
}
