# Toon Castle — Nexus TCG Engine

**Event-driven tactical card game engine built with TypeScript, Phaser 3, and a weighted heuristic AI.**

> **Play Live Demo:** [https://nexus-tcg-core.vercel.app/](https://nexus-tcg-core.vercel.app/)
>
> *Status: Active development (`v0.6.x`) — core battle engine, tutorial, and AI are playable; remaining card illustrations are still being finalized.*

---

## Overview

**Toon Castle** (powered by `nexus-tcg-engine`) is a turn-based tactical card game engineered to explore structured state orchestration, typed event-driven communication, and non-trivial game AI in the browser — running completely client-side on Phaser 3 and TypeScript.

## Preview

| Main Menu | Deck Preparation |
| :---: | :---: |
| ![Toon Castle Main Menu](https://github.com/user-attachments/assets/5abb9682-e7b0-4be7-82be-5d3a8f0474f1) | ![Deck Preparation and Card Details](https://github.com/user-attachments/assets/0ed9349f-aba7-48d8-8031-d57f936990df) |
| **Versus Intro** | **Battle Arena** |
| ![Versus Intro Screen](https://github.com/user-attachments/assets/fd270ce9-2350-49ce-b94b-7119eb00eafe) | ![Toon Castle Battle Arena](https://github.com/user-attachments/assets/f905b697-5ec2-471f-a5eb-0f769bd04cff) |

## Engineering Highlights

- **Weighted Heuristic AI ([`src/managers/ai/`](./src/managers/ai/)):** Modular decision pipeline using **Strategy**, **Evaluator**, **Scorer**, and **Analyzer** layers operating over `FieldSnapshot` views to evaluate board advantage, lethal threats, mana efficiency, and combat responses across `EASY` and `MEDIUM` difficulty profiles.
- **Type-Safe Event Bus ([`src/events/EventBus.ts`](./src/events/EventBus.ts), [`src/events/GameEvents.ts`](./src/events/GameEvents.ts)):** Generic `TypedEventBus` backed by a `GameEventMap` contract for compile-time payload safety across managers and UI views.
- **Asynchronous Combat & Effect Engine ([`src/managers/combat/`](./src/managers/combat/), [`src/managers/effect/`](./src/managers/effect/)):** Multi-phase turn lifecycle (`DRAW` → `MAIN` → `BATTLE` → `CHANGE_TURN`), promise-based target selection and trap response windows, and combat passive mechanics (`Taunt`, `Piercing`, `Lifesteal`).
- **Interactive Tutorial & i18n ([`src/managers/language/`](./src/managers/language/), [`src/constants/Translations.ts`](./src/constants/Translations.ts)):** Scripted step-by-step onboarding board and runtime `EN` / `PT-BR` localization.
- **Automated Quality Gates:** Strict TypeScript (`strict`, `noUnusedLocals`, `noUnusedParameters`), ESLint 9 flat config, Prettier, Vitest + v8 coverage, Husky hooks (`pre-commit`, `commit-msg`, `pre-push`), Commitlint (Conventional Commits), GitHub Actions CI, and automated version tagging & GitHub Releases.

---

## Documentation

- **[Technical Architecture](./ARCHITECTURE.md)** — System architecture map (Mermaid), layered design (`GameState`, Managers, Views), applied patterns (Strategy, Observer, Singleton), and the weighted heuristic AI scoring model.
- **[Game Design & Rules](./GAME_DESIGN.md)** — Functional & non-functional requirements, combat mechanics, battle phases, graveyard rules, card rarities, and progression design.

---

## Project Structure

```text
src/
├── domain/          # Core game state (LP, mana, turns, phases, decks)
├── events/          # TypedEventBus and strongly typed GameEventMap
├── interfaces/      # Service contracts (IBattleContext, IGameState)
├── managers/
│   ├── ai/          # Modular AI (AIManager, Strategies, Evaluators, Scorers, Analyzers)
│   ├── combat/      # Attack declaration, damage resolution, passives
│   ├── effect/      # Spell/trap/monster effect execution and target prompts
│   ├── field/       # Board slots, placement rules, field flags
│   ├── hand/        # Hand limits, drawing, visual layout
│   ├── deck/        # Deck management and graveyard tracking
│   ├── input/       # Pointer/keyboard interactions and drag-and-drop
│   ├── phase/       # Turn & phase state machine
│   ├── ui/          # HUD updates, notices, action menus
│   ├── log/         # Battle event log tracking (in progress)
│   └── language/    # Runtime i18n singleton (EN / PT-BR)
├── objects/         # Interactive game entities (Card, Modals, ToonButton)
├── scenes/          # Phaser 3 scenes (Menu, Name, Versus, Battle, Tutorial, DeckPreview, Graveyard, Guide, Pause)
├── view/            # Reusable HUD view components
├── constants/       # Card database, AI weights, layout, theme, translations
├── types/           # Domain, effect, strategy, and analyzer type definitions
├── test/            # Vitest setup and shared test mocks
└── utils/           # DeckGenerator, Logger, TranslationUtils
```

---

## Tech Stack

| Category | Tools |
| :--- | :--- |
| **Core** | TypeScript 5.9, Phaser 3.90, Vite 7 |
| **Testing** | Vitest 4, `@vitest/coverage-v8`, jsdom |
| **Code Quality** | ESLint 9 (flat config), Prettier, Husky, Commitlint |
| **CI/CD & Hosting** | GitHub Actions (CI + automated Releases), Vercel |

---

## Getting Started

### Prerequisites

- **Node.js** v22+
- **npm**

### Installation & Local Run

```bash
git clone https://github.com/Artspessoto/nexus-tcg-engine.git
cd nexus-tcg-engine
npm install
npm run dev
```

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite development server (`localhost:8080`) |
| `npm run build` | Clean `dist`, run `tsc`, and create production bundle |
| `npm run preview` | Preview the production build locally |
| `npm run test` | Run Vitest in watch mode |
| `npm run test:ci` | Run full unit test suite once |
| `npm run test:cov` | Run unit tests with v8 coverage report |
| `npm run type-check` | Validate TypeScript types without emitting files |
| `npm run lint` / `lint:fix` | Check or auto-fix ESLint issues |
| `npm run format` | Format source files with Prettier |

---

## Roadmap

- [x] Core turn-based TCG engine, combat passives (`Taunt`, `Piercing`, `Lifesteal`), and trap response windows
- [x] Modular weighted-heuristic AI (`Easy` & `Medium` strategies)
- [x] Interactive tutorial and `EN` / `PT-BR` localization
- [x] Automated CI quality gate, GitHub Releases, and Vercel deployment
- [x] Framework-independent `TypedEventBus` and unit test coverage across core managers, AI (`Analyzers`, `Scorers`), and `EffectManager`
- [ ] Complete remaining card illustrations
- [ ] Finish battle log history UI (`BattleLogManager`)
- [x] Expand unit tests to AI `Evaluators` and `Strategies`
- [x] Decouple `Card` runtime state (`CardModel`) from Phaser rendering (`CardView`)

---

## Credits & License

- **Source Code:** Licensed under the [MIT License](./LICENSE).
- **Card Illustrations:** Generated with GitHub Copilot.
- **Icons:** [Game-icons.net](https://game-icons.net/) (Lorc & Delapouite, CC BY 3.0).
- **UI & Engine:** Built with Phaser 3 and TypeScript.
- **Icons:** [game-icons](https://game-icons.net/)
