import { describe, it, expect, beforeEach, vi } from "vitest";
import { ResourceScorer } from "./ResourceScorer";
import { AI_CONFIG } from "../../../constants/AIConfig";
import { LAYOUT_CONFIG } from "../../../constants/LayoutConfig";
import type { IBattleContext } from "../../../interfaces/IBattleContext";
import type { FieldSnapshot } from "../../../types/StrategyTypes";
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

      // Combined lethal: 30 burn + 65 direct attacker >= 90 player LP on Turn 2+
      Object.defineProperty(context.gameState, "currentTurn", {
        value: 2,
        configurable: true,
      });
      context.gameState.getHP = vi.fn().mockReturnValue(90);
      const dragon = createMockCard({
        isFaceDown: false,
        isAtkMode: true,
        hasAttacked: false,
        getCardData: vi.fn().mockReturnValue({
          id: "RED_DRAGON",
          type: "MONSTER",
          atk: 65,
          manaCost: 3,
          imageKey: "",
        }),
      });
      const lethalSnapshot = {
        playerLP: 90,
        playerMonsters: [],
        npcMonsters: [dragon],
      } as unknown as FieldSnapshot;
      expect(scorer.scoreBurnEffect(30, lethalSnapshot)).toBe(
        AI_CONFIG.SCORES.LETHAL_BURN,
      );
    });

    it("should score non-lethal burn proportionally and add finisher bonus below 50% LP", () => {
      const baseLP = LAYOUT_CONFIG.GAME_STATE.BASE_LP;

      context.gameState.getHP = vi.fn().mockReturnValue(baseLP);
      expect(scorer.scoreBurnEffect(30)).toBeCloseTo((30 / baseLP) * 100);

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
    it("should differentiate 2-card advantage draw from 1-card cycling", () => {
      context.getHand = vi.fn().mockReturnValue({
        hand: [createMockCard(), createMockCard()],
        maxHandSize: 6,
      });

      // POT_OF_LUCK (value 2) -> high advantage score
      expect(scorer.scoreDrawEffect(2)).toBe(
        4 * AI_CONFIG.TACTICS.DRAW_URGENCY,
      );

      // DRAW_CARD (value 1) -> lower cycling score
      expect(scorer.scoreDrawEffect(1)).toBe(30);

      // Full hand -> 0
      context.getHand = vi.fn().mockReturnValue({
        hand: Array.from({ length: 6 }, () => createMockCard()),
        maxHandSize: 6,
      });
      expect(scorer.scoreDrawEffect(2)).toBe(0);
    });

    it("should block draw effects that would cause immediate Deck Out or empty the deck unnecessarily", () => {
      context.getHand = vi.fn().mockReturnValue({
        hand: [createMockCard()],
        maxHandSize: 6,
      });

      // Only 1 card left in deck -> cannot safely draw 2 (immediate Deck Out)
      context.gameState.getDeckCount = vi.fn().mockReturnValue(1);
      expect(scorer.scoreDrawEffect(2)).toBe(0);

      // 0 cards left -> cannot draw 1 either
      context.gameState.getDeckCount = vi.fn().mockReturnValue(0);
      expect(scorer.scoreDrawEffect(1)).toBe(0);

      // Exact deck count (2 cards for draw 2): blocked when LP is healthy, allowed at critical LP
      context.gameState.getDeckCount = vi.fn().mockReturnValue(2);
      context.gameState.getHP = vi.fn().mockReturnValue(250);
      expect(scorer.scoreDrawEffect(2)).toBe(0);

      context.gameState.getHP = vi.fn().mockReturnValue(80);
      expect(scorer.scoreDrawEffect(2)).toBeGreaterThan(0);
    });
  });

  describe("scoreManaEffect", () => {
    it("should combine gained mana value, urgency, and combo-unlock bonus", () => {
      const baseMana = LAYOUT_CONFIG.GAME_STATE.BASE_MANA;
      context.gameState.getMana = vi.fn().mockReturnValue(baseMana - 2);

      expect(scorer.scoreManaEffect(3)).toBe(
        3 * 5 + 2 * AI_CONFIG.TACTICS.MANA_RESERVE,
      );

      // Even at 5 mana (0 urgency), unlocking a 2-card 6-mana combo adds +40 bonus
      context.gameState.getMana = vi.fn().mockReturnValue(baseMana);
      const snapshot = {
        currentMana: 5,
        npcHandCards: [
          createMockCard({
            getCardData: vi.fn().mockReturnValue({
              id: "RED_DRAGON",
              type: "MONSTER",
              manaCost: 3,
              imageKey: "",
            }),
          }),
          createMockCard({
            getCardData: vi.fn().mockReturnValue({
              id: "VALKYRIE",
              type: "EFFECT_MONSTER",
              manaCost: 3,
              imageKey: "",
            }),
          }),
        ],
      } as unknown as FieldSnapshot;

      expect(scorer.scoreManaEffect(2, snapshot)).toBe(2 * 5 + 40);
    });
  });
});
