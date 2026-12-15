export const LAYOUT_CONFIG = {
  SCREEN: {
    WIDTH: 1280,
    HEIGHT: 720,
    CENTER_X: 640,
    CENTER_Y: 360,
    MAX_WIDTH: 2560,
    MAX_HEIGHT: 1440,
  },
  BATTLE: {
    PHASE_BUTTON: { x: 1120, y: 406, width: 200, height: 60 },
    PAUSE_BUTTON: { x: 1130, y: 30, width: 60, height: 40 },
    FULLSCREEN_BUTTON: { x: 1066, y: 30, width: 46, height: 40 },
    ACTIVATION_CENTER: { x: 640, y: 360 },
    OVERLAY_DEPTH: 20000,
  },
  GAME_STATE: {
    BASE_LP: 300,
    BASE_MANA: 5,
    BASE_DECK: 20
  },
  HAND: {
    PLAYER: { NORMAL_Y: 710, HIDDEN_Y: 850 },
    OPPONENT: { NORMAL_Y: 10, HIDDEN_Y: -150 },
    MAX_CARDS: 6,
    SPACING: 115,
  },
  DECK: {
    PLAYER: { x: 1122, y: 542 },
    OPPONENT: { x: 1122, y: 170 },
  },
  FIELD: {
    ZONE_SIZE: { W: 96, H: 132 },
    PLAYER: {
      MONSTER: [
        { x: 508, y: 450 },
        { x: 646, y: 450 },
        { x: 784, y: 450 },
      ],
      SPELL: [
        { x: 508, y: 604 },
        { x: 646, y: 604 },
        { x: 784, y: 604 },
      ],
      GRAVEYARD: { x: 110, y: 450 },
    },
    OPPONENT: {
      MONSTER: [
        { x: 508, y: 279 },
        { x: 646, y: 279 },
        { x: 784, y: 279 },
      ],
      SPELL: [
        { x: 508, y: 126 },
        { x: 646, y: 126 },
        { x: 784, y: 126 },
      ],
      GRAVEYARD: { x: 110, y: 278 },
    },
  },
  UI: {
    MANA: {
      PLAYER: { x: 1232, y: 650 },
      OPPONENT: { x: 1232, y: 73 },
    },
    LP_BAR: {
      WIDTH: 250,
      HEIGHT: 120,
      RADIUS: 12,
      X: 30,
      Y_PLAYER: 570,
      Y_OPPONENT: 30,
    },
  },
};
