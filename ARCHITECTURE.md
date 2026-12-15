# Architecture

## 1. Overview

This project goes beyond being a tactical card game. Its primary goal is to implement a **layered, modular architecture** focused on maintainability, testability, and clear separation of responsibilities across state management, combat orchestration, presentation, and AI decision-making.

## System Architecture Map

```mermaid
graph TD
    subgraph ReactUI["UI Shell & Overlays (React 19 + Tailwind CSS v4 + Radix/shadcn)"]
        APP["App (Screen State Machine)"]
        SCR["Screens (MainMenu, PlayerName, DeckPreview)"]
        PG["PhaserGame (Lazy Engine Wrapper)"]
        BO["BattleOverlays (PauseModal, CardDetailsModal, GraveyardModal)"]
        LC["LanguageContext / useLanguage"]
        AT["atlasLoader + AtlasSprite + ToonCard"]
        APP --> SCR
        APP --> PG
        PG --> BO
        SCR -.-> AT
        BO -.-> AT
    end

    subgraph Engine["Game Engine & Scenes (Lazy-Loaded Phaser 3)"]
        BOOT[BootScene]
        VS[VersusScene]
        TS["TutorialBoardScene & TutorialUIScene"]
        BS[BattleScene]
        PG -->|Dynamic import| BOOT
        BOOT --> VS
        VS --> BS
        BOOT --> TS
    end

    subgraph Core["Battle Context (IBattleContext — State & Managers)"]
        BS -->|Owns| GS[GameState]
        BS -->|Owns| PM[PhaseManager]
        BS -->|Owns| DM[DeckManager]
        BS -->|Owns| HM[HandManager]
        BS -->|Owns| FM[FieldManager]
        BS -->|Owns| IM[InputManager]
        BS -->|Owns| CM[CombatManager]
        BS -->|Owns| EM[EffectManager]
        BS -->|Owns| UI[UIManager]
        BS -->|Owns| BL[BattleLogManager]
        BS -->|Owns| AM[AIManager]
    end

    subgraph AI_Architecture["Brain (Modular AI)"]
        AM --> STR["BaseStrategy (Easy / Medium)"]
        STR -->|Builds| SNAP[FieldSnapshot]
        STR --> EVAL["BaseEvaluator (Easy / Medium)"]

        subgraph Scorers["Domain Scorers (Math)"]
            EVAL --> ACT[ActionScorer]
            EVAL --> RES[ResourceScorer]
            EVAL --> COM[CombatScorer]
        end
    end

    subgraph Utils["Static Analyzers"]
        AN["FieldAnalyzer & EffectAnalyzer"]
    end

    subgraph Global["Cross-Cutting (Pure TypeScript)"]
        EB{"TypedEventBus"}
        LM[LanguageManager]
    end

    %% Input and AI orchestration
    Player((Player)) -->|Interacts| APP
    Player -->|Plays board| IM
    IM -->|Delegates| BS
    BS -->|Triggers turn| AM
    CM -->|Requests combat response| AM

    %% i18n bridge
    LC <-->|Syncs| LM

    %% Analyzers used exclusively by AI layers
    STR -.-> AN
    EVAL -.-> AN
    ACT -.-> AN
    RES -.-> AN
    COM -.-> AN

    %% EventBus emissions
    BS -.->|Emits| EB
    TS -.->|Emits| EB
    HM -.->|Emits| EB
    FM -.->|Emits| EB
    CM -.->|Emits| EB
    EM -.->|Emits| EB
    UI -.->|Emits| EB
    BO -.->|GAME_RESUMED| EB

    %% EventBus subscriptions
    EB -.->|REACT_BRIDGE_EVENTS| PG
    EB -.->|REACT_BRIDGE_EVENTS| BO
    EB -.->|Notifies| BS
    EB -.->|Notifies| UI
    EB -.->|Notifies| PM
    EB -.->|Notifies| DM
    EB -.->|Notifies| HM
    EB -.->|Notifies| FM
    EB -.->|Notifies| CM
    EB -.->|Notifies| EM
    EB -.->|Notifies| BL
```

---

## 2. Layered Division

### Core Domain (`GameState` & `CardModel`)

