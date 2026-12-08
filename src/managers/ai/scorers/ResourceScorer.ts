import { AI_CONFIG } from "../../../constants/AIConfig";
import { LAYOUT_CONFIG } from "../../../constants/LayoutConfig";
import type { BurnAnalysis } from "../../../types/AnalyzerTypes";
import type { FieldSnapshot } from "../../../types/StrategyTypes";
import { EffectAnalyzer } from "../analyzers/EffectAnalyzer";
import { BaseScorer } from "../core/BaseScorer";

export class ResourceScorer extends BaseScorer {
  public scoreBurnEffect(value: number, snapshot?: FieldSnapshot): number {
    const burn: BurnAnalysis = EffectAnalyzer.analyzeBurnImpact(
      this.context,
      value,
    );

    if (burn.isLethal) return AI_CONFIG.SCORES.LETHAL_BURN;

    // Combined lethal: burn + ready direct attackers finish the opponent this turn
    if (
      snapshot &&
      this.context.gameState.currentTurn > 1 &&
      snapshot.playerMonsters.length === 0
    ) {
      const readyDirectAtk = snapshot.npcMonsters
        .filter((m) => !m.isFaceDown && m.isAtkMode && !m.hasAttacked)
        .reduce((sum, m) => sum + (m.getCardData().atk || 0), 0);
      if (readyDirectAtk > 0 && readyDirectAtk + value >= snapshot.playerLP) {
        return AI_CONFIG.SCORES.LETHAL_BURN;
      }
    }

    const totalLP = LAYOUT_CONFIG.GAME_STATE.BASE_LP;
    let score = EffectAnalyzer.getRelativeImpact(value, totalLP) * 100;

    if (burn.damagePotential > totalLP * 0.5) {
      score += AI_CONFIG.TACTICS.KILL_POTENTIAL - 10;
    }
    return score;
  }

  public scoreHealEffect(): number {
    const healPriority = EffectAnalyzer.analyzeHealUrgency(this.context);
    if (healPriority === 0) return 0;

    return (
      EffectAnalyzer.getRelativeImpact(
        healPriority,
        LAYOUT_CONFIG.GAME_STATE.BASE_LP,
      ) * 200
    );
  }

  public scoreDrawEffect(value: number = 1): number {
    const remainingDeck = this.context.gameState.getDeckCount(this.side);
    // Never draw when deck does not have enough cards (prevents immediate Deck Out)
    if (remainingDeck < value) return 0;

    const handSpace = EffectAnalyzer.analyzeCardUrgency(this.context);
    if (handSpace <= 0) return 0;

    // Avoid emptying the deck to 0 (which guarantees Deck Out on next turn's Draw Phase)
    // unless AI is at critical LP and needs answers immediately
    if (remainingDeck === value && this.context.gameState.getHP(this.side) > 100) {
      return 0;
    }

    // 2+ card draw (e.g., POT_OF_LUCK, PIED_PIPER_RAT) generates true card advantage
    if (value >= 2) {
      if (handSpace < 2) {
        return AI_CONFIG.TACTICS.DRAW_URGENCY;
      }
      return handSpace * AI_CONFIG.TACTICS.DRAW_URGENCY;
    }

    // 1-card draw (DRAW_CARD spell) is neutral cycling: lower priority than core plays
    return Math.min(handSpace, 3) * 10;
  }

  public scoreManaEffect(value: number, snapshot?: FieldSnapshot): number {
    const urgency = EffectAnalyzer.analyzeManaUrgency(this.context);
    let score = value * 5 + urgency * AI_CONFIG.TACTICS.MANA_RESERVE;

    if (snapshot) {
      const otherCards = snapshot.npcHandCards.filter(
        (c) => c.getCardData().effects?.type !== "GAIN_MANA",
      );
      const unlocksExpensiveCard = otherCards.some((c) => {
        const cost = c.getCardData().manaCost;
        return (
          cost > snapshot.currentMana && cost <= snapshot.currentMana + value
        );
      });
      const totalPlayableCost = otherCards.reduce(
        (sum, c) => sum + c.getCardData().manaCost,
        0,
      );
      const unlocksCombo =
        otherCards.length >= 2 && totalPlayableCost > snapshot.currentMana;

      if (unlocksExpensiveCard || unlocksCombo) {
        score += 40;
      }
    }

    return score;
  }
}
