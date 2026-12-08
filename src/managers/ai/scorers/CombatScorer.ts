import { AI_CONFIG } from "../../../constants/AIConfig";
import type { NumericEffect } from "../../../types/EffectTypes";
import type { FieldSnapshot } from "../../../types/StrategyTypes";
import type { Card } from "../../../objects/Card";
import { EffectAnalyzer } from "../analyzers/EffectAnalyzer";
import { FieldAnalyzer } from "../analyzers/FieldAnalyzer";
import { BaseScorer } from "../core/BaseScorer";

export class CombatScorer extends BaseScorer {
  private getReadyNpcBestAtk(snapshot: FieldSnapshot): number {
    const currentTurn = this.context.gameState.currentTurn;
    const readyAttackers = snapshot.npcMonsters.filter((m) => {
      if (m.hasAttacked) return false;
      if (!m.isFaceDown && m.isAtkMode) return true;
      return !m.hasChangedPosition && currentTurn > m.setTurn;
    });

    if (readyAttackers.length === 0) return 0;

    return Math.max(
      ...readyAttackers.map((m) => m.getCardData().atk || 0),
    );
  }

  public scoreAtkShift(
    effect: NumericEffect,
    snapshot: FieldSnapshot,
    target?: Card | null,
  ): number {
    if (!target) return 0;

    const isBuff = effect.type === "BOOST_ATK";
    const isEnemy = target.owner !== this.side;

    if (isBuff && (isEnemy || !target.isAtkMode)) return 0;
    if (!isBuff && (!isEnemy || !target.isAtkMode)) return 0; //no nerf enemy atk if is def mode

    const isCombatReaction =
      !isBuff && this.context.combat.currentAttacker === target;

    if (isCombatReaction) {
      const attackerAtk = target.getCardData().atk || 0;
      const nerfedAtk = Math.max(0, attackerAtk - effect.value);
      const defender = this.context.combat.currentTarget;

      //direct attack
      if (!defender) {
        if (attackerAtk >= snapshot.npcLP) return AI_CONFIG.SCORES.GAME_CHANGER;
        return effect.value >= 20 ? AI_CONFIG.TACTICS.KILL_POTENTIAL : 0;
      }

      const defenderStat = defender.isDefMode
        ? defender.getCardData().def || 0
        : defender.getCardData().atk || 0;

      const wasFatal = defender.isDefMode
        ? attackerAtk > defenderStat
        : attackerAtk >= defenderStat;

      const survivesAfterNerf = defender.isDefMode
        ? nerfedAtk <= defenderStat
        : nerfedAtk < defenderStat;

      if (wasFatal && survivesAfterNerf) {
        return AI_CONFIG.SCORES.GAME_CHANGER;
      }

      // Piercing lethal prevention even if defender still falls
      const hasPiercing =
        target.getCardData().passive?.includes("PIERCING") ?? false;
      if (
        defender.isDefMode &&
        hasPiercing &&
        attackerAtk - defenderStat >= snapshot.npcLP &&
        Math.max(0, nerfedAtk - defenderStat) < snapshot.npcLP
      ) {
        return AI_CONFIG.SCORES.GAME_CHANGER;
      }

      return 0;
    }

    // No Battle Phase on Turn 1: avoid wasting offensive ATK shifts
    if (this.context.gameState.currentTurn === 1) return 0;

    const analysis = EffectAnalyzer.analyzeSpecificAtkShift(
      this.context,
      target,
      effect.value,
      isBuff,
    );

    //game change situation (before the combat was draw/lost but now wins)
    if (analysis.isGameChanger) {
      let score = AI_CONFIG.SCORES.GAME_CHANGER;
      if (isEnemy && snapshot.advantage.isThreatened) {
        score += AI_CONFIG.FIELD.THREAT_HIGH;
      }
      return score;
    }

    // Already wins combat: only spend buff/debuff if it secures LETHAL LP damage
    if (analysis.alreadyWins && analysis.extraDamageToLP > 0) {
      let projectedDamage = 0;

      if (isBuff) {
        const myAtk = target.getCardData().atk || 0;
        if (snapshot.playerMonsters.length === 0) {
          projectedDamage = myAtk + effect.value;
        } else {
          const tauntEnemies = snapshot.playerMonsters.filter(
            (m) => !m.isFaceDown && m.getCardData().passive?.includes("TAUNT"),
          );
          const candidates =
            tauntEnemies.length > 0 ? tauntEnemies : snapshot.playerMonsters;
          const weakestAtkEnemy = candidates
            .filter((m) => !m.isFaceDown && m.isAtkMode)
            .sort(
              (a, b) => (a.getCardData().atk || 0) - (b.getCardData().atk || 0),
            )[0];
          if (weakestAtkEnemy) {
            const enemyAtk = weakestAtkEnemy.getCardData().atk || 0;
            projectedDamage = Math.max(0, myAtk + effect.value - enemyAtk);
          }
        }
      } else {
        const npcBestAtk = this.getReadyNpcBestAtk(snapshot);
        const enemyAtk = target.getCardData().atk || 0;
        projectedDamage = Math.max(
          0,
          npcBestAtk - Math.max(0, enemyAtk - effect.value),
        );
      }

      if (projectedDamage >= snapshot.playerLP) {
        return AI_CONFIG.SCORES.GAME_CHANGER;
      }
    }

    // Doesn't change combat outcome or deliver lethal -> save card
    return 0;
  }

