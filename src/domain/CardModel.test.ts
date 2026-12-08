import { beforeEach, describe, expect, it } from "vitest";
import { CardModel } from "./CardModel";
import type { CardData } from "../types/CardTypes";

const createSampleMonster = (overrides: Partial<CardData> = {}): CardData => ({
  id: "IRON_SENTINEL",
  type: "MONSTER",
  manaCost: 2,
  atk: 40,
  def: 55,
  imageKey: "iron_sentinel",
  passive: ["TAUNT"],
  ...overrides,
});

describe("CardModel", () => {
  let baseInput: CardData;
  let model: CardModel;

  beforeEach(() => {
    baseInput = createSampleMonster();
    model = new CardModel(baseInput, "PLAYER", "PLAYER");
  });

  it("should initialize defaults and clone input CardData safely", () => {
    expect(model.location).toBe("DECK");
    expect(model.owner).toBe("PLAYER");
    expect(model.originalOwner).toBe("PLAYER");
    expect(model.setTurn).toBe(-1);
    expect(model.hasAttacked).toBe(false);
    expect(model.hasActivatedEffect).toBe(false);
    expect(model.hasChangedPosition).toBe(false);
    expect(model.isFaceDown).toBe(false);
    expect(model.isAtkMode).toBe(true);
    expect(model.isDefMode).toBe(false);
    expect(model.getType()).toBe("MONSTER");
    expect(model.getCardData()).not.toBe(baseInput);
    expect(model.getBaseData()).not.toBe(baseInput);
  });

  it("should manage mode, face visibility, ownership, and location with setTurn", () => {
    model.setMode("DEF");
    expect(model.isDefMode).toBe(true);
    expect(model.isAtkMode).toBe(false);

    model.setFaceDown();
    expect(model.isFaceDown).toBe(true);
    model.setFaceUp();
    expect(model.isFaceDown).toBe(false);

    model.setOwner("OPPONENT");
    expect(model.owner).toBe("OPPONENT");
    expect(model.originalOwner).toBe("PLAYER");

    model.setLocation("HAND", 2);
    expect(model.location).toBe("HAND");
    expect(model.setTurn).toBe(-1);

    model.setLocation("FIELD", 3);
    expect(model.location).toBe("FIELD");
    expect(model.setTurn).toBe(3);
  });

  it("should update stats with buff/nerf metadata without mutating baseData or original input", () => {
    const buff = model.updateStat(55, "atk");
    expect(buff).toEqual({
      newValue: 55,
      baseValue: 40,
      isBuff: true,
      isNerf: false,
    });
    expect(model.getCardData().atk).toBe(55);
    expect(model.getBaseData().atk).toBe(40);
    expect(baseInput.atk).toBe(40);

    const nerf = model.updateStat(35, "def");
    expect(nerf).toEqual({
      newValue: 35,
      baseValue: 55,
      isBuff: false,
      isNerf: true,
    });
    expect(model.getCardData().def).toBe(35);

    const neutral = model.updateStat(40, "atk");
    expect(neutral.isBuff).toBe(false);
    expect(neutral.isNerf).toBe(false);
  });

  it("should reset modified stats back to baseData", () => {
    model.updateStat(99, "atk");
    model.updateStat(10, "def");

    model.resetStats();

    expect(model.getCardData().atk).toBe(40);
    expect(model.getCardData().def).toBe(55);
  });

  it("should check passives and support replacing card data via updateData", () => {
    expect(model.hasPassive("TAUNT")).toBe(true);
    expect(model.hasPassive("PIERCING")).toBe(false);

    const spellData: CardData = {
      id: "FIRE_BALL",
      type: "SPELL",
      manaCost: 2,
      imageKey: "",
    };
    model.updateData(spellData);

    expect(model.getType()).toBe("SPELL");
    expect(model.getCardData().id).toBe("FIRE_BALL");
    expect(model.hasPassive("TAUNT")).toBe(false);
  });
});