Represented by `GameState` (`src/domain/GameState.ts`) and `CardModel` (`src/domain/CardModel.ts`), the framework-independent source of truth for match and card runtime state.

- **Responsibility (`GameState`):** Manage life points (LP), mana, turn count, active player, current phase, game-over state, and player/opponent decks.
- **Responsibility (`CardModel`):** Manage per-card runtime state (base/current stats, ownership, zone location, turn placed, battle mode `ATK`/`DEF`, face visibility, passives, and buff/nerf stat transitions).
- **Framework Independence:** Both classes are written in pure TypeScript with zero Phaser imports and are unit-tested independently from the rendering layer.

### Managers (Application / Orchestration Layer)

Managers act as the application/service layer (`src/managers/`), implementing interface contracts (`I*Manager`, `IBattleContext`) to translate player or AI intentions into state updates, rule validations, and visual transitions.

**Example flow (playing a card):**

- `InputManager` captures drag-and-drop and click interactions.
- `FieldManager` validates slot availability and handles placement rules in monster or support zones.
- `HandManager` manages hand limits, card removal, and hand layout updates.
- `BattleScene` coordinates mana deduction (`GameState`) and triggers card effects (`EffectManager`) or combat (`CombatManager`).

### React UI Shell & Hybrid Bridge (`Screens`, `Components`, `PhaserGame`)

- **Screen Flow (`src/App.tsx`, `src/screens/`):** A typed discriminated-union state machine (`menu` → `playerName` → `deckPreview` → `phaser`) drives full-bleed responsive screens (`MainMenu`, `PlayerName`, `DeckPreview`) and the mobile portrait `RotateOverlay` without loading Phaser until the player starts a duel or tutorial.
- **Lazy Engine Wrapper (`src/PhaserGame.tsx`, `src/game/createPhaserGame.ts`):** Dynamically imports and mounts the Phaser 3 instance inside `#game-container` (over an ambient stone backdrop), passes `PhaserLaunchConfig` through Phaser's `registry`, and safely destroys the engine + battle event listeners on unmount.
- **Battle Modals (`src/components/modals/`):** `BattleOverlays` subscribes to `REACT_BRIDGE_EVENTS` (`GAME_PAUSED`, `OPEN_CARD_DETAILS`, `OPEN_GRAVEYARD`, `RETURN_TO_MENU`) and renders accessible Radix/shadcn `Dialog` overlays (`PauseModal`, `CardDetailsModal`, `GraveyardModal`) above the WebGL canvas using pure `CardData` payloads (never leaking Phaser `Card` instances into React).
- **Shared Texture Atlases (`src/lib/atlasLoader.ts`, `src/components/AtlasSprite.tsx`, `src/components/ToonCard.tsx`):** A deduplicated, cached loader reads the same Phaser 3 JSON multiatlases (`texture.json`, `monsters.json`, `supports.json`) to render scalable CSS cards in React with zero duplicated image assets and shared browser HTTP cache.

### Phaser Scenes & Presentation Components (`Scenes`, `Objects`, `View`)

- **Scenes (`src/scenes/`):** Manage the Phaser 3 lifecycle (`preload`, `create`, scene transitions), camera/overlay layers, and scene-level coordination across the 5 game scenes (`BootScene`, `VersusScene`, `BattleScene`, `TutorialBoardScene`, `TutorialUIScene`).
- **Battle UI Objects (`src/objects/`, `src/view/`):** Components like `ToonButton`, `DecisionModal`, `CoinFlipModal`, `FullscreenButton`, `ActionMenuView`, `DeckView`, and `PlayerStatsView` handle in-canvas battle HUD rendering and animations without owning game rules.
- **Card View Wrapper (`Card`):** `Card` (`src/objects/Card.ts`) acts as the Phaser 3 presentation container (`CardView`), composing `ICardModel` (`this.model`) for runtime state while owning sprites, stat badges, highlights, and animations.

### Cross-Cutting Infrastructure (`TypedEventBus` & `LanguageManager`)