  public scoreDefShift(
    effect: NumericEffect,
    snapshot: FieldSnapshot,
    target?: Card | null,
  ): number {
    if (!target) return 0;

    const isBuff = effect.type === "BOOST_DEF";

    if (isBuff) {
      // Combat reaction (e.g., IRON_BARRIER Trap during player attack)
      const currentAttacker = this.context.combat.currentAttacker;
      if (currentAttacker) {
        const defender = this.context.combat.currentTarget;
        if (!defender || defender !== target || !defender.isDefMode) return 0;

        const attackerAtk = currentAttacker.getCardData().atk || 0;
        const currentDef = defender.getCardData().def || 0;
        const boostedDef = currentDef + (effect.value || 0);

        if (currentDef < attackerAtk && boostedDef >= attackerAtk) {
          return AI_CONFIG.SCORES.GAME_CHANGER + (boostedDef > attackerAtk ? 15 : 0);
        }

        // Prevent lethal piercing damage
        const hasPiercing =
          currentAttacker.getCardData().passive?.includes("PIERCING") ?? false;
        if (
          hasPiercing &&
          attackerAtk - currentDef >= snapshot.npcLP &&
          Math.max(0, attackerAtk - boostedDef) < snapshot.npcLP
        ) {
          return AI_CONFIG.SCORES.GAME_CHANGER;
        }

        return 0;
      }

      // Main phase BOOST_DEF: only buff own monsters that are actually in DEF mode
      if (target.owner !== this.side || !target.isDefMode) return 0;

      const enemyMaxAtk =
        FieldAnalyzer.getStrongestMonsterTarget(
          snapshot.playerMonsters,
          "ATK",
        )?.getCardData().atk || 0;

      if (enemyMaxAtk === 0) return 0;

      const currentDef = target.getCardData().def || 0;
      const boostedDef = currentDef + (effect.value || 0);

      //buffs own monster defense to defend enemy attack
      if (currentDef < enemyMaxAtk && boostedDef >= enemyMaxAtk) {
        let score = AI_CONFIG.TACTICS.POS_CHANGE + AI_CONFIG.FIELD.THREAT_HIGH;

        if (boostedDef > enemyMaxAtk) {
          score += 10; //reflect dmg to opponent
        }

        //extra bonus if at a disadvantage or in a weak position in terms of atk
        const bestHandAtk =
          FieldAnalyzer.getStrongestMonsterOptionOnHand(
            snapshot.npcHandCards,
            snapshot.currentMana,
            "ATK",
          )?.getCardData().atk || 0;

        if (snapshot.advantage.isThreatened && bestHandAtk <= enemyMaxAtk) {
          score += 35;
        }
        return score;
      }
      return 0;
    }

    // NERF_DEF: no battle on Turn 1; target must be enemy monster in DEF mode
    if (this.context.gameState.currentTurn === 1) return 0;
    if (target.owner === this.side || !target.isDefMode) return 0;

    const npcBestAtk = this.getReadyNpcBestAtk(snapshot);
    if (npcBestAtk === 0) return 0;

    const currentDef = target.getCardData().def || 0;

    if (
      currentDef >= npcBestAtk &&
      currentDef - (effect.value || 0) < npcBestAtk
    ) {
      return AI_CONFIG.TACTICS.KILL_POTENTIAL + 10;
    }

    return 0;
  }

