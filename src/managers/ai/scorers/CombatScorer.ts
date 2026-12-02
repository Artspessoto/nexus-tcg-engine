import { AI_CONFIG } from "../../../constants/AIConfig";
import type { NumericEffect } from "../../../types/EffectTypes";
import type { FieldSnapshot } from "../../../types/StrategyTypes";
import type { Card } from "../../../objects/Card";
import { EffectAnalyzer } from "../analyzers/EffectAnalyzer";
import { FieldAnalyzer } from "../analyzers/FieldAnalyzer";
import { BaseScorer } from "../core/BaseScorer";

export class CombatScorer extends BaseScorer {
  public scoreAtkShift(
    effect: NumericEffect,
    snapshot: FieldSnapshot,
    target?: Card | null,
  ): number {
    if (!target) return 0;

    const isBuff = effect.type == "BOOST_ATK";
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

      return 0;
    }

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

    //it already defeat the target: only use the spell on lethal case or to deal a big dmg on enemy lp
    if (analysis.alreadyWins && analysis.extraDamageToLP > 0) {
      let projectedDamage = 0;

      if (isBuff) {
        const myAtk = target.getCardData().atk || 0;
        if (snapshot.playerMonsters.length === 0) {
          projectedDamage = myAtk + effect.value;
        } else {
          const weakestAtkEnemy = snapshot.playerMonsters
            .filter((m) => !m.isFaceDown && m.isAtkMode)
            .sort(
              (a, b) => (a.getCardData().atk || 0) - (b.getCardData().atk || 0),
            )[0];
          const enemyAtk = weakestAtkEnemy?.getCardData().atk || 0;
          projectedDamage = Math.max(0, myAtk + effect.value - enemyAtk);
        }
      } else {
        const npcBestAtk =
          FieldAnalyzer.getStrongestMonsterTarget(
            snapshot.npcMonsters,
            "ATK",
          )?.getCardData().atk || 0;
        const enemyAtk = target.getCardData().atk || 0;
        projectedDamage = Math.max(
          0,
          npcBestAtk - Math.max(0, enemyAtk - effect.value),
        );
      }

      if (projectedDamage >= snapshot.playerLP) {
        return AI_CONFIG.SCORES.GAME_CHANGER;
      }
      if (analysis.extraDamageToLP >= 25 && snapshot.advantage.isWinning) {
        return AI_CONFIG.TACTICS.KILL_POTENTIAL;
      }
    }

    //doesnt the game change situation (dont need to use)
    return 0;
  }

  public scoreDefShift(
    effect: NumericEffect,
    snapshot: FieldSnapshot,
    target?: Card | null,
  ): number {
    if (!target) return 0;

    const isBuff = effect.type == "BOOST_DEF";

    if (isBuff) {
      //boost def only to own monster
      if (target.owner !== this.side) return 0;

      const enemyMaxAtk =
        FieldAnalyzer.getStrongestMonsterTarget(
          snapshot.playerMonsters,
          "ATK",
        )?.getCardData().atk || 0;

      if (enemyMaxAtk === 0) return 0;

      const currentDef = target.getCardData().def || 0;
      const boostedDef = currentDef + (effect.value || 0);

      //buffs owns monster defense to defend enemy attack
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

    //nerf def only in the enemy monster on def mode
    if (target.owner === this.side || !target.isDefMode) return 0;

    const npcBestAtk =
      FieldAnalyzer.getStrongestMonsterTarget(
        snapshot.npcMonsters,
        "ATK",
      )?.getCardData().atk || 0;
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
    if (!target || target.owner == this.side) return 0;

    const npcBestAtk =
      FieldAnalyzer.getStrongestMonsterTarget(
        snapshot.npcMonsters,
        "ATK",
      )?.getCardData().atk ?? 0;

    const targetData = target.getCardData();
    const targetAk = targetData.atk ?? 0;
    const targetDef = targetData.def ?? 0;
    const advantage = snapshot.advantage;

    const currentEnemyStat = target.isAtkMode ? targetAk : targetDef;

    //security cure
    const goodHealSituation = snapshot.currentLP > 50;

    //1°: NPC monster can kill without change_pos
    if (npcBestAtk > currentEnemyStat) {
      return 0;
    }

    //2°: NPC with advantage and a strong monster in field priorize agressive action
    if (
      target.isFaceDown &&
      advantage.isWinning &&
      npcBestAtk >= 55 &&
      goodHealSituation
    ) {
      return (
        AI_CONFIG.TACTICS.POS_CHANGE + AI_CONFIG.TACTICS.KILL_POTENTIAL - 10
      );
    }

    //2°: Enemy monster is strong against NPC monster in attack, but your def is low
    if (target.isAtkMode && npcBestAtk > targetDef) {
      return (
        AI_CONFIG.TACTICS.POS_CHANGE + AI_CONFIG.TACTICS.KILL_POTENTIAL + 20
      );
    }

    //3°: Enemy monster with strong def against NPC monster atk, but your atk is low
    if (target.isDefMode && npcBestAtk > targetAk) {
      return (
        AI_CONFIG.TACTICS.POS_CHANGE + AI_CONFIG.TACTICS.KILL_POTENTIAL + 10
      );
    }

    //4°: Def urgency (enemy monster is invincible - lethal atk)
    if (target.isAtkMode && npcBestAtk < targetAk) {
      if (advantage.isThreatened) {
        return AI_CONFIG.TACTICS.POS_CHANGE + 15;
      }
    }

    return 0;
  }
}