- **TypedEventBus (`src/events/EventBus.ts`):** A pure TypeScript generic event bus (`Map`/`Set` backed by `GameEventMap`) with zero dependency on Phaser. It provides compile-time payload safety for `on`, `once`, `off`, `emit`, `removeAllListeners`, and `clearBattleListeners()` (which cleans up Phaser battle listeners on scene `shutdown`/`destroy` while preserving `REACT_BRIDGE_EVENTS` owned by React).
- **LanguageManager & LanguageContext (`src/managers/language/`, `src/context/LanguageContext.tsx`):** Singleton managing runtime `EN` / `PT-BR` localization, exposed reactively to React components via `useLanguage()`.

**Example flow (combat LP resolution):**

1. `CombatManager` resolves an attack and emits `GameEvent.BATTLE_RESOLVED` on `EventBus`.
2. `BattleScene` listens to `BATTLE_RESOLVED`, updates LP in `GameState`, and delegates the animated HUD update to `UIManager`.
3. Independently, `HandManager` restores hand visibility and `BattleLogManager` records the battle event — without `CombatManager` knowing about any of those consumers.

---

## 3. AI and Heuristics

The project's AI architecture was designed to simulate an opponent with tactical knowledge adapted to the level chosen in the main menu. When in doubt, two thoughts occurred to me: how to assign values to each move and how to measure it by its own defined level? To solve the challenge of how to "measure the best move" a Value Heuristic system and the Strategy Pattern were implemented.

In practice, `AIManager` (`src/managers/ai/`) is triggered directly by `BattleScene` on opponent turns (`executeTurn`) and by `CombatManager` during trap/effect response windows (`getCombatResponse`), delegating decisions through a 4-layer pipeline:

### Decision Pipeline

1. **Analyzers (`FieldAnalyzer`, `EffectAnalyzer`):** Stateless utilities that inspect the board, hands, and graveyards to compute tactical metrics (stat efficiency, invincible threats, heal/mana/draw urgency, lethal burn checks, and post-trade advantage).
2. **Strategies (`BaseStrategy`, `EasyStrategy`, `MediumStrategy`):** Build a `FieldSnapshot`, enumerate all legal `Move` candidates for the current phase (`MAIN` or `BATTLE`), delegate scoring to their evaluator, and execute the highest-scoring move above the pass threshold.
3. **Evaluators (`BaseEvaluator`, `EasyEvaluator`, `MediumEvaluator`):** Coordinate move evaluation according to the difficulty profile, combining resource efficiency, board synergies, and combat risk.
4. **Scorers (`ActionScorer`, `CombatScorer`, `ResourceScorer` + Easy variants):** Pure scoring modules that assign numeric weights to specific effect categories (destroy, bounce, revive, ATK/DEF shifts, position changes, burn, heal, draw, and mana gain).

### Value Heuristics Examples

- **Stat efficiency:** Monsters in hand are evaluated not only by raw ATK, but by cost efficiency: `(ATK + DEF) / (Mana cost + 1)`.
- **Post-combat board advantage:** Before committing to an equal trade, `FieldAnalyzer.continueWithAdvantageAfterCombatTrade` checks whether the AI preserves board parity or falls into disadvantage afterward.
- **Lethal & reactive priority:** A `BURN` effect receives `LETHAL_BURN` (`9999`) when `EffectAnalyzer.analyzeBurnImpact` detects lethal damage; reactive traps (`DESTROY`, `BOUNCE`, `NERF_ATK`) score high only when the incoming attack actually threatens the defender or lethal LP.

---

## 4. Applied Design Patterns

| Pattern | Where Applied | Purpose |
| :--- | :--- | :--- |
| **Strategy** | `AIManager` → `EasyStrategy` / `MediumStrategy` | Swap AI decision logic cleanly by difficulty level. |
| **Template Method** | `BaseStrategy` / `BaseEvaluator` | Share phase loops, move execution, and snapshot generation while customizing scoring per difficulty. |
| **Observer (Event Bus)** | `TypedEventBus` (`GameEventMap`) | Type-safe pub/sub decoupling between combat, field, hand, phase, log, and UI layers. |
| **Singleton** | `LanguageManager`, `EventBus` | Single shared access point for runtime i18n state and global event bus. |
| **Dependency Inversion** | `IBattleContext`, `IGameState`, `I*Manager` | Program against interfaces so managers can be unit-tested in isolation with mocks. |