  public scoreChangePosEffect(
    snapshot: FieldSnapshot,
    target?: Card | null,
  ): number {
    if (!target || target.owner === this.side) return 0;

    // Combat reaction (e.g., APPRENTICE_WARRIOR flipping attacker to DEF cancels attack!)
    if (this.context.combat.currentAttacker === target) {
      const attackerAtk = target.getCardData().atk || 0;
      const defender = this.context.combat.currentTarget;

      if (!defender) {
        return attackerAtk >= snapshot.npcLP || attackerAtk >= 25
          ? AI_CONFIG.SCORES.GAME_CHANGER
          : 0;
      }

      const defenderStat = defender.isDefMode
        ? defender.getCardData().def || 0
        : defender.getCardData().atk || 0;
      const isThreatening = defender.isDefMode
        ? attackerAtk > defenderStat
        : attackerAtk >= defenderStat;

      return isThreatening ? AI_CONFIG.SCORES.GAME_CHANGER : 0;
    }

    // Main Phase CHANGE_POS: useless on Turn 1 (no Battle Phase)
    if (this.context.gameState.currentTurn === 1) return 0;

    const npcBestAtk = this.getReadyNpcBestAtk(snapshot);
    if (npcBestAtk === 0) return 0;

    const targetData = target.getCardData();
    const targetAtk = targetData.atk ?? 0;
    const targetDef = targetData.def ?? 0;
    const advantage = snapshot.advantage;

    const currentEnemyStat = target.isAtkMode ? targetAtk : targetDef;

    // 1: NPC monster can already kill without changing position
    if (!target.isFaceDown && npcBestAtk > currentEnemyStat) {
      return 0;
    }

    // 2: NPC with advantage and strong attacker probing face-down
    if (
      target.isFaceDown &&
      advantage.isWinning &&
      npcBestAtk >= 55 &&
      snapshot.currentLP > 50
    ) {
      return (
        AI_CONFIG.TACTICS.POS_CHANGE + AI_CONFIG.TACTICS.KILL_POTENTIAL - 10
      );
    }

    // 3: Enemy monster is strong in ATK, weak in DEF -> flip to DEF to kill it this turn
    if (target.isAtkMode && npcBestAtk > targetDef) {
      return (
        AI_CONFIG.TACTICS.POS_CHANGE + AI_CONFIG.TACTICS.KILL_POTENTIAL + 20
      );
    }

    // 4: Enemy monster is strong in DEF, weak in ATK -> flip to ATK to kill it this turn
    if (target.isDefMode && !target.isFaceDown && npcBestAtk > targetAtk) {
      return (
        AI_CONFIG.TACTICS.POS_CHANGE + AI_CONFIG.TACTICS.KILL_POTENTIAL + 10
      );
    }

    // Never waste CHANGE_POS in Main Phase if NPC cannot destroy the target afterward
    return 0;
  }
}
