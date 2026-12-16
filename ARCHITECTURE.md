# Architecture

## 1. Overview

This project goes beyond being a tactical card game. Its primary goal is to implement a **layered, modular architecture** focused on maintainability, testability, and clear separation of responsibilities across state management, combat orchestration, presentation, and AI decision-making.

## System Architecture Overview

```mermaid
flowchart TD
    subgraph ReactUI["UI Shell & Overlays (React 19 + Tailwind CSS v4 + Radix)"]
        APP["App (Screen State Machine)"]
        SCR["Screens (MainMenu, PlayerName, DeckPreview)"]
        PG["PhaserGame (Lazy Engine Wrapper)"]
        BO["BattleOverlays (Pause, CardDetails, Graveyard)"]
        APP --> SCR
        APP --> PG
        PG --> BO
    end

    subgraph Shared["Shared Infrastructure (Pure TypeScript & Assets)"]
        I18N["LanguageManager & LanguageContext"]
        ATLAS["WebP Texture Atlases (atlasLoader / Phaser Loader)"]
        EB{"TypedEventBus"}
    end

    subgraph Engine["Game Engine (Lazy-Loaded Phaser 3 + HiDPI)"]
        SCENES["Scenes (Boot, Versus, Battle, Tutorial)"]
        DOMAIN["Core Domain (GameState & CardModel)"]
        MGRS["Managers (Phase, Combat, Effect, Deck, Hand, Field, Input, UI, Log)"]
        AI["AIManager"]
        SCENES --> DOMAIN
        SCENES --> MGRS
        SCENES --> AI
    end

    APP <-->|Locale sync| I18N
    SCR -.->|CSS sprites| ATLAS
    BO -.->|CSS sprites| ATLAS
    BO <-->|Modal bridge| EB
    PG <-->|RETURN_TO_MENU| EB
    PG -->|Dynamic import| SCENES

    I18N <-->|Locale sync| SCENES
    ATLAS -.->|WebGL textures| SCENES
    EB <-->|Scene events| SCENES
    EB <-->|Pub / Sub| MGRS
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

- **Scenes & HiDPI Rendering (`src/scenes/`, `src/game/hiDpiCamera.ts`):** Manage the Phaser 3 lifecycle (`preload`, `create`, scene transitions) across the 5 game scenes (`BootScene`, `VersusScene`, `BattleScene`, `TutorialBoardScene`, `TutorialUIScene`). The WebGL backing buffer scales by `devicePixelRatio` (up to `2x`) while `applyHiDPICamera()` zooms and centers the camera on the logical `1280x720` world so sprites, card art, and HUD stay sharp on Retina displays without changing world coordinates.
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

```mermaid
flowchart LR
    TRIG["BattleScene / CombatManager"] -->|executeTurn / getCombatResponse| AM["AIManager"]
    AM --> STR["Strategy (Easy / Medium)"]
    STR -->|Builds| SNAP["FieldSnapshot"]
    STR -->|Scores moves| EVAL["Evaluator (Easy / Medium)"]
    EVAL --> SCORERS["Scorers (Action, Combat, Resource)"]
    AN["Analyzers (Field & Effect)"] -.->|Tactical metrics| STR
    AN -.->|Board evaluation| EVAL
    AN -.->|Effect weights| SCORERS
```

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
