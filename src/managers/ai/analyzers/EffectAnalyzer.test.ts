import { describe, it, expect, beforeEach, vi } from "vitest";
import { EffectAnalyzer } from "./EffectAnalyzer";
import { LAYOUT_CONFIG } from "../../../constants/LayoutConfig";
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
      manaCost: 2,
      atk: 0,
      def: 0,
      imageKey: "",
      ...data,
    }),
    isFaceDown: false,
    isAtkMode: true,
    isDefMode: false,
    angle: 0,
    ...overrides,
  });
};

describe("EffectAnalyzer", () => {
  let context: IBattleContext;

  beforeEach(() => {
    context = createMockBattleContext();
  });

  describe("urgency & impact metrics", () => {
    it("should compute relative impact, card urgency, heal urgency, and mana urgency", () => {
      const baseLP = LAYOUT_CONFIG.GAME_STATE.BASE_LP;
      const baseMana = LAYOUT_CONFIG.GAME_STATE.BASE_MANA;

      context.getHand = vi.fn().mockReturnValue({
        hand: [makeCard({}), makeCard({})],
        maxHandSize: 6,
      });
      context.gameState.getHP = vi.fn().mockReturnValue(baseLP - 120);
      context.gameState.getMana = vi.fn().mockReturnValue(baseMana - 3);

      expect(EffectAnalyzer.getRelativeImpact(60, 300)).toBeCloseTo(0.2);
      expect(EffectAnalyzer.analyzeCardUrgency(context)).toBe(4);
      expect(EffectAnalyzer.analyzeHealUrgency(context)).toBe(120);
      expect(EffectAnalyzer.analyzeManaUrgency(context)).toBe(3);
    });

    it("should clamp urgencies to 0 when above baseline", () => {
      context.gameState.getHP = vi
        .fn()
        .mockReturnValue(LAYOUT_CONFIG.GAME_STATE.BASE_LP + 50);
      context.gameState.getMana = vi
        .fn()
        .mockReturnValue(LAYOUT_CONFIG.GAME_STATE.BASE_MANA + 4);

      expect(EffectAnalyzer.analyzeHealUrgency(context)).toBe(0);
      expect(EffectAnalyzer.analyzeManaUrgency(context)).toBe(0);
    });

    it("should detect lethal burn and remaining damage potential", () => {
      context.gameState.getHP = vi.fn().mockReturnValue(40);

      expect(EffectAnalyzer.analyzeBurnImpact(context, 40)).toEqual({
        isLethal: true,
        damagePotential: LAYOUT_CONFIG.GAME_STATE.BASE_LP - 40,
      });

      expect(EffectAnalyzer.analyzeBurnImpact(context, 25)).toEqual({
        isLethal: false,
        damagePotential: LAYOUT_CONFIG.GAME_STATE.BASE_LP - 40,
      });
    });
  });

  describe("destruction, bounce, revive, and position analysis", () => {
    it("should measure monster destruction value and support count", () => {
      expect(EffectAnalyzer.analyzeMonsterDestructionValue(context)).toBe(0);
      expect(EffectAnalyzer.analyzeSupportDestructionCount(context)).toBe(0);

      context.field.monsterSlots.PLAYER = [
        makeCard({ atk: 30 }),
        makeCard({ atk: 65 }),
        null,
      ];
      context.field.spellSlots.PLAYER = [
        makeCard({ type: "TRAP" }),
        makeCard({ type: "SPELL" }),
        null,
      ];

      expect(EffectAnalyzer.analyzeMonsterDestructionValue(context)).toBe(65);
      expect(EffectAnalyzer.analyzeSupportDestructionCount(context)).toBe(2);
    });

    it("should gather revive targets by side and optional targetType", () => {
      const npcMonster = makeCard({ type: "MONSTER", atk: 40, def: 20 });
      const npcSpell = makeCard({ type: "SPELL" });
      const playerMonster = makeCard({
        type: "EFFECT_MONSTER",
        atk: 50,
        def: 60,
      });

      context.field.graveyardSlot.OPPONENT = [npcMonster, npcSpell];
      context.field.graveyardSlot.PLAYER = [playerMonster];

      expect(EffectAnalyzer.analyzeRevivePotential(context, "OWNER")).toEqual([
        npcMonster,
        npcSpell,
      ]);
      expect(
        EffectAnalyzer.analyzeRevivePotential(context, "BOTH", "MONSTER"),
      ).toEqual([npcMonster, playerMonster]);
      expect(
        EffectAnalyzer.analyzeRevivePotential(context, "OWNER", "TRAP"),
      ).toBeNull();
    });

    it("should pick best monster to revive prioritizing ATK when winning and DEF when threatened", () => {
      const striker = makeCard({ type: "MONSTER", atk: 70, def: 15 });
      const defender = makeCard({ type: "MONSTER", atk: 20, def: 65 });
      const spell = makeCard({ type: "SPELL" });

      expect(
        EffectAnalyzer.getBestMonsterToRevive([striker, defender, spell], {
          isWinning: true,
          isThreatened: false,
          resourceLead: 1,
          defensiveGap: 10,
        }),
      ).toBe(striker);

      expect(
        EffectAnalyzer.getBestMonsterToRevive([striker, defender, spell], {
          isWinning: false,
          isThreatened: true,
          resourceLead: -1,
          defensiveGap: -20,
        }),
      ).toBe(defender);

      expect(
        EffectAnalyzer.getBestMonsterToRevive([spell], {
          isWinning: true,
          isThreatened: false,
          resourceLead: 0,
          defensiveGap: 0,
        }),
      ).toBeNull();
    });

    it("should analyze bounce potential and flag tanks with DEF > 30", () => {
      expect(EffectAnalyzer.analyzeBouncePotential(context)).toEqual({
        targetAtk: 0,
        targetDef: 0,
        manaCost: 0,
        isTank: false,
      });

      const tank = makeCard({ atk: 20, def: 55, manaCost: 4 });
      const glass = makeCard({ atk: 45, def: 10, manaCost: 3 });
      context.field.monsterSlots.PLAYER = [tank, glass, null];

      expect(EffectAnalyzer.analyzeBouncePotential(context)).toEqual({
        targetAtk: 20,
        targetDef: 55,
        manaCost: 4,
        isTank: true,
      });
    });

    it("should analyze position change potential for strongest enemy monster", () => {
      expect(EffectAnalyzer.analyzePositionChangePotential(context)).toEqual({
        targetAtk: 0,
        targetDef: 0,
        isCurrentAtkMode: true,
        statGap: 0,
      });

      const monster = makeCard({ atk: 60, def: 15 }, { angle: 270 });
      context.field.monsterSlots.PLAYER = [monster, null, null];

      expect(EffectAnalyzer.analyzePositionChangePotential(context)).toEqual({
        targetAtk: 60,
        targetDef: 15,
        isCurrentAtkMode: false,
        statGap: 45,
      });
    });
  });

  describe("combat stat shift analysis", () => {
    it("should detect game-changing buffs and nerfs across field and playable hand monsters", () => {
      const playerBoss = makeCard({ atk: 50, def: 30 });
      const npcMonster = makeCard({ atk: 40, def: 20 });
      context.field.monsterSlots.PLAYER = [playerBoss, null, null];
      context.field.monsterSlots.OPPONENT = [npcMonster, null, null];
      context.getHand = vi.fn().mockReturnValue({ hand: [], maxHandSize: 6 });

      expect(
        EffectAnalyzer.analyzeCombatStatShiftPotential(
          context,
          15,
          "atk",
          true,
          5,
        ),
      ).toEqual({ isGameChanger: true, targetValue: 50 });

      expect(
        EffectAnalyzer.analyzeCombatStatShiftPotential(
          context,
          15,
          "atk",
          false,
          5,
          "ALL",
        ),
      ).toEqual({ isGameChanger: true, targetValue: 50 });

      expect(
        EffectAnalyzer.analyzeCombatStatShiftPotential(
          context,
          5,
          "atk",
          true,
          5,
        ),
      ).toEqual({ isGameChanger: false, targetValue: 0 });
    });

    it("should analyze specific ATK buff on open board and contested board", () => {
      const myMonster = makeCard({ atk: 35 });

      // Open board -> already wins, full bonus hits LP
      expect(
        EffectAnalyzer.analyzeSpecificAtkShift(context, myMonster, 20, true),
      ).toEqual({
        isGameChanger: false,
        alreadyWins: true,
        extraDamageToLP: 20,
      });

      // Stronger enemy -> +20 turns loss into win
      const enemy = makeCard({ atk: 50 }, { isAtkMode: true });
      context.field.monsterSlots.PLAYER = [enemy, null, null];

      expect(
        EffectAnalyzer.analyzeSpecificAtkShift(context, myMonster, 20, true),
      ).toEqual({
        isGameChanger: true,
        alreadyWins: false,
        extraDamageToLP: 0,
      });
    });

    it("should analyze specific ATK nerf with and without NPC attackers", () => {
      const enemy = makeCard({ atk: 50 }, { isAtkMode: true });

      // No NPC attackers -> cannot defeat target
      expect(
        EffectAnalyzer.analyzeSpecificAtkShift(context, enemy, 20, false),
      ).toEqual({
        isGameChanger: false,
        alreadyWins: false,
        extraDamageToLP: 0,
      });

      // NPC has 40 ATK -> -20 makes 40 > 30 (game changer)
      context.field.monsterSlots.OPPONENT = [
        makeCard({ atk: 40 }, { isAtkMode: true }),
        null,
        null,
      ];

      expect(
        EffectAnalyzer.analyzeSpecificAtkShift(context, enemy, 20, false),
      ).toEqual({
        isGameChanger: true,
        alreadyWins: false,
        extraDamageToLP: 0,
      });

      // NPC has 60 ATK -> already wins and gains extra LP damage
      context.field.monsterSlots.OPPONENT = [
        makeCard({ atk: 60 }, { isAtkMode: true }),
        null,
        null,
      ];

      expect(
        EffectAnalyzer.analyzeSpecificAtkShift(context, enemy, 20, false),
      ).toEqual({
        isGameChanger: false,
        alreadyWins: true,
        extraDamageToLP: 20,
      });
    });
  });
});
