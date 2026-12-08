import {
  AI_CONFIG,
  ASSUMED_DEF_WHEN_IS_FACEDOWN,
} from "../../../constants/AIConfig";
import type { ActionEffect } from "../../../types/EffectTypes";
import type { FieldSnapshot } from "../../../types/StrategyTypes";
import type { Card } from "../../../objects/Card";
import { EffectAnalyzer } from "../analyzers/EffectAnalyzer";
import { FieldAnalyzer } from "../analyzers/FieldAnalyzer";
import { BaseScorer } from "../core/BaseScorer";

export class ActionScorer extends BaseScorer {
  public scoreDestroyEffect(
    effect: ActionEffect,
    snapshot: FieldSnapshot,
    target?: Card | null,
  ): number {
    if (effect.targetType?.includes("MONSTER")) {
      const dangerousOnes = FieldAnalyzer.getInvincibleMonsters(
        this.context,
        this.playerSide,
      );

      if (target) {
        const isTargetInvincible = dangerousOnes.includes(target);
        const isCombatReaction = this.context.combat.currentAttacker === target;

        if (isCombatReaction) {
          if (!this.isAttackerThreateningDefender(target, snapshot)) {
            return 0;
          }
          const attackerAtk = target.getCardData().atk || 0;
          const attackerDef = target.getCardData().def || 0;
          const isDirectLethal =
            !this.context.combat.currentTarget &&
            attackerAtk >= snapshot.npcLP;

          // Prioritize permanent DESTROY over temporary CHANGE_POS against high-stat bosses
          if (attackerAtk >= 50 && attackerDef >= 45) {
            return AI_CONFIG.SCORES.GAME_CHANGER + 20;
          }
          if (isDirectLethal) {
            return AI_CONFIG.SCORES.GAME_CHANGER + 15;
          }
          return AI_CONFIG.TACTICS.KILL_POTENTIAL + attackerAtk * 0.8;
        }

        const targetPower = target.isAtkMode
          ? target.getCardData().atk || 0
          : target.isFaceDown
            ? ASSUMED_DEF_WHEN_IS_FACEDOWN
            : target.getCardData().def || 0;

        const isBlockingTaunt =
          !target.isFaceDown &&
          (target.getCardData().passive?.includes("TAUNT") ?? false) &&
          this.doesRemovingTauntOpenLethal(target, snapshot);

        const isLifestealThreat =
          !target.isFaceDown &&
          (target.getCardData().passive?.includes("LIFESTEAL") ?? false);

        //its more available if NPC monster cannot/fails to destroy enemy in combat
        if (isTargetInvincible || isBlockingTaunt) {
          if (
            !isBlockingTaunt &&
            (this.canBeatTargetWithHandMonster(target, snapshot) ||
              this.canBeatTargetWithPositionChange(target, snapshot))
          ) {
            return 0;
          }
          let score = AI_CONFIG.TACTICS.KILL_POTENTIAL + targetPower * 0.8;
          if (isBlockingTaunt) score += 25;
          if (isLifestealThreat) score += 15;
          return score;
        }

        //target destroyed in normal battle (prevents over effect)
        return 0;
      }

      return dangerousOnes.length > 0 ? 60 + dangerousOnes.length * 10 : 0;
    }

    if (effect.targetType === "SPELL" || effect.targetType === "TRAP") {
      const targets = EffectAnalyzer.analyzeSupportDestructionCount(
        this.context,
      );
      return targets > 0 ? 25 + targets * 15 : 0;
    }

    return 0;
  }

  public scoreReviveEffect(
    effect: ActionEffect,
    snapshot: FieldSnapshot,
    simulateEffect: (card: Card) => number,
  ): number {
    const { npcMonsters, npcSupports, advantage } = snapshot;

    //field fully
    // if (npcGraveyard.length === 0) return -500;

    const validTargets = EffectAnalyzer.analyzeRevivePotential(
      this.context,
      effect.targetSide,
      effect.targetType,
    );

    if (!validTargets) return -500;

    if (effect.targetType?.includes("MONSTER")) {
      if (npcMonsters.length === 3) return -500;

      const bestMonster = EffectAnalyzer.getBestMonsterToRevive(
        validTargets,
        advantage,
      );

      if (!bestMonster) return -500;

      const isAgressive = advantage.isWinning && !advantage.isThreatened;
      const powerValue = isAgressive
        ? bestMonster.getCardData().atk || 0
        : bestMonster.getCardData().def || 0;

      let score = 40 + powerValue;
      if (npcMonsters.length === 0) score += AI_CONFIG.FIELD.EMPTY_BONUS;
      return score;
    } else {
      const maxHand = this.context.getHand(this.side).maxHandSize;
      if (snapshot.npcHandCards.length >= maxHand || npcSupports.length >= 3) {
        return -500;
      }

      let bestSupportScore = -500;

      for (const support of validTargets) {
        if (support.getType().includes("MONSTER")) continue;

        const supportEffect = support.getCardData().effects;
        if (!supportEffect) continue;

        const simulateScore = simulateEffect(support);

        if (simulateScore > bestSupportScore) {
          bestSupportScore = simulateScore;
        }
      }

      if (bestSupportScore <= 0) return -500;

      return bestSupportScore + 30;
    }
  }

