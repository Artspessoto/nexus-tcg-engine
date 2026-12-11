import Phaser from "phaser";
import { EventBus } from "../events/EventBus";
import { GameEvent } from "../events/GameEvents";

//need to exists because phaser still calling scenes `this.scene.start("MenuScene")`
export class MenuScene extends Phaser.Scene {
  constructor() {
    super("MenuScene");
  }

  create() {
    EventBus.emit(GameEvent.RETURN_TO_MENU, {});
  }
}
