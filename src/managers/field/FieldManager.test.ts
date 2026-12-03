import { describe, it, expect, vi, beforeEach } from "vitest";
import { FieldManager } from "./FieldManager";
import type { IBattleContext } from "../../interfaces/IBattleContext";
import type { Card } from "../../objects/Card";
import {
  createMockBattleContext,
  createMockCard,
  createMockGameObject,
} from "../../test/Mocks";
import { EventBus } from "../../events/EventBus";
import { GameEvent } from "../../events/GameEvents";

describe("FieldManager", () => {
  let fieldManager: FieldManager;
  let mockContext: IBattleContext;

  beforeEach(() => {
    vi.clearAllMocks();
    mockContext = createMockBattleContext();
    fieldManager = new FieldManager(mockContext);
  });

  it("setupFieldZones creates zones for both sides", () => {
    fieldManager.setupFieldZones();
    expect(mockContext.add.zone).toHaveBeenCalled();
  });

  it("getFirstAvailableSlot returns first available slot", () => {
    fieldManager.monsterSlots.PLAYER = [null, createMockCard(), null];

    const slot = fieldManager.getFirstAvailableSlot("PLAYER", "MONSTER");

    expect(slot).toBeTruthy();
    expect(slot?.index).toBe(0);
  });

  it("getFirstAvailableSlot returns null if no slot is available", () => {
    fieldManager.monsterSlots.PLAYER = [
      createMockCard(),
      createMockCard(),
      createMockCard(),
    ];

    const slot = fieldManager.getFirstAvailableSlot("PLAYER", "MONSTER");

    expect(slot).toBeNull();
  });

  it("occupySlot fills the correct slot", () => {
    const card = createMockCard();

    fieldManager.occupySlot("PLAYER", "MONSTER", 1, card);
    expect(fieldManager.monsterSlots.PLAYER[1]).toBe(card);

    fieldManager.occupySlot("PLAYER", "SPELL", 2, card);
    expect(fieldManager.spellSlots.PLAYER[2]).toBe(card);
  });

  it("releaseSlot frees the correct slot", () => {
    const card = createMockCard();

    fieldManager.monsterSlots.PLAYER[1] = card;
    fieldManager.releaseSlot(card, "PLAYER");

    expect(fieldManager.monsterSlots.PLAYER[1]).toBeNull();
  });

  it("getValidSlotToPlay returns valid for compatible card and available slot", () => {
    const card = createMockCard();

    const result = fieldManager.getValidSlotToPlay(card, "PLAYER", "MONSTER");

    expect(result.valid).toBe(true);
    expect(result.slot).toBeDefined();
  });

  it("getValidSlotToPlay returns invalid for incompatible type", () => {
    const card = createMockCard({
      getType: vi.fn().mockReturnValue("SPELL"),
    });

    const result = fieldManager.getValidSlotToPlay(card, "PLAYER", "MONSTER");

    expect(result.valid).toBe(false);
  });

  it("getValidSlotToPlay returns invalid when mana is insufficient", () => {
    const card = createMockCard({
      getCardData: vi.fn().mockReturnValue({ manaCost: 20 }),
    });

    const result = fieldManager.getValidSlotToPlay(card, "PLAYER", "MONSTER");

    expect(result.valid).toBe(false);
    expect(result.reason).toBe("MANA");
  });

  it("getValidSlotToPlay returns invalid when phase is not MAIN", () => {
    mockContext.currentPhase = "BATTLE";

    const card = createMockCard();

    const result = fieldManager.getValidSlotToPlay(card, "PLAYER", "MONSTER");

    expect(result.valid).toBe(false);
  });

  it("validatePlay blocks play on opponent zone", () => {
    const card = createMockCard();

    const zone = {
      ...createMockGameObject(),
      getData: (key: string) => (key === "side" ? "OPPONENT" : "MONSTER"),
    };

    const result = fieldManager.validatePlay(
      card,
      zone as unknown as Phaser.GameObjects.Zone,
    );

    expect(result.valid).toBe(false);
  });

  it("validatePlay returns mana error", () => {
    const card = createMockCard({
      getCardData: vi.fn().mockReturnValue({ manaCost: 20 }),
    });

    const zone = {
      ...createMockGameObject(),
      getData: (key: string) => (key === "side" ? "PLAYER" : "MONSTER"),
    };

    const result = fieldManager.validatePlay(
      card,
      zone as unknown as Phaser.GameObjects.Zone,
    );

    expect(result.valid).toBe(false);
    expect(result.reason).toBe("MANA");
  });

  it("validatePlay returns slot occupied error", () => {
    fieldManager.monsterSlots.PLAYER = [
      createMockCard(),
      createMockCard(),
      createMockCard(),
    ];

    const card = createMockCard();

    const zone = {
      ...createMockGameObject(),
      getData: (key: string) => (key === "side" ? "PLAYER" : "MONSTER"),
    };

    const result = fieldManager.validatePlay(
      card,
      zone as unknown as Phaser.GameObjects.Zone,
    );

    expect(result.valid).toBe(false);
    expect(result.reason).toBe("SLOT");
  });

  it("playCardToZone triggers animation and sets location", () => {
    const card = createMockCard();

    fieldManager.playCardToZone(card, 100, 100, "ATK");

    expect(mockContext.cameras.main.shake).toHaveBeenCalled();
    expect(card.setLocation).toHaveBeenCalledWith("FIELD", 1);
  });

  it("previewPlacement triggers preview animation", () => {
    const card = createMockCard();

    fieldManager.previewPlacement(card, 50, 50);

    expect(card.setDepth).toHaveBeenCalled();
    expect(mockContext.tweens.add).toHaveBeenCalled();
  });

  it("moveToGraveyard moves card and triggers animation", () => {
    const card = createMockCard();

    fieldManager.moveToGraveyard(card);

    expect(fieldManager.graveyardSlot.PLAYER[0]).toBe(card);
    expect(card.setLocation).toHaveBeenCalledWith("GRAVEYARD");
    expect(card.resetStats).toHaveBeenCalled();
    expect(card.setDepth).toHaveBeenCalled();
  });

  it("setupFieldInteractions emits FIELD_CARD_CLICKED event on pointerdown", () => {
    const card = createMockCard();

    const emitSpy = vi.spyOn(EventBus, "emit");

    fieldManager["setupFieldInteractions"](card as Card);

    const onMock = card.on as ReturnType<typeof vi.fn> & {
      mock?: { calls: Array<[string, (...args: unknown[]) => void]> };
    };

    const call = onMock.mock?.calls.find(
      (call: [string, (...args: unknown[]) => void]) =>
        call[0] === "pointerdown",
    );

    expect(call).toBeTruthy();

    if (call) {
      const clickHandler = call[1];
      clickHandler();

      expect(emitSpy).toHaveBeenCalledWith(GameEvent.FIELD_CARD_CLICKED, {
        card,
      });
    }

    emitSpy.mockRestore();
  });

  it("resetFieldFlags resets all monster flags", () => {
    const card = createMockCard({
      hasAttacked: true,
      hasChangedPosition: true,
      setAlpha: vi.fn(),
    });

    fieldManager.monsterSlots.PLAYER[0] = card;

    fieldManager.resetFieldFlags();

    expect(card.hasAttacked).toBe(false);
    expect(card.hasChangedPosition).toBe(false);
    expect(card.setAlpha).toHaveBeenCalledWith(1);
  });

  describe("Event Listeners & Turn Transitions", () => {
    it("should call resetFieldFlags on CHANGE_TURN phase event", () => {
      const resetSpy = vi.spyOn(fieldManager, "resetFieldFlags");

      EventBus.emit(GameEvent.PHASE_CHANGED, {
        newPhase: "CHANGE_TURN",
        activePlayer: "PLAYER",
      });

      expect(resetSpy).toHaveBeenCalled();
    });

    it("should not call resetFieldFlags on other phases", () => {
      const resetSpy = vi.spyOn(fieldManager, "resetFieldFlags");

      EventBus.emit(GameEvent.PHASE_CHANGED, {
        newPhase: "MAIN",
        activePlayer: "PLAYER",
      });

      expect(resetSpy).not.toHaveBeenCalled();
    });
  });

  describe("releaseSlot from Graveyard", () => {
    it("should remove card from graveyard if not present in field slots", () => {
      const card = createMockCard();
      const emitSpy = vi.spyOn(EventBus, "emit");

      // Coloca a carta diretamente no cemitério do jogador
      fieldManager.graveyardSlot.PLAYER = [card];

      fieldManager.releaseSlot(card, "PLAYER");

      expect(fieldManager.graveyardSlot.PLAYER).toHaveLength(0);
      expect(emitSpy).toHaveBeenCalledWith(
        GameEvent.CARD_REMOVED_FROM_GRAVEYARD,
        { card, side: "PLAYER" },
      );
    });
  });

  describe("playCardToZone placements", () => {
    it("should set card face down when played in DEF mode", async () => {
      const card = createMockCard({
        getType: vi.fn().mockReturnValue("EFFECT_MONSTER"),
      });

      await fieldManager.playCardToZone(card, 100, 100, "DEF");

      expect(card.setFaceDown).toHaveBeenCalled();
    });

    it("should set card face down when played in SET mode", async () => {
      const card = createMockCard({
        getType: vi.fn().mockReturnValue("SPELL"),
      });

      await fieldManager.playCardToZone(card, 100, 100, "SET");

      expect(card.setFaceDown).toHaveBeenCalled();
    });
  });

  describe("moveToGraveyard with existing cards", () => {
    it("should deactivate previous top card in graveyard", () => {
      const firstCard = createMockCard({ active: true });
      const secondCard = createMockCard({ active: true });

      // Adiciona a primeira carta
      fieldManager.moveToGraveyard(firstCard);
      expect(firstCard.active).toBe(true);

      // Ao adicionar a segunda carta, a primeira deve ser desativada
      fieldManager.moveToGraveyard(secondCard);
      expect(firstCard.active).toBe(false);
      expect(secondCard.active).toBe(true);
      expect(fieldManager.graveyardSlot.PLAYER[0]).toBe(secondCard);
    });
  });

  describe("resetFieldFlags for both sides", () => {
    it("should reset flags and kill tweens for opponent monsters as well", () => {
      const opponentCard = createMockCard({
        hasAttacked: true,
        hasChangedPosition: true,
        setAlpha: vi.fn(),
      });

      fieldManager.monsterSlots.OPPONENT[0] = opponentCard;

      fieldManager.resetFieldFlags();

      expect(opponentCard.hasAttacked).toBe(false);
      expect(opponentCard.hasChangedPosition).toBe(false);
      expect(opponentCard.setAlpha).toHaveBeenCalledWith(1);
      expect(mockContext.tweens.killTweensOf).toHaveBeenCalledWith(
        opponentCard,
      );
      expect(mockContext.tweens.killTweensOf).toHaveBeenCalledWith(
        opponentCard.visualElements,
      );
    });
  });

  describe("slot highlights", () => {
    it("does not highlight slots when phase is not MAIN, activePlayer is OPPONENT, or mana is insufficient", () => {
      const card = createMockCard({
        getType: vi.fn().mockReturnValue("MONSTER"),
        getCardData: vi.fn().mockReturnValue({ manaCost: 2 }),
      });

      mockContext.currentPhase = "BATTLE";
      fieldManager.highlightValidSlots(card);
      expect(mockContext.add.graphics).not.toHaveBeenCalled();

      mockContext.currentPhase = "MAIN";
      Object.defineProperty(mockContext.gameState, "activePlayer", {
        value: "OPPONENT",
        configurable: true,
      });
      fieldManager.highlightValidSlots(card);
      expect(mockContext.add.graphics).not.toHaveBeenCalled();

      Object.defineProperty(mockContext.gameState, "activePlayer", {
        value: "PLAYER",
        configurable: true,
      });
      vi.mocked(mockContext.gameState.getMana).mockReturnValue(1);
      fieldManager.highlightValidSlots(card);
      expect(mockContext.add.graphics).not.toHaveBeenCalled();
    });

    it("highlights available monster, spell, and trap slots and clears them", () => {
      const monsterCard = createMockCard({
        getType: vi.fn().mockReturnValue("MONSTER"),
        getCardData: vi.fn().mockReturnValue({ manaCost: 1 }),
      });
      const spellCard = createMockCard({
        getType: vi.fn().mockReturnValue("SPELL"),
        getCardData: vi.fn().mockReturnValue({ manaCost: 1 }),
      });
      const trapCard = createMockCard({
        getType: vi.fn().mockReturnValue("TRAP"),
        getCardData: vi.fn().mockReturnValue({ manaCost: 1 }),
      });

      fieldManager.monsterSlots.PLAYER[0] = createMockCard();
      fieldManager.highlightValidSlots(monsterCard);
      expect(mockContext.add.graphics).toHaveBeenCalledTimes(1);
      expect(mockContext.tweens.add).toHaveBeenCalled();

      fieldManager.highlightValidSlots(spellCard);
      fieldManager.highlightValidSlots(trapCard);
      expect(mockContext.add.graphics).toHaveBeenCalledTimes(1);

      fieldManager.clearSlotHighlights();
    });

    it("does not start pulse tween when all matching slots are occupied", () => {
      fieldManager.monsterSlots.PLAYER = [
        createMockCard(),
        createMockCard(),
        createMockCard(),
      ];
      const monsterCard = createMockCard({
        getType: vi.fn().mockReturnValue("MONSTER"),
        getCardData: vi.fn().mockReturnValue({ manaCost: 1 }),
      });

      fieldManager.highlightValidSlots(monsterCard);

      expect(mockContext.tweens.add).not.toHaveBeenCalled();
    });
  });
});
