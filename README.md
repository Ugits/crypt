# 🪦 crypt

Welcome to **crypt**, a high-fidelity, peer-to-peer tactical deduction game of hidden paths, ancient traps, and hidden treasure. 

In **crypt**, two players design their own secret labyrinth by placing an entrance, a treasure, and ancient stone walls. Then, they take turns guessing tiles on their opponent's board. The first to connect their opponent's entrance to the treasure wins the game.

---

## 🎨 Game Pieces

| Component | Asset | Description |
| :---: | :---: | :--- |
| **Entrance** | <img src="public/entrance.png" width="48" height="48" alt="Entrance"/> | **The Portal**: The starting point of the path. Must be placed on the outer edge of the grid. |
| **Treasure** | <img src="public/treasure.png" width="48" height="48" alt="Treasure"/> | **The Relic**: The target destination. Cannot be placed directly adjacent to the entrance. |
| **Wall** | <img src="public/wall.png" width="48" height="48" alt="Wall"/> | **Ancient Stone**: Blocks paths and immediately ends the guessing player's turn. |
| **Path** | <div style="width: 32px; height: 32px; border-radius: 50%; background: radial-gradient(circle, #f97316 0%, #ea580c 50%, transparent 100%); display: inline-block; filter: drop-shadow(0 0 6px #f97316);"></div> | **Energy Trail**: A clear path cell, represented by a glowing, pulsing orange energy orb. |

---

## 🎮 Gameplay Rules

### Phase 1: The Setup
Create your labyrinth on your secret board:
1. **Place the Entrance**: Must be located on one of the outer boundary cells of the 7x7 grid.
2. **Place the Treasure**: Must not be adjacent (orthogonal) to the entrance.
3. **Erect 15 Walls**: Position your stone walls strategically. The game enforces that there must remain **at least one valid path** connecting the entrance to the treasure.

<img src="gameplay/setup_completed.png" width="600" alt="Completed Setup Board" style="border-radius: 8px; border: 1px solid #2e303a;"/>

### Phase 2: The Play
Once both players finish setup, the boards lock and the match begins:
- **Take Turns Guessing**: Click cells on your opponent's board (the guess board).
- **Clear Paths**: If you click a clear path tile, it lights up with a glowing orange energy pulse and you get to **guess again**!
- **Hitting Walls**: If you hit a wall, your turn ends immediately.
- **Opponent Tracking**: You can watch your opponent's guesses on your secret board in real-time as small indicator dots:
  - 🔵 Blue dots represent path guesses.
  - 🔴 Red dots represent wall hits.

<img src="gameplay/multiplayer_playing.png" width="600" alt="Active Match Board" style="border-radius: 8px; border: 1px solid #2e303a;"/>

### Phase 3: Victory & Reveal
The first player to successfully click path cells connecting the opponent's Entrance to the Treasure wins!
Upon victory, the loser's full secret board layout is revealed side-by-side with the winner's so players can review their strategies.

<img src="gameplay/play_win.png" width="600" alt="Victory Screen" style="border-radius: 8px; border: 1px solid #2e303a;"/>

---

## ⚡ Tech Stack

- **Frontend Core**: React 19 + TypeScript + Vite
- **Styling**: Vanilla CSS with custom animations, glassmorphism overlays, and default dark theme matching a premium gaming aesthetic.
- **Networking**: PeerJS & WebRTC P2P NAT traversal for real-time multiplayer coordination without database lag.
- **Testing**: End-to-End browser tests powered by Chrome DevTools Protocol (CDP).

---

## 🚀 Running the Project

### Prerequisites
- Node.js (v18+)
- npm

### Installation
```bash
# Clone the repository
git clone https://github.com/ugits/crypt.git
cd crypt

# Install dependencies
npm install
```

### Run Locally
```bash
npm run dev
```
Open [http://localhost:5173/](http://localhost:5173/) in your browser.

### Run Automated Tests
```bash
# Run solo practice E2E tests
npm run test:play

# Run multiplayer WebRTC E2E tests
npm run test:multiplayer
```