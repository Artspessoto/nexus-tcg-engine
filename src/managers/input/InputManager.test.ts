/* eslint-disable @typescript-eslint/no-unsafe-function-type */
import { describe, it, expect, beforeEach, vi } from "vitest";
import { InputManager } from "./InputManager";
import type { IBattleContext } from "../../interfaces/IBattleContext";
import { createMockBattleContext, createMockCard } from "../../test/Mocks";

describe("InputManager", () => {
  let context: IBattleContext;
  let manager: InputManager;

  const createMockPointer = (
    isRightClick = false,
    x = 0,
    y = 0,
    wasTouch = false,
  ) =>
    ({
      x,
      y,
      wasTouch,
      rightButtonDown: vi.fn().mockReturnValue(isRightClick),
    }) as unknown as Phaser.Input.Pointer;

  beforeEach(() => {
    context = createMockBattleContext();
    const keyboardOnMock = vi.fn();

    context.engine.input = {
      on: vi.fn(),
      keyboard: {
        on: keyboardOnMock,
      },
      setDraggable: vi.fn(),
      setDragState: vi.fn(),
    } as unknown as Phaser.Input.InputPlugin;

    manager = new InputManager(context);
  });

  describe("setupGlobalInputs", () => {
    it("should register pointerdown listener", () => {
      manager.setupGlobalInputs();

      expect(context.engine.input.on).toHaveBeenCalledWith(
        "pointerdown",
        expect.any(Function),
      );
    });

    it("should handle click on empty space and reset UI", () => {
      manager.setupGlobalInputs();
      const input = context.engine.input!;
      const onMock = input.on as unknown as ReturnType<typeof vi.fn>;

      const callback = onMock.mock.calls[0][1] as (
        pointer: Phaser.Input.Pointer,
        currentlyOver: Phaser.GameObjects.GameObject[],
      ) => void;

      callback(createMockPointer(false, 100, 200), []);

      expect(context.cancelPlacement).toHaveBeenCalled();
      expect(context.clearAllMenus).toHaveBeenCalled();
      expect(context.getHand).toHaveBeenCalledWith("PLAYER");
    });

    it("should cancel effect targeting when clicking empty space", () => {
      context.effects.isSelectingTarget = true;

      manager.setupGlobalInputs();
      const input = context.engine.input!;
      const onMock = input.on as unknown as ReturnType<typeof vi.fn>;

      const callback = onMock.mock.calls[0][1] as (
        pointer: Phaser.Input.Pointer,
        currentlyOver: Phaser.GameObjects.GameObject[],
      ) => void;

      callback(createMockPointer(false), []);

      expect(context.effects.cancelTargeting).toHaveBeenCalled();
    });

    it("should cancel combat target during battle phase", () => {
      context.currentPhase = "BATTLE";

      manager.setupGlobalInputs();
      const input = context.engine.input!;
      const onMock = input.on as unknown as ReturnType<typeof vi.fn>;

      const callback = onMock.mock.calls[0][1] as (
        pointer: Phaser.Input.Pointer,
        currentlyOver: Phaser.GameObjects.GameObject[],
      ) => void;

      callback(createMockPointer(false), []);

      expect(context.combat.cancelTarget).toHaveBeenCalled();
    });

    it("should cancel response action when right clicking", () => {
      context.effects.isSelectingResponse = true;

      manager.setupGlobalInputs();
      const input = context.engine.input!;
      const onMock = input.on as unknown as ReturnType<typeof vi.fn>;

      const callback = onMock.mock.calls[0][1] as (
        pointer: Phaser.Input.Pointer,
        currentlyOver: Phaser.GameObjects.GameObject[],
      ) => void;

      callback(createMockPointer(true), []);

      expect(context.effects.cancelResponseAction).toHaveBeenCalled();
    });

    it("should cancel response action when tapping empty space (mobile/touch)", () => {
      context.effects.isSelectingResponse = true;

      manager.setupGlobalInputs();
      const input = context.engine.input!;
      const onMock = input.on as unknown as ReturnType<typeof vi.fn>;

      const callback = onMock.mock.calls[0][1] as (
        pointer: Phaser.Input.Pointer,
        currentlyOver: Phaser.GameObjects.GameObject[],
      ) => void;

      callback(createMockPointer(false), []);

      expect(context.effects.cancelResponseAction).toHaveBeenCalled();
      expect(context.clearAllMenus).toHaveBeenCalled();
    });

    it("should do nothing if selection is locked", () => {
      context.effects.isSelectingTarget = true;
      context.selectedCard = createMockCard();

      manager.setupGlobalInputs();
      const input = context.engine.input!;
      const onMock = input.on as unknown as ReturnType<typeof vi.fn>;

      const callback = onMock.mock.calls[0][1] as (
        pointer: Phaser.Input.Pointer,
        currentlyOver: Phaser.GameObjects.GameObject[],
      ) => void;

      callback(createMockPointer(false), []);

      expect(context.cancelPlacement).not.toHaveBeenCalled();
    });

    it("should handle SPACE key press", () => {
      manager.setupGlobalInputs();
      const keyboard = context.engine.input.keyboard!;
      const onMock = keyboard.on as unknown as ReturnType<typeof vi.fn>;

      const calls = onMock.mock.calls;
      const spaceHandler = calls.find(
        ([event]) => event === "keydown-SPACE",
      )?.[1];

      spaceHandler?.();

      expect(context.handlePlayerCard).toHaveBeenCalled();
    });

    it("should handle ESC key press", () => {
      manager.setupGlobalInputs();
      const keyboard = context.engine.input.keyboard!;
      const onMock = keyboard.on as unknown as ReturnType<typeof vi.fn>;

      const calls = onMock.mock.calls;
      const escHandler = calls.find(([event]) => event === "keydown-ESC")?.[1];

      escHandler?.();

      expect(context.cancelPlacement).toHaveBeenCalled();
    });

    it("should cancel combat on ESC during battle phase", () => {
      context.currentPhase = "BATTLE";

      manager.setupGlobalInputs();
      const keyboard = context.engine.input.keyboard!;
      const onMock = keyboard.on as unknown as ReturnType<typeof vi.fn>;

      const calls = onMock.mock.calls;
      const escHandler = calls.find(([event]) => event === "keydown-ESC")?.[1];

      escHandler?.();

      expect(context.combat.cancelTarget).toHaveBeenCalled();
    });
  });

  describe("setupCardInteractions", () => {
    it("should make card interactive and draggable", () => {
      const card = createMockCard();

      manager.setupCardInteractions(card);

      expect(card.setInteractive).toHaveBeenCalledWith({ draggable: true });
      expect(context.engine.input.setDraggable).toHaveBeenCalledWith(card);
    });

    it("should register hover events", () => {
      const card = createMockCard();

      manager.setupCardInteractions(card);

      expect(card.on).toHaveBeenCalledWith("pointerover", expect.any(Function));
      expect(card.on).toHaveBeenCalledWith("pointerout", expect.any(Function));
    });

    it("should NOT reset card on pointerout if dragging", () => {
      const card = createMockCard();
      context.gameState.setDragging(true);

      const events: Record<string, Function> = {};

      card.on = vi.fn().mockImplementation(function (
        this: unknown,
        event: string,
        cb: Function,
      ) {
        events[event] = cb;
        return this;
      });

      manager.setupCardInteractions(card);

      events["pointerout"]();

      expect(context.tweens.add).not.toHaveBeenCalled();
    });
  });

  describe("setupDragEvents", () => {
    it("should block dragstart if not in MAIN phase", () => {
      const card = createMockCard();
      context.currentPhase = "BATTLE";

      const events: Record<string, Function> = {};

      card.on = vi.fn().mockImplementation(function (
        this: unknown,
        event: string,
        cb: Function,
      ) {
        events[event] = cb;
        return this;
      });

      manager.setupDragEvents(card);

      events["dragstart"](createMockPointer());

      expect(context.engine.input.setDragState).toHaveBeenCalled();
    });

    it("should block dragstart if selection is locked", () => {
      const card = createMockCard();

      context.effects.isSelectingTarget = true;
      context.selectedCard = createMockCard();

      const events: Record<string, Function> = {};

      card.on = vi.fn().mockImplementation(function (
        this: unknown,
        event: string,
        cb: Function,
      ) {
        events[event] = cb;
        return this;
      });

      manager.setupDragEvents(card);

      events["dragstart"](createMockPointer());

      expect(context.engine.input.setDragState).toHaveBeenCalled();
    });

    it("should start dragging correctly", () => {
      const card = createMockCard();

      const events: Record<string, Function> = {};

      card.on = vi.fn().mockImplementation(function (
        this: unknown,
        event: string,
        cb: Function,
      ) {
        events[event] = cb;
        return this;
      });

      manager.setupDragEvents(card);

      events["dragstart"](createMockPointer());

      expect(context.gameState.setDragging).toHaveBeenCalledWith(true);
      expect(context.tweens.killTweensOf).toHaveBeenCalled();
    });

    it("should update position on drag", () => {
      const card = createMockCard();

      const events: Record<string, Function> = {};

      card.on = vi.fn().mockImplementation(function (
        this: unknown,
        event: string,
        cb: Function,
      ) {
        events[event] = cb;
        return this;
      });

      manager.setupDragEvents(card);

      events["drag"](createMockPointer(), 50, 60);

      expect(card.setPosition).toHaveBeenCalledWith(50, 60);
    });

    it("should reset dragging on dragend", () => {
      const card = createMockCard();

      const events: Record<string, Function> = {};

      card.on = vi.fn().mockImplementation(function (
        this: unknown,
        event: string,
        cb: Function,
      ) {
        events[event] = cb;
        return this;
      });

      manager.setupDragEvents(card);

      events["dragend"](createMockPointer(), 265, 182, false);

      expect(context.gameState.setDragging).toHaveBeenCalledWith(false);
    });

    it("should NOT handle drop if selection is locked", () => {
      const card = createMockCard();

      context.effects.isSelectingTarget = true;
      context.selectedCard = createMockCard();

      const events: Record<string, Function> = {};

      card.on = vi.fn().mockImplementation(function (
        this: unknown,
        event: string,
        cb: Function,
      ) {
        events[event] = cb;
        return this;
      });

      manager.setupDragEvents(card);

      const zone = {} as Phaser.GameObjects.Zone;

      events["drop"](createMockPointer(), zone);

      expect(context.handleCardDrop).not.toHaveBeenCalled();
    });

    it("should reorganize hand if not dropped", () => {
      const card = createMockCard();

      const events: Record<string, Function> = {};

      card.on = vi.fn().mockImplementation(function (
        this: unknown,
        event: string,
        cb: Function,
      ) {
        events[event] = cb;
        return this;
      });

      manager.setupDragEvents(card);

      events["dragend"](createMockPointer(), 265, 182, false);

      expect(context.getHand("PLAYER").reorganizeHand).toHaveBeenCalled();
    });

    it("should NOT reorganize hand on dragend if dropped on a zone", () => {
      const card = createMockCard();

      const events: Record<string, Function> = {};

      card.on = vi.fn().mockImplementation(function (
        this: unknown,
        event: string,
        cb: Function,
      ) {
        events[event] = cb;
        return this;
      });

      manager.setupDragEvents(card);

      events["dragend"](createMockPointer(), 265, 182, true);

      expect(context.getHand("PLAYER").reorganizeHand).not.toHaveBeenCalled();
    });

    it("should handle drop event", () => {
      const card = createMockCard();

      const events: Record<string, Function> = {};

      card.on = vi.fn().mockImplementation(function (
        this: unknown,
        event: string,
        cb: Function,
      ) {
        events[event] = cb;
        return this;
      });

      manager.setupDragEvents(card);

      const zone = {} as Phaser.GameObjects.Zone;

      events["drop"](createMockPointer(), zone);

      expect(context.handleCardDrop).toHaveBeenCalledWith(zone, card);
    });
  });

  describe("isSelectionLocked", () => {
    it("should return true when selecting target and has selected card", () => {
      context.effects.isSelectingTarget = true;
      context.selectedCard = createMockCard();

      expect(manager.isSelectionLocked()).toBe(true);
    });

    it("should return false when not selecting target", () => {
      context.effects.isSelectingTarget = false;
      context.selectedCard = createMockCard();

      expect(manager.isSelectionLocked()).toBe(false);
    });
  });

  describe("hover behavior", () => {
    it("should block hover when dragging", () => {
      const card = createMockCard();
      context.gameState.setDragging(true);

      const events: Record<string, Function> = {};

      card.on = vi.fn().mockImplementation(function (
        this: unknown,
        event: string,
        cb: Function,
      ) {
        events[event] = cb;
        return this;
      });

      manager.setupCardInteractions(card);

      events["pointerover"]();

      expect(context.tweens.add).not.toHaveBeenCalled();
    });

    it("should block hover when selection is locked", () => {
      const card = createMockCard();

      context.effects.isSelectingTarget = true;
      context.selectedCard = createMockCard();

      const events: Record<string, Function> = {};

      card.on = vi.fn().mockImplementation(function (
        this: unknown,
        event: string,
        cb: Function,
      ) {
        events[event] = cb;
        return this;
      });

      manager.setupCardInteractions(card);

      events["pointerover"]();

      expect(context.tweens.add).not.toHaveBeenCalled();
    });

    it("should execute hover normally", () => {
      const card = createMockCard();

      const events: Record<string, Function> = {};

      card.on = vi.fn().mockImplementation(function (
        this: unknown,
        event: string,
        cb: Function,
      ) {
        events[event] = cb;
        return this;
      });

      manager.setupCardInteractions(card);

      events["pointerover"]();

      expect(context.tweens.add).toHaveBeenCalled();
      expect(card.setDepth).toHaveBeenCalledWith(200);
    });

    it("should block hover, space draw, and pointer clicks once gameOver is active", () => {
      context.gameState.setGameOver(true);
      expect(manager.isSelectionLocked()).toBe(true);

      const card = createMockCard();
      const events: Record<string, Function> = {};
      card.on = vi.fn().mockImplementation(function (
        this: unknown,
        event: string,
        cb: Function,
      ) {
        events[event] = cb;
        return this;
      });

      manager.setupCardInteractions(card);
      events["pointerover"]();
      expect(context.tweens.add).not.toHaveBeenCalled();

      manager.setupGlobalInputs();
      const input = context.engine.input!;
      const pointerDownCb = (input.on as unknown as ReturnType<typeof vi.fn>)
        .mock.calls[0][1] as (
        p: Phaser.Input.Pointer,
        over: Phaser.GameObjects.GameObject[],
      ) => void;
      pointerDownCb(createMockPointer(false), []);
      expect(context.cancelPlacement).not.toHaveBeenCalled();

      const keyCalls = (
        input.keyboard!.on as unknown as ReturnType<typeof vi.fn>
      ).mock.calls;
      const spaceCb = keyCalls.find((c) => c[0] === "keydown-SPACE")?.[1] as
        | (() => void)
        | undefined;
      spaceCb?.();
      expect(context.handlePlayerCard).not.toHaveBeenCalled();
    });
  });

  describe("touch focus behavior", () => {
    const bindCardEvents = (card: ReturnType<typeof createMockCard>) => {
      const events: Record<string, Function> = {};
      card.on = vi.fn().mockImplementation(function (
        this: unknown,
        event: string,
        cb: Function,
      ) {
        events[event] = cb;
        return this;
      });
      manager.setupCardInteractions(card);
      return events;
    };

    it("should ignore pointerover and pointerout when input is touch", () => {
      const card = createMockCard();
      const events = bindCardEvents(card);
      const touchPointer = createMockPointer(false, 0, 0, true);

      events["pointerover"](touchPointer);
      events["pointerout"](touchPointer);

      expect(context.tweens.add).not.toHaveBeenCalled();
    });

    it("should focus card on touch pointerdown and stay focused on pointerout", () => {
      const card = createMockCard();
      const events = bindCardEvents(card);
      const touchPointer = createMockPointer(false, 0, 0, true);

      events["pointerdown"](touchPointer);
      expect(context.tweens.add).toHaveBeenCalledTimes(1);
      expect(card.setDepth).toHaveBeenCalledWith(200);

      // Releasing finger emits pointerout in Phaser — card should remain focused
      events["pointerout"](touchPointer);
      expect(context.tweens.add).toHaveBeenCalledTimes(1);
    });

    it("should unfocus previous card when tapping another card", () => {
      const cardA = createMockCard();
      const cardB = createMockCard();
      const eventsA = bindCardEvents(cardA);
      const eventsB = bindCardEvents(cardB);
      const touchPointer = createMockPointer(false, 0, 0, true);

      eventsA["pointerdown"](touchPointer);
      eventsB["pointerdown"](touchPointer);

      // 1) hover cardA, 2) out cardA, 3) hover cardB
      expect(context.tweens.add).toHaveBeenCalledTimes(3);
      expect(context.getHand("PLAYER").reorganizeHand).toHaveBeenCalledTimes(1);
    });

    it("should unfocus touched card when tapping outside it", () => {
      manager.setupGlobalInputs();
      const card = createMockCard();
      const events = bindCardEvents(card);
      const touchPointer = createMockPointer(false, 0, 0, true);

      events["pointerdown"](touchPointer);

      const input = context.engine.input!;
      const globalPointerDown = (
        input.on as unknown as ReturnType<typeof vi.fn>
      ).mock.calls[0][1] as (
        p: Phaser.Input.Pointer,
        over: Phaser.GameObjects.GameObject[],
      ) => void;

      // Tapping on the same focused card keeps focus
      globalPointerDown(touchPointer, [card]);
      expect(context.tweens.add).toHaveBeenCalledTimes(1);

      // Tapping elsewhere clears touch focus
      globalPointerDown(touchPointer, []);
      expect(context.tweens.add).toHaveBeenCalledTimes(2);
    });

    it("should clear touch focus reference when starting a drag on the focused card", () => {
      manager.setupGlobalInputs();
      const card = createMockCard();
      const events = bindCardEvents(card);
      const touchPointer = createMockPointer(false, 0, 0, true);

      events["pointerdown"](touchPointer);
      events["dragstart"](touchPointer);

      const input = context.engine.input!;
      const globalPointerDown = (
        input.on as unknown as ReturnType<typeof vi.fn>
      ).mock.calls[0][1] as (
        p: Phaser.Input.Pointer,
        over: Phaser.GameObjects.GameObject[],
      ) => void;

      const tweenCallsBefore = (
        context.tweens.add as unknown as ReturnType<typeof vi.fn>
      ).mock.calls.length;
      globalPointerDown(touchPointer, []);

      // Should not fire handleCardOut after dragstart already took over
      expect(context.tweens.add).toHaveBeenCalledTimes(tweenCallsBefore);
    });

    it("should block touch focus when hover is blocked (e.g. gameOver)", () => {
      context.gameState.setGameOver(true);
      const card = createMockCard();
      const events = bindCardEvents(card);
      const touchPointer = createMockPointer(false, 0, 0, true);

      events["pointerdown"](touchPointer);

      expect(context.tweens.add).not.toHaveBeenCalled();
    });
  });
});