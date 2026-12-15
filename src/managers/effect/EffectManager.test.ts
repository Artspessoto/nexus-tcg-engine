import { describe, it, expect, beforeEach, vi } from "vitest";
import { EffectManager } from "./EffectManager";
import { EventBus } from "../../events/EventBus";
import { GameEvent } from "../../events/GameEvents";
import type { IBattleContext } from "../../interfaces/IBattleContext";
import type { Card } from "../../objects/Card";
import type { CardData, CardType } from "../../types/CardTypes";
import { createMockBattleContext, createMockCard } from "../../test/Mocks";

const makeCard = (
  data: Partial<CardData>,
  overrides: Partial<Card> = {},
): Card => {
  const type: CardType = data.type ?? "SPELL";
  return createMockCard({
    getType: vi.fn().mockReturnValue(type),
    getName: vi.fn().mockReturnValue(data.id ?? "Test Card"),
    getDescription: vi.fn().mockReturnValue(""),
    getCardData: vi.fn().mockReturnValue({
      id: "TEST",
      type,
      manaCost: 1,
      atk: 0,
      def: 0,
      imageKey: "",
      ...data,
    }),
    updateStat: vi.fn(),
    isFaceDown: false,
    isAtkMode: true,
    isDefMode: false,
    hasActivatedEffect: false,
    owner: "PLAYER",
    originalOwner: "PLAYER",
    location: "FIELD",
    ...overrides,
  });
};

