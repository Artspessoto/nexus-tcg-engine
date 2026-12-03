import { describe, it, expect, beforeEach, vi } from "vitest";
import { ResourceScorer } from "./ResourceScorer";
import { AI_CONFIG } from "../../../constants/AIConfig";
import { LAYOUT_CONFIG } from "../../../constants/LayoutConfig";
import type { IBattleContext } from "../../../interfaces/IBattleContext";
import { createMockBattleContext, createMockCard } from "../../../test/Mocks";

describe("ResourceScorer", () => {
  let context: IBattleContext;
  let scorer: ResourceScorer;

  beforeEach(() => {
    context = createMockBattleContext();
    scorer = new ResourceScorer(context);
  });

  describe("scoreBurnEffect", () => {
    it("should return LETHAL_BURN score when burn finishes the opponent", () => {
      context.gameState.getHP = vi.fn().mockReturnValue(30);

      expect(scorer.scoreBurnEffect(30)).toBe(AI_CONFIG.SCORES.LETHAL_BURN);
      expect(scorer.scoreBurnEffect(50)).toBe(AI_CONFIG.SCORES.LETHAL_BURN);
    });

    it("should score non-lethal burn proportionally and add finisher bonus below 50% LP", () => {
      const baseLP = LAYOUT_CONFIG.GAME_STATE.BASE_LP;

      // Full LP -> no finisher bonus
      context.gameState.getHP = vi.fn().mockReturnValue(baseLP);
      expect(scorer.scoreBurnEffect(30)).toBeCloseTo((30 / baseLP) * 100);

      // Below 50% LP -> adds (KILL_POTENTIAL - 10)
      context.gameState.getHP = vi.fn().mockReturnValue(baseLP * 0.4);
      expect(scorer.scoreBurnEffect(30)).toBeCloseTo(
        (30 / baseLP) * 100 + AI_CONFIG.TACTICS.KILL_POTENTIAL - 10,
      );
    });
  });

  describe("scoreHealEffect", () => {
    it("should return 0 at full LP and scale proportionally when damaged", () => {
      const baseLP = LAYOUT_CONFIG.GAME_STATE.BASE_LP;

      context.gameState.getHP = vi.fn().mockReturnValue(baseLP);
      expect(scorer.scoreHealEffect()).toBe(0);

      context.gameState.getHP = vi.fn().mockReturnValue(baseLP / 2);
      expect(scorer.scoreHealEffect()).toBeCloseTo(100);
    });
  });

  describe("scoreDrawEffect", () => {
    it("should scale draw score by remaining hand space", () => {
      context.getHand = vi.fn().mockReturnValue({
        hand: [createMockCard(), createMockCard()],
        maxHandSize: 6,
      });

      expect(scorer.scoreDrawEffect()).toBe(4 * AI_CONFIG.TACTICS.DRAW_URGENCY);
    });
  });

  describe("scoreManaEffect", () => {
    it("should combine gained mana value and low-mana urgency", () => {
      const baseMana = LAYOUT_CONFIG.GAME_STATE.BASE_MANA;
      context.gameState.getMana = vi.fn().mockReturnValue(baseMana - 2);

      expect(scorer.scoreManaEffect(3)).toBe(
        3 * 5 + 2 * AI_CONFIG.TACTICS.MANA_RESERVE,
      );
    });
  });
});
