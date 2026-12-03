import { describe, it, expect, beforeEach, vi } from "vitest";
import { FieldAnalyzer } from "./FieldAnalyzer";
import type { IBattleContext } from "../../../interfaces/IBattleContext";
import type { Card } from "../../../objects/Card";
import type { CardData, CardType } from "../../../types/CardTypes";
import { createMockBattleContext, createMockCard } from "../../../test/Mocks";

const makeCard = (
  data: Partial<CardData>,
  overrides: Partial<Card> = {},
): Card => {
  const type: CardType = data.type ?? "MONSTER";
  return createMockCard({
    getType: vi.fn().mockReturnValue(type),
    getCardData: vi.fn().mockReturnValue({
      id: "TEST",
      name: "Test Card",
      description: "",
      type,
      manaCost: 1,
      atk: 0,
      def: 0,
      imageKey: "",
      ...data,
    }),
    isFaceDown: false,
    isAtkMode: true,
    isDefMode: false,
    hasChangedPosition: false,
    setTurn: 0,
    ...overrides,
  });
};

describe("FieldAnalyzer", () => {
  let context: IBattleContext;

  beforeEach(() => {
    context = createMockBattleContext();
  });

  describe("hand analysis", () => {
    it("should filter playable cards by available mana", () => {
      const cheap = makeCard({ manaCost: 2 });
      const exact = makeCard({ manaCost: 5 });
      const expensive = makeCard({ manaCost: 6 });

      const result = FieldAnalyzer.getPlayableCards(
        [cheap, exact, expensive],
        5,
      );

      expect(result).toEqual([cheap, exact]);
    });

    it("should return the highest-cost playable support card or null", () => {
      const monster = makeCard({ type: "MONSTER", manaCost: 4 });
      const lowSpell = makeCard({ type: "SPELL", manaCost: 1 });
      const highTrap = makeCard({ type: "TRAP", manaCost: 3 });
      const unplayableSpell = makeCard({ type: "SPELL", manaCost: 8 });

      expect(
        FieldAnalyzer.getBestSupportOption(
          [monster, lowSpell, highTrap, unplayableSpell],
          5,
        ),
      ).toBe(highTrap);

      expect(FieldAnalyzer.getBestSupportOption([monster], 5)).toBeNull();
    });

    it("should pick the most stat-efficient playable card", () => {
      // (30 + 30) / (1 + 1) = 30
      const efficient = makeCard({ atk: 30, def: 30, manaCost: 1 });
      // (50 + 20) / (4 + 1) = 14
      const expensive = makeCard({ atk: 50, def: 20, manaCost: 4 });

      expect(
        FieldAnalyzer.getMostEfficientMonster([expensive, efficient], 5),
      ).toBe(efficient);
      expect(FieldAnalyzer.getMostEfficientMonster([], 5)).toBeNull();
    });

    it("should return strongest playable monster on hand by ATK or DEF", () => {
      const spell = makeCard({ type: "SPELL", manaCost: 1, atk: 999 });
      const attacker = makeCard({
        type: "MONSTER",
        manaCost: 2,
        atk: 60,
        def: 10,
      });
      const tank = makeCard({
        type: "EFFECT_MONSTER",
        manaCost: 2,
        atk: 20,
        def: 80,
      });

      expect(
        FieldAnalyzer.getStrongestMonsterOptionOnHand(
          [spell, attacker, tank],
          5,
          "ATK",
        ),
      ).toBe(attacker);

      expect(
        FieldAnalyzer.getStrongestMonsterOptionOnHand(
          [spell, attacker, tank],
          5,
          "DEF",
        ),
      ).toBe(tank);

      expect(
        FieldAnalyzer.getStrongestMonsterOptionOnHand([spell], 5, "ATK"),
      ).toBeUndefined();
    });
  });

  describe("field targeting & filtering", () => {
    it("should filter non-null field cards and valid trigger cards", () => {
      const effectMonster = makeCard({ type: "EFFECT_MONSTER" });
      const normalMonster = makeCard({ type: "MONSTER" });
      const trap = makeCard({ type: "TRAP" });
      const spell = makeCard({ type: "SPELL" });

      context.field.monsterSlots.OPPONENT = [
        effectMonster,
        normalMonster,
        null,
      ];
      context.field.spellSlots.OPPONENT = [trap, spell, null];

      expect(
        FieldAnalyzer.getValidFieldCards(context.field.monsterSlots.OPPONENT),
      ).toEqual([effectMonster, normalMonster]);
      expect(FieldAnalyzer.getValidTriggerCards("OPPONENT", context)).toEqual([
        effectMonster,
        trap,
      ]);
    });

    it("should identify weakest and strongest face-up targets", () => {
      const weak = makeCard({ atk: 15, def: 40 });
      const strong = makeCard({ atk: 55, def: 20 });
      const hidden = makeCard({ atk: 90, def: 90 }, { isFaceDown: true });

      const slots: (Card | null)[] = [weak, strong, hidden];

      expect(FieldAnalyzer.getWeaknessPlayerTarget(slots)).toBe(weak);
      expect(FieldAnalyzer.getStrongestMonsterTarget(slots, "ATK")).toBe(
        strong,
      );
      expect(FieldAnalyzer.getStrongestMonsterTarget(slots, "DEF")).toBe(weak);
      expect(FieldAnalyzer.getPlayerMonstersField(slots)).toEqual([
        weak,
        strong,
      ]);

      expect(FieldAnalyzer.getWeaknessPlayerTarget([hidden, null])).toBeNull();
      expect(
        FieldAnalyzer.getStrongestMonsterTarget([hidden, null]),
      ).toBeNull();
      expect(FieldAnalyzer.getPlayerMonstersField([hidden, null])).toBeNull();
    });
  });

  describe("board advantage & invincibility", () => {
    it("should compute ATK, hand, defense, numeric monster, and support advantages", () => {
      context.field.monsterSlots.OPPONENT = [
        makeCard({ atk: 50, def: 45 }),
        makeCard({ atk: 30, def: 20 }),
        null,
      ];
      context.field.monsterSlots.PLAYER = [
        makeCard({ atk: 40, def: 10 }),
        null,
        null,
      ];
      context.field.spellSlots.OPPONENT = [
        makeCard({ type: "TRAP" }),
        makeCard({ type: "SPELL" }),
        null,
      ];
      context.field.spellSlots.PLAYER = [
        makeCard({ type: "SPELL" }),
        null,
        null,
      ];
      context.field.graveyardSlot.PLAYER = [makeCard({ atk: 10 })];

      context.getHand = vi.fn(
        (side) =>
          ({
            hand:
              side === "OPPONENT"
                ? [makeCard({}), makeCard({}), makeCard({})]
                : [makeCard({})],
            maxHandSize: 6,
          }) as ReturnType<IBattleContext["getHand"]>,
      );

      expect(FieldAnalyzer.getSimpleFieldSideAdvantage(context)).toBe(40);
      expect(FieldAnalyzer.simpleHandAdvantage(context)).toBe(2);
      expect(FieldAnalyzer.getDefensiveAdvantageLevel(context)).toBe(5);
      expect(FieldAnalyzer.hasNumericMonstersAdvantage(context)).toBe(true);
      expect(FieldAnalyzer.hasNumericSupportAdvantage(context)).toBe(1);
      expect(FieldAnalyzer.getGraveyardCards(context, "PLAYER")).toHaveLength(
        1,
      );
    });

    it("should identify invincible monsters across ATK, DEF, and face-down states", () => {
      Object.defineProperty(context.gameState, "currentTurn", {
        value: 3,
        configurable: true,
      });

      const playerStrongAtk = makeCard(
        { atk: 45, def: 10 },
        { isAtkMode: true, isDefMode: false },
      );
      const playerWall = makeCard(
        { atk: 10, def: 45 },
        { isAtkMode: false, isDefMode: true },
      );
      const playerWeakFaceDown = makeCard(
        { atk: 10, def: 10 },
        { isFaceDown: true },
      );

      // Opponent has 40 ATK in ATK mode, and a newly set 80 ATK monster in DEF that can't flip yet
      const npcAttacker = makeCard(
        { atk: 40, def: 10 },
        { isAtkMode: true, isDefMode: false },
      );
      const npcLockedDef = makeCard(
        { atk: 80, def: 20 },
        { isAtkMode: false, isDefMode: true, setTurn: 3 },
      );

      context.field.monsterSlots.PLAYER = [
        playerStrongAtk,
        playerWall,
        playerWeakFaceDown,
      ];
      context.field.monsterSlots.OPPONENT = [npcAttacker, npcLockedDef, null];

      const invincible = FieldAnalyzer.getInvincibleMonsters(context, "PLAYER");

      // playerStrongAtk (45 > 40) and playerWall (45 >= 40) are invincible; faceDown assumes 30 <= 40
      expect(invincible).toEqual([playerStrongAtk, playerWall]);
    });

    it("should treat face-down monster as invincible when assumed DEF beats opponent max ATK", () => {
      const faceDown = makeCard({}, { isFaceDown: true });
      const weakNpc = makeCard({ atk: 20 }, { isAtkMode: true });

      context.field.monsterSlots.PLAYER = [faceDown, null, null];
      context.field.monsterSlots.OPPONENT = [weakNpc, null, null];

      expect(FieldAnalyzer.getInvincibleMonsters(context, "PLAYER")).toEqual([
        faceDown,
      ]);
    });

    it("should evaluate board advantage after a combat trade", () => {
      context.field.monsterSlots.OPPONENT = [makeCard({}), null, null];
      context.field.monsterSlots.PLAYER = [makeCard({}), null, null];

      // ATK vs ATK trade: both lose 1 -> 0 vs 0
      expect(
        FieldAnalyzer.continueWithAdvantageAfterCombatTrade(context, false),
      ).toEqual({
        hasDisadvantage: false,
        hasAdvantage: true,
      });

      // ATK vs DEF trade: only NPC loses 1 -> 0 vs 1
      expect(
        FieldAnalyzer.continueWithAdvantageAfterCombatTrade(context, true),
      ).toEqual({
        hasDisadvantage: true,
        hasAdvantage: false,
      });
    });
  });
});
