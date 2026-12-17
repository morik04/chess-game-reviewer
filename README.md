# Chess Game Reviewer

A client-side chess game analysis and review web application powered by **Stockfish 17.1 WASM**. Paste any PGN or pick a built-in sample game to get move-by-move classifications, accuracy scores, evaluation graphs, tactical arrows, coaching notes, and interactive custom-move exploration — all running locally in your browser.

## Features

- **In-Browser Stockfish 17.1 Engine**: Runs Stockfish Lite NNUE in a Web Worker with automatic multi-threaded WASM support when Cross-Origin Isolation (`COOP`/`COEP`) is enabled, seamlessly falling back to single-threaded WASM otherwise.
- **Move Classifications & Accuracy**: Classifies every move (`Book`, `Forced`, `Brilliant`, `Great`, `Best`, `Excellent`, `Good`, `Inaccuracy`, `Mistake`, `Blunder`) based on win-probability changes and computes per-player game accuracy.
- **Interactive Evaluation & Visuals**:
  - Live evaluation bar and clickable evaluation graph across the full game.
  - Configurable board arrows for best moves, error moves, and threat/refutation lines.
  - Three board themes (`Classic`, `Slate`, `Wood`) and board flipping.
  - Move sound effects (move, capture, check, castle, promotion, illegal move) with mute toggle.
- **Coach Card & Line Exploration**:
  - Plain-language coaching notes for each move.
  - Step through engine continuation/refutation preview lines directly on the board.
  - Play custom moves on the board from any position to explore "what-if" lines with live engine evaluation.
- **PGN Import & Analysis Presets**:
  - Paste custom PGNs or load included sample games.
  - Choose between **Fast** (depth 12), **Balanced** (depth 15), and **Deep** (depth 18) analysis presets.
  - Automatic ECO opening detection and material count display.
- **Responsive Layout**: Desktop split-pane layout and mobile-friendly playback controls positioned directly below the board.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS 4, Lucide icons
- **State Management**: Zustand
- **Chess Logic & Engine**: `chess.js`, `stockfish` (17.1 WASM)
- **Testing**: Vitest

## Getting Started

### Prerequisites

- Node.js 20+ (Node 22 recommended)
- npm

### Installation

```bash
git clone https://github.com/morik04/chess-game-reviewer.git
cd chess-game-reviewer
npm install
```

> `npm install` automatically runs the `postinstall` script (`npm run copy-stockfish`) to copy the Stockfish WASM assets and manifest into `public/stockfish/`.

### Development

```bash
npm run dev
```

Starts the Vite dev server with `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` headers enabled so multi-threaded Stockfish WASM works locally.

### Build & Preview

```bash
npm run build
npm run preview
```

### Tests

```bash
npm test
# or run in watch mode
npm run test:watch
```

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Left Arrow` | Previous move |
| `Right Arrow` | Next move |
| `Home` / `Up Arrow` | Jump to start of game |
| `End` / `Down Arrow` | Jump to end of game |
| `Space` | Play / pause auto-replay |
| `F` | Flip board |

## Project Structure

```text
├── public/
│   ├── pieces/           # Chess piece images
│   ├── sounds/           # Move audio effects
│   ├── stockfish/        # Stockfish WASM binaries & manifest (copied via postinstall)
│   └── _headers          # COOP/COEP headers for static hosts (e.g. Cloudflare Pages / Netlify)
├── scripts/
│   └── copy-stockfish.mjs
├── src/
│   ├── analysis/         # Move classifier, accuracy, win probability, coach notes
│   ├── audio/            # Sound playback helpers
│   ├── chess/            # PGN parser, ECO opening book, material calculation, sample games
│   ├── components/       # Board, Import modal, and Review panel UI components
│   ├── engine/           # Stockfish Web Worker adapter, UCI parser, analysis orchestrator
│   ├── store/            # Zustand review store
│   └── types/            # TypeScript definitions
└── tests/                # Vitest unit tests
```

## Deployment

- **GitHub Pages**: Configured via [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml). Pushes to `main` run tests, build with `VITE_BASE_PATH=/<repo-name>/`, and publish `./dist`. Note that GitHub Pages does not serve `COOP`/`COEP` headers, so the app automatically uses single-threaded Stockfish WASM there.
- **Vercel / Static Hosts**: [`vercel.json`](vercel.json) and [`public/_headers`](public/_headers) configure `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy` headers to enable multi-threaded Stockfish WASM.

## Credits

See [CREDITS.md](CREDITS.md) for third-party open-source attributions (including Stockfish / `stockfish.js` under GPLv3 and `chess.js` under BSD-2-Clause).

## License

This project's source code is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details. Third-party dependencies and assets retain their respective licenses as listed in [CREDITS.md](CREDITS.md).