describe("EffectManager", () => {
  let context: IBattleContext;
  let effectManager: EffectManager;

  beforeEach(() => {
    EventBus.removeAllListeners();
    context = createMockBattleContext();
    context.engine = {
      scene: { launch: vi.fn() },
    } as unknown as Phaser.Scene;
    effectManager = new EffectManager(context);
  });

  describe("global effects (BURN, HEAL, GAIN_MANA, DRAW_CARD)", () => {
    it("should emit LP_CHANGED with negative amount for BURN targeting opponent", async () => {
      const lpSpy = vi.fn();
      const activatedSpy = vi.fn();
      EventBus.on(GameEvent.LP_CHANGED, lpSpy);
      EventBus.on(GameEvent.EFFECT_ACTIVATED, activatedSpy);

      const spell = makeCard({
        type: "SPELL",
        effects: { type: "BURN", targetSide: "OPPONENT", value: 40 },
      });

      await effectManager.applyCardEffect(spell);

      expect(activatedSpy).toHaveBeenCalledTimes(1);
      expect(lpSpy).toHaveBeenCalledWith({ side: "OPPONENT", amount: -40 });
    });

    it("should apply HEAL and GAIN_MANA to OWNER and support BOTH sides", async () => {
      const lpSpy = vi.fn();
      const manaSpy = vi.fn();
      EventBus.on(GameEvent.LP_CHANGED, lpSpy);
      EventBus.on(GameEvent.MANA_CHANGED, manaSpy);

      const healCard = makeCard({
        type: "SPELL",
        effects: { type: "HEAL", targetSide: "OWNER", value: 50 },
      });
      const manaBothCard = makeCard({
        type: "SPELL",
        effects: { type: "GAIN_MANA", targetSide: "BOTH", value: 2 },
      });

      await effectManager.applyCardEffect(healCard);
      await effectManager.applyCardEffect(manaBothCard);

      expect(lpSpy).toHaveBeenCalledWith({ side: "PLAYER", amount: 50 });
      expect(manaSpy).toHaveBeenCalledWith({ side: "PLAYER", amount: 2 });
      expect(manaSpy).toHaveBeenCalledWith({ side: "OPPONENT", amount: 2 });
    });

    it("should draw cards via DRAW_CARD and emit GAME_OVER on deck out", async () => {
      const drawCard = vi.fn();
      context.getHand = vi.fn().mockReturnValue({
        hand: [],
        maxHandSize: 6,
        drawCard,
      });
      context.getDeck = vi.fn().mockReturnValue({ position: { x: 10, y: 20 } });

      const sampleData: CardData = {
        id: "C1",
        type: "MONSTER",
        manaCost: 1,
        imageKey: "",
      };
      context.gameState.setDeckState = vi
        .fn()
        .mockReturnValueOnce(sampleData)
        .mockReturnValueOnce(null);

      const gameOverSpy = vi.fn();
      EventBus.on(GameEvent.GAME_OVER, gameOverSpy);

      const pot = makeCard({
        type: "SPELL",
        effects: { type: "DRAW_CARD", targetSide: "OWNER", value: 2 },
      });

      await effectManager.applyCardEffect(pot);

      expect(drawCard).toHaveBeenCalledTimes(1);
      expect(drawCard).toHaveBeenCalledWith({ x: 10, y: 20 }, sampleData);
      expect(gameOverSpy).toHaveBeenCalledWith({
        loserSide: "PLAYER",
        reason: "DECK OUT",
      });
    });

    it("should prevent EFFECT_MONSTER from activating more than once per turn", async () => {
      const lpSpy = vi.fn();
      EventBus.on(GameEvent.LP_CHANGED, lpSpy);

      const monster = makeCard({
        type: "EFFECT_MONSTER",
        effects: { type: "BURN", targetSide: "OPPONENT", value: 20 },
      });

      await effectManager.applyCardEffect(monster);
      await effectManager.applyCardEffect(monster);

      expect(monster.hasActivatedEffect).toBe(true);
      expect(lpSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe("targeted effects via AIInstructions", () => {
    it("should resolve BOOST_ATK, NERF_ATK, BOOST_DEF, and NERF_DEF with 0 floor", async () => {
      const target = makeCard(
        { type: "MONSTER", atk: 30, def: 15 },
        { owner: "OPPONENT" },
      );

      await effectManager.applyCardEffect(
        makeCard({
          effects: { type: "BOOST_ATK", targetSide: "OWNER", value: 20 },
        }),
        { target },
      );
      expect(target.updateStat).toHaveBeenCalledWith(50, "atk");

      await effectManager.applyCardEffect(
        makeCard({
          effects: { type: "NERF_ATK", targetSide: "OPPONENT", value: 100 },
        }),
        { target },
      );
      expect(target.updateStat).toHaveBeenCalledWith(0, "atk");

      await effectManager.applyCardEffect(
        makeCard({
          effects: { type: "BOOST_DEF", targetSide: "OWNER", value: 10 },
        }),
        { target },
      );
      expect(target.updateStat).toHaveBeenCalledWith(25, "def");

      await effectManager.applyCardEffect(
        makeCard({
          effects: { type: "NERF_DEF", targetSide: "OPPONENT", value: 50 },
        }),
        { target },
      );
      expect(target.updateStat).toHaveBeenCalledWith(0, "def");
    });

    it("should block invalid AI target (e.g. BOOST_ATK on a SPELL)", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const invalidTarget = makeCard({ type: "SPELL" });
      const boostSpell = makeCard({
        effects: { type: "BOOST_ATK", targetSide: "OWNER", value: 20 },
      });

      await effectManager.applyCardEffect(boostSpell, {
        target: invalidTarget,
      });

      expect(invalidTarget.updateStat).not.toHaveBeenCalled();
      expect(errorSpy).toHaveBeenCalledTimes(1);
      errorSpy.mockRestore();
    });

    it("should resolve DESTROY and CHANGE_POS effects", async () => {
      const posSpy = vi.fn();
      EventBus.on(GameEvent.CARD_POSITION_CHANGED, posSpy);

      const target = makeCard(
        { type: "MONSTER", atk: 40 },
        { owner: "PLAYER", isDefMode: true, isFaceDown: true },
      );

      await effectManager.applyCardEffect(
        makeCard({
          effects: {
            type: "CHANGE_POS",
            targetSide: "OPPONENT",
            targetType: "MONSTER",
          },
        }),
        { target },
      );

      expect(posSpy).toHaveBeenCalledWith({
        card: target,
        isFlip: true,
        newMode: "ATK",
      });

      await effectManager.applyCardEffect(
        makeCard({
          effects: {
            type: "DESTROY",
            targetSide: "OPPONENT",
            targetType: "MONSTER",
          },
        }),
        { target },
      );

      expect(context.combat.destroyCard).toHaveBeenCalledWith(
        target,
        "PLAYER",
        false,
        "EFFECT",
      );
    });

    it("should bounce card to hand or send to graveyard when hand is full", async () => {
      const addCardBack = vi.fn();
      const handObj = {
        hand: [makeCard({})],
        maxHandSize: 6,
        addCardBack,
      };
      context.getHand = vi.fn().mockReturnValue(handObj);

      const target = makeCard(
        { id: "DRAGON", type: "MONSTER" },
        { owner: "PLAYER", originalOwner: "PLAYER" },
      );
      const bounceSpell = makeCard({
        effects: {
          type: "BOUNCE",
          targetSide: "OPPONENT",
          targetType: "MONSTER",
        },
      });

      await effectManager.applyCardEffect(bounceSpell, { target });

      expect(context.field.releaseSlot).toHaveBeenCalledWith(target, "PLAYER");
      expect(target.resetStats).toHaveBeenCalled();
      expect(target.setLocation).toHaveBeenCalledWith("HAND");
      expect(addCardBack).toHaveBeenCalledWith(target);

      // Now simulate full hand -> move to graveyard
      const noticeSpy = vi.fn();
      EventBus.on(GameEvent.NOTICE_REQUESTED, noticeSpy);
      handObj.hand = Array.from({ length: 6 }, () => makeCard({}));

      await effectManager.applyCardEffect(bounceSpell, { target });

      expect(noticeSpy).toHaveBeenCalled();
      expect(context.field.moveToGraveyard).toHaveBeenCalledWith(target);
    });

    it("should revive monster for AI into open slot, handle full board, and revive spell to hand", async () => {
      const slot = { index: 0, x: 500, y: 280 };
      context.field.getFirstAvailableSlot = vi.fn().mockReturnValue(slot);

      const reviveSource = makeCard(
        {
          type: "SPELL",
          effects: {
            type: "REVIVE",
            targetSide: "OWNER",
            targetType: "MONSTER",
          },
        },
        { owner: "OPPONENT" },
      );
      const deadMonster = makeCard(
        { type: "MONSTER", atk: 50 },
        {
          owner: "OPPONENT",
          active: false,
          hasAttacked: true,
          hasChangedPosition: true,
          hasActivatedEffect: false,
        },
      );

      await effectManager.applyCardEffect(reviveSource, {
        target: deadMonster,
        mode: "DEF",
      });

      expect(deadMonster.active).toBe(true);
      expect(deadMonster.hasAttacked).toBe(false);
      expect(deadMonster.hasChangedPosition).toBe(false);
      expect(deadMonster.hasActivatedEffect).toBe(true);
      expect(context.field.occupySlot).toHaveBeenCalledWith(
        "OPPONENT",
        "MONSTER",
        0,
        deadMonster,
      );
      expect(context.field.playCardToZone).toHaveBeenCalledWith(
        deadMonster,
        500,
        280,
        "DEF",
      );

      // Full board -> ZONE_OCCUPIED and back to graveyard
      const zoneSpy = vi.fn();
      EventBus.on(GameEvent.ZONE_OCCUPIED, zoneSpy);
      context.field.getFirstAvailableSlot = vi.fn().mockReturnValue(null);

      await effectManager.applyCardEffect(reviveSource, {
        target: deadMonster,
      });
      expect(zoneSpy).toHaveBeenCalledWith({ side: "OPPONENT" });
      expect(context.field.moveToGraveyard).toHaveBeenCalledWith(deadMonster);

      // Non-monster revive -> returns to hand
      const addCardBack = vi.fn();
      context.getHand = vi.fn().mockReturnValue({ addCardBack });
      const deadSpell = makeCard({ type: "SPELL" }, { owner: "OPPONENT" });

      await effectManager.applyCardEffect(
        makeCard(
          {
            type: "SPELL",
            effects: {
              type: "REVIVE",
              targetSide: "OWNER",
              targetType: "SPELL",
            },
          },
          { owner: "OPPONENT" },
        ),
        { target: deadSpell },
      );

      expect(deadSpell.setLocation).toHaveBeenCalledWith("HAND");
      expect(addCardBack).toHaveBeenCalledWith(deadSpell);
    });
  });

  describe("manual player targeting, graveyard selection, and response windows", () => {
    it("should open targeting, reject invalid/self targets, and resolve valid selection", async () => {
      const startedSpy = vi.fn();
      const noticeSpy = vi.fn();
      const resolvedSpy = vi.fn();
      EventBus.on(GameEvent.TARGETING_STARTED, startedSpy);
      EventBus.on(GameEvent.NOTICE_REQUESTED, noticeSpy);
      EventBus.on(GameEvent.EFFECT_RESOLVED, resolvedSpy);

      const source = makeCard({
        type: "SPELL",
        effects: { type: "BOOST_ATK", targetSide: "OWNER", value: 15 },
      });
      const invalidSpell = makeCard({ type: "SPELL" });
      const validMonster = makeCard({ type: "MONSTER", atk: 20 });

      const pending = effectManager.applyCardEffect(source);

      expect(effectManager.isSelectingTarget).toBe(true);
      expect(startedSpy).toHaveBeenCalledTimes(1);

      // Self-click is ignored
      await effectManager.handleGlobalClick(source);
      expect(effectManager.isSelectingTarget).toBe(true);

      // Invalid target emits warning notice
      await effectManager.handleGlobalClick(invalidSpell);
      expect(noticeSpy).toHaveBeenCalledTimes(1);
      expect(effectManager.isSelectingTarget).toBe(true);

      // Valid target resolves effect and finishes promise
      await effectManager.handleGlobalClick(validMonster);
      await pending;

      expect(validMonster.updateStat).toHaveBeenCalledWith(35, "atk");
      expect(resolvedSpy).toHaveBeenCalledWith({
        source,
        target: validMonster,
      });
      expect(effectManager.isSelectingTarget).toBe(false);
    });

    it("should emit TARGETING_CANCELED when player cancels targeting", async () => {
      const cancelSpy = vi.fn();
      EventBus.on(GameEvent.TARGETING_CANCELED, cancelSpy);

      const source = makeCard({
        type: "SPELL",
        effects: {
          type: "DESTROY",
          targetSide: "OPPONENT",
          targetType: "MONSTER",
        },
      });

      const pending = effectManager.applyCardEffect(source);
      effectManager.cancelTargeting();
      await pending;

      expect(effectManager.isSelectingTarget).toBe(false);
      expect(cancelSpy).toHaveBeenCalledWith({ source, type: "EFFECT" });
    });

    it("should warn when no valid revive target exists and emit OPEN_GRAVEYARD when available", async () => {
      const noticeSpy = vi.fn();
      const graveyardSpy = vi.fn();
      EventBus.on(GameEvent.NOTICE_REQUESTED, noticeSpy);
      EventBus.on(GameEvent.OPEN_GRAVEYARD, graveyardSpy);

      const reviveCard = makeCard({
        type: "SPELL",
        effects: {
          type: "REVIVE",
          targetSide: "OWNER",
          targetType: "MONSTER",
        },
      });

      // Empty graveyard -> warning notice
      await effectManager.applyCardEffect(reviveCard);
      expect(noticeSpy).toHaveBeenCalledTimes(1);

      // Populate graveyard -> emits OPEN_GRAVEYARD in selection mode
      const deadMonster = makeCard({ type: "MONSTER", atk: 40 });
      context.field.graveyardSlot.PLAYER = [deadMonster];

      const pending = effectManager.applyCardEffect(reviveCard);
      expect(graveyardSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          cards: [deadMonster.getCardData()],
          isSelectionMode: true,
        }),
      );

      // Cancel revive targeting (should NOT emit TARGETING_CANCELED)
      const cancelSpy = vi.fn();
      EventBus.on(GameEvent.TARGETING_CANCELED, cancelSpy);
      effectManager.cancelTargeting();
      await pending;
      expect(cancelSpy).not.toHaveBeenCalled();

      // BOTH-side revive opens graveyard targeting and handles clicking graveyard card
      const bothRevive = makeCard({
        type: "SPELL",
        effects: {
          type: "REVIVE",
          targetSide: "BOTH",
          targetType: "MONSTER",
        },
      });
      const bothPending = effectManager.applyCardEffect(bothRevive);
      const graveyardCard = makeCard(
        { type: "MONSTER" },
        { owner: "PLAYER", location: "GRAVEYARD" },
      );
      await effectManager.handleGlobalClick(graveyardCard);
      expect(graveyardSpy).toHaveBeenCalledTimes(2);

      // Clicking empty opponent graveyard shows neutral notice
      effectManager.onGraveyardClicked("OPPONENT");
      expect(noticeSpy).toHaveBeenCalledTimes(2);

      // Player monster revive shows placement selection menu
      const slot = { index: 1, x: 645, y: 450 };
      context.field.getFirstAvailableSlot = vi.fn().mockReturnValue(slot);
      const showSelectionMenu = vi.fn(
        (_x: number, _y: number, _c: Card, cb: (m: "ATK" | "DEF") => void) =>
          cb("ATK"),
      );
      context.getUI = vi.fn().mockReturnValue({ showSelectionMenu });

      await effectManager.handleCardSelection(deadMonster);
      await bothPending;

      expect(showSelectionMenu).toHaveBeenCalledTimes(1);
      expect(context.field.playCardToZone).toHaveBeenCalledWith(
        deadMonster,
        645,
        450,
        "ATK",
      );
    });

    it("should manage response window selection, validation, cancellation, and phase cleanup", async () => {
      const menuSpy = vi.fn();
      const noticeSpy = vi.fn();
      const cancelSpy = vi.fn();
      EventBus.on(GameEvent.REQUEST_CARD_MENU, menuSpy);
      EventBus.on(GameEvent.NOTICE_REQUESTED, noticeSpy);
      EventBus.on(GameEvent.TARGETING_CANCELED, cancelSpy);

      const normalMonster = makeCard({ type: "MONSTER" }, { owner: "PLAYER" });
      const enemyTrap = makeCard({ type: "TRAP" }, { owner: "OPPONENT" });
      const playerTrap = makeCard(
        { type: "TRAP" },
        { owner: "PLAYER", x: 100, y: 200 },
      );

      const responsePromise = effectManager.selectResponseActivationSource();
      expect(effectManager.isSelectingResponse).toBe(true);

      // Invalid cards emit warning
      await effectManager.handleGlobalClick(normalMonster);
      await effectManager.handleGlobalClick(enemyTrap);
      expect(noticeSpy).toHaveBeenCalledTimes(2);

      // Valid player trap requests card menu
      await effectManager.handleGlobalClick(playerTrap);
      expect(menuSpy).toHaveBeenCalledWith({
        card: playerTrap,
        x: 100,
        y: 200,
      });

      // Finalize via ACTION_FINALIZED event
      EventBus.emit(GameEvent.ACTION_FINALIZED, { card: playerTrap });
      await expect(responsePromise).resolves.toBe(playerTrap);
      expect(effectManager.isSelectingResponse).toBe(false);

      // Cancel response explicitly
      const secondPromise = effectManager.selectResponseActivationSource();
      effectManager.cancelResponseAction();
      await expect(secondPromise).resolves.toBeNull();
      expect(cancelSpy).toHaveBeenCalledWith({
        source: null,
        type: "RESPONSE",
      });

      // Phase change also cleans up pending response
      const thirdPromise = effectManager.selectResponseActivationSource();
      EventBus.emit(GameEvent.PHASE_CHANGED, {
        newPhase: "MAIN",
        activePlayer: "PLAYER",
      });
      await expect(thirdPromise).resolves.toBeNull();

      // Canceling when idle and FIELD_STATS_RESET event are safe no-ops
      effectManager.cancelTargeting();
      effectManager.cancelResponseAction();
      EventBus.emit(GameEvent.FIELD_STATS_RESET, { sides: ["PLAYER"] });

      // Global click ignored while a card is already selected for placement
      const targeting = effectManager.prepareTargeting(
        { type: "DESTROY", targetSide: "OPPONENT", targetType: "MONSTER" },
        playerTrap,
      );
      context.selectedCard = playerTrap;
      await effectManager.handleGlobalClick(normalMonster);
      expect(effectManager.isSelectingTarget).toBe(true);
      context.selectedCard = null;
      effectManager.cancelTargeting();
      await targeting;
    });
  });
});
