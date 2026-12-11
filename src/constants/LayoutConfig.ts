export const LAYOUT_CONFIG = {
  SCREEN: {
    WIDTH: 1280,
    HEIGHT: 720,
    CENTER_X: 640,
    CENTER_Y: 360,
    MAX_WIDTH: 2560,
    MAX_HEIGHT: 1440,
  },
  MENU: {
    TITLE_Y: 150,
    SUBTITLE_Y: 260,
    DIFF_BUTTONS: {
      Y: 360,
      SPACING: 180,
      WIDTH: 150,
      HEIGHT: 70,
    },
    ACTIONS: {
      START_Y: 520,
      GUIDE_Y: 590,
    },
    LANG_PICKER: {
      PT_X: 1150,
      EN_X: 1210,
      Y: 50,
    },
    FULLSCREEN_BUTTON: {
      X: 58,
      Y: 61,
      WIDTH: 44,
      HEIGHT: 38,
    },
  },
  NAME_INPUT: {
    TITLE_Y: 200,
    DOM_Y: 350,
    CONFIRM_Y: 480,
    BACK_Y: 560,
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
  MODAL: {
    DEFAULT_WIDTH: 800,
    DEFAULT_HEIGHT: 550,
    GUIDE: {
      TITLE_Y: 160,
      CONTENT_Y: 360,
      CLOSE_Y: 580,
    },
    DETAIL: {
      WIDTH: 800,
      HEIGHT: 500,
      CARD_X_OFFSET: 200,
      TEXT_X_OFFSET: 380,
      TEXT_START_Y: 60,
    },
    LIST: {
      WIDTH: 800,
      HEIGHT: 600,
      GRID_WIDTH: 500,
      DETAIL_WIDTH: 300,
      COLS: 4,
      CELL_HEIGHT: 125,
      TEXT_Y_START: 380,
    },
  },
};