  public scoreBounceEffect(
    snapshot: FieldSnapshot,
    target?: Card | null,
  ): number {
    if (!target) return 0;

    const isCombatReaction = this.context.combat.currentAttacker === target;

    if (isCombatReaction) {
      if (!this.isAttackerThreateningDefender(target, snapshot)) {
        return 0;
      }
    } else {
      const dangerousOnes = FieldAnalyzer.getInvincibleMonsters(
        this.context,
        this.playerSide,
      );
      const isBlockingTaunt =
        !target.isFaceDown &&
        (target.getCardData().passive?.includes("TAUNT") ?? false) &&
        this.doesRemovingTauntOpenLethal(target, snapshot);

      if (
        (!dangerousOnes.includes(target) && !isBlockingTaunt) ||
        (!isBlockingTaunt &&
          (this.canBeatTargetWithHandMonster(target, snapshot) ||
            this.canBeatTargetWithPositionChange(target, snapshot)))
      ) {
        return 0;
      }
    }

    let score =
      AI_CONFIG.TACTICS.KILL_POTENTIAL + target.getCardData().manaCost * 10;

    if (snapshot.advantage.isThreatened) score += AI_CONFIG.FIELD.THREAT_HIGH;
    if (
      !target.isFaceDown &&
      target.getCardData().passive?.includes("LIFESTEAL")
    ) {
      score += 15;
    }

    // Avoid bouncing value ON_SUMMON monsters back to opponent's hand unless preventing lethal
    const targetEffect = target.getCardData().effects;
    const isValueOnSummon =
      !target.isFaceDown &&
      targetEffect?.trigger === "ON_SUMMON" &&
      ["DRAW_CARD", "HEAL", "BURN"].includes(targetEffect.type);

    if (isValueOnSummon) {
      const attackerAtk = target.getCardData().atk || 0;
      const isPreventingLethal =
        isCombatReaction &&
        !this.context.combat.currentTarget &&
        attackerAtk >= snapshot.npcLP;

      if (!isPreventingLethal) {
        score -= isCombatReaction ? 35 : 50;
      }
    }

    return Math.max(0, score);
  }

  private isAttackerThreateningDefender(
    attacker: Card,
    snapshot: FieldSnapshot,
  ): boolean {
    const defender = this.context.combat.currentTarget;
    const attackerAtk = attacker.getCardData().atk || 0;
    const hasPiercing =
      attacker.getCardData().passive?.includes("PIERCING") ?? false;

    //direct attack: save removal against weak pokes when LP is healthy
    if (!defender) {
      if (attackerAtk >= snapshot.npcLP) return true;
      if (attackerAtk >= 40) return true;
      return snapshot.npcLP <= 120 && attackerAtk >= 25;
    }

    const defenderStat = defender.isDefMode
      ? defender.getCardData().def || 0
      : defender.getCardData().atk || 0;

    if (defender.isDefMode) {
      if (hasPiercing && attackerAtk > defenderStat) {
        return true;
      }
      return attackerAtk > defenderStat;
    }

    return attackerAtk >= defenderStat;
  }

  private doesRemovingTauntOpenLethal(
    tauntTarget: Card,
    snapshot: FieldSnapshot,
  ): boolean {
    if (this.context.gameState.currentTurn === 1) return false;

    const readyAttackers = snapshot.npcMonsters.filter(
      (m) => !m.isFaceDown && m.isAtkMode && !m.hasAttacked,
    );
    if (readyAttackers.length === 0) return false;

    const remainingEnemies = snapshot.playerMonsters.filter(
      (m) => m !== tauntTarget,
    );
    const totalNpcAtk = readyAttackers.reduce(
      (sum, m) => sum + (m.getCardData().atk || 0),
      0,
    );

    if (remainingEnemies.length === 0) {
      return totalNpcAtk >= snapshot.playerLP;
    }

    return false;
  }

  private canBeatTargetWithPositionChange(
    target: Card,
    snapshot: FieldSnapshot,
  ): boolean {
    if (this.context.gameState.currentTurn === 1) return false;
    if (snapshot.synergies.posModifiers.length === 0 || target.isFaceDown) {
      return false;
    }

    const readyAttackers = snapshot.npcMonsters.filter(
      (m) => !m.isFaceDown && m.isAtkMode && !m.hasAttacked,
    );
    if (readyAttackers.length === 0) return false;

    const bestNpcAtk = Math.max(
      ...readyAttackers.map((m) => m.getCardData().atk || 0),
    );
    const targetData = target.getCardData();
    const swappedStat = target.isAtkMode
      ? targetData.def || 0
      : targetData.atk || 0;

    return bestNpcAtk > swappedStat;
  }

  private canBeatTargetWithHandMonster(
    target: Card,
    snapshot: FieldSnapshot,
  ): boolean {
    if (snapshot.npcMonsters.length >= 3) return false;

    const targetStat = target.isFaceDown
      ? ASSUMED_DEF_WHEN_IS_FACEDOWN
      : target.isDefMode
        ? target.getCardData().def || 0
        : target.getCardData().atk || 0;

    return snapshot.npcHandCards.some((c) => {
      if (!c.getType().includes("MONSTER")) return false;
      if (c.getCardData().manaCost > snapshot.currentMana) return false;
      const atk = c.getCardData().atk || 0;
      return atk > targetStat;
    });
  }
}
