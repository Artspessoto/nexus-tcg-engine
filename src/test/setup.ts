import { vi } from "vitest";

vi.mock("phaser", () => {
  return {
    default: {
      Math: {
        Between: vi.fn((min: number, _max: number) => min),
      },
      Utils: {
        String: {
          UUID: vi.fn(() => "mocked-uuid-1234"),
        },
      },
      GameObjects: {
        GameObject: class {},
        Sprite: class {},
        Zone: class {},
        Container: class {},
        Graphics: class {},
        Text: class {},
        Image: class {},
      },
      Scene: class {
        add = {
          zone: vi.fn(),
          graphics: vi.fn(),
          container: vi.fn(),
          text: vi.fn(),
          image: vi.fn(),
        };
      },
    },
  };
});
