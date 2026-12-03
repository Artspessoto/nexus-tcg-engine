import { describe, it, expect } from "vitest";
import { parseCardDescription } from "./CardTextUtils";

describe("CardTextUtils", () => {
  it("returns empty fields for undefined or blank description", () => {
    expect(parseCardDescription(undefined, "MONSTER")).toEqual({
      lore: "",
      effectTrigger: "",
      effectBody: "",
    });
    expect(parseCardDescription("   ", "SPELL")).toEqual({
      lore: "",
      effectTrigger: "",
      effectBody: "",
    });
  });

  it("splits lore, trigger, and effect body for effect monsters", () => {
    const result = parseCardDescription(
      "Canaliza a graça dos salões eternos.\n\nTurno Seguinte: Reviva um monstro.",
      "EFFECT_MONSTER",
    );

    expect(result).toEqual({
      lore: "Canaliza a graça dos salões eternos.",
      effectTrigger: "Turno Seguinte",
      effectBody: "Reviva um monstro.",
    });
  });

  it("keeps full effect body when there is no short trigger prefix", () => {
    const longPrefix =
      "Este texto tem mais de vinte e oito caracteres antes: continua aqui.";
    const result = parseCardDescription(
      `História curta.\n\n${longPrefix}`,
      "EFFECT_MONSTER",
    );

    expect(result).toEqual({
      lore: "História curta.",
      effectTrigger: "",
      effectBody: longPrefix,
    });
  });

  it("treats single-block SPELL and TRAP text as effect without lore", () => {
    expect(
      parseCardDescription("Causa 30 de dano a todos os inimigos.", "SPELL"),
    ).toEqual({
      lore: "",
      effectTrigger: "",
      effectBody: "Causa 30 de dano a todos os inimigos.",
    });

    expect(
      parseCardDescription("Ao Atacar: Nega o ataque inimigo.", "TRAP"),
    ).toEqual({
      lore: "",
      effectTrigger: "Ao Atacar",
      effectBody: "Nega o ataque inimigo.",
    });
  });

  it("treats single-block normal MONSTER text as lore only", () => {
    expect(
      parseCardDescription("Um cavaleiro valente de madeira.", "MONSTER"),
    ).toEqual({
      lore: "Um cavaleiro valente de madeira.",
      effectTrigger: "",
      effectBody: "",
    });
  });
});
