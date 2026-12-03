import { vi } from "vitest";

vi.mock("phaser", () => {
  return {
    default: {
      Math: {
        Between: vi.fn((min: number, _max: number) => min),
        RadToDeg: vi.fn((rad: number) => (rad * 180) / Math.PI),
      },
      BlendModes: {
        ADD: 1,
      },
      Utils: {
        String: {
          UUID: vi.fn(() => "mocked-uuid-1234"),
        },
      },
      Display: {
        Color: {
          HexStringToColor: vi.fn((hex: string) => ({
            color: parseInt(hex.replace("#", ""), 16) || 0,
          })),
          IntegerToColor: vi.fn((color: number) => ({
            red: (color >> 16) & 0xff,
            green: (color >> 8) & 0xff,
            blue: color & 0xff,
          })),
          GetColor: vi.fn(
            (r: number, g: number, b: number) => (r << 16) | (g << 8) | b,
          ),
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
