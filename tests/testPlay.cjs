/**
 * Crypt Play Phase E2E UI Automation Test
 * 
 * This script runs a browser automation test using the Chrome DevTools Protocol (CDP) WebSocket.
 * It simulates a full game loop from setup, starting the game, pathfinding clicks, hitting walls,
 * victory condition trigger, and board reset.
 * 
 * Prerequisites:
 * 1. Ensure the Vite development server is running (`npm run dev`) at http://localhost:5173/
 * 2. Ensure Chrome is running in remote debugging mode on port 9222.
 * 
 * How to Run:
 * Options:
 * - Option A: Add a script to package.json and run: `npm run test:play`
 * - Option B: Execute directly via Node: `node tests/testPlay.cjs`
 */

const fs = require('fs');
const path = require('path');

async function main() {
  // 1. Fetch debugger JSON to find the WebSocket URL dynamically
  const response = await fetch('http://127.0.0.1:9222/json');
  const targets = await response.json();
  const target = targets.find(t => t.url.includes('5173') || t.title.toLowerCase().includes('crypt'));
  if (!target) {
    throw new Error('Could not find active crypt page target in chrome debugging session');
  }
  const wsUrl = target.webSocketDebuggerUrl;
  console.log(`Connecting to dynamic CDP wsUrl: ${wsUrl}`);

  const ws = new WebSocket(wsUrl);

  ws.onopen = async () => {
    try {
      console.log('Connected to CDP.');

      // Helper function to evaluate JavaScript in browser context
      async function evaluate(expression) {
        return new Promise((resolve, reject) => {
          const id = Math.floor(Math.random() * 1000000);
          const handleMsg = (event) => {
            const res = JSON.parse(event.data);
            if (res.id === id) {
              ws.removeEventListener('message', handleMsg);
              if (res.error) {
                reject(new Error(JSON.stringify(res.error)));
              } else if (res.result && res.result.subtype === 'error') {
                reject(new Error(res.result.description));
              } else {
                resolve(res.result.result ? res.result.result.value : res.result.value);
              }
            }
          };
          ws.addEventListener('message', handleMsg);
          ws.send(JSON.stringify({
            id,
            method: 'Runtime.evaluate',
            params: { expression, returnByValue: true }
          }));
        });
      }

      // Helper function to take screenshot
      async function takeScreenshot(filename) {
        return new Promise((resolve, reject) => {
          const id = Math.floor(Math.random() * 1000000);
          const handleMsg = (event) => {
            const res = JSON.parse(event.data);
            if (res.id === id) {
              ws.removeEventListener('message', handleMsg);
              if (res.error) {
                reject(new Error(JSON.stringify(res.error)));
              } else {
                const base64Data = res.result.data;
                const buffer = Buffer.from(base64Data, 'base64');
                const outputPath = path.join(__dirname, filename);
                fs.writeFileSync(outputPath, buffer);
                console.log(`Screenshot saved to ${outputPath}`);
                resolve();
              }
            }
          };
          ws.addEventListener('message', handleMsg);
          ws.send(JSON.stringify({
            id,
            method: 'Page.captureScreenshot',
            params: { format: 'png' }
          }));
        });
      }

      async function ensureInSoloSetup() {
        const inLobby = await evaluate('!!document.querySelector(".lobby-container")');
        if (inLobby) {
          console.log('Lobby detected. Clicking Solo Mode...');
          await evaluate('document.querySelector(".lobby-btn.solo-btn").click()');
          await new Promise(r => setTimeout(r, 500));
        }
      }

      const initiallyInLobby = await evaluate('!!document.querySelector(".lobby-container")');
      if (!initiallyInLobby) {
        console.log('Not in lobby. Reloading page to reset...');
        await evaluate('window.location.reload()');
        await new Promise(r => setTimeout(r, 1500));
      }

      await ensureInSoloSetup();

      // Ensure we are in setup phase with a clean board
      const isResetNeeded = await evaluate('document.querySelectorAll(".board-wrapper").length > 1 || (!!document.querySelector(".action-footer button") && document.querySelector(".action-footer button").textContent.trim() === "Play Again") || document.querySelectorAll(".marker").length > 0');
      if (isResetNeeded) {
        console.log('Resetting game to setup phase...');
        const resetByClick = await evaluate(`
          (() => {
            const btn = document.querySelector(".action-footer button");
            if (btn && btn.textContent.trim() === "Play Again") {
              btn.click();
              return true;
            }
            return false;
          })()
        `);
        if (!resetByClick) {
          console.log('Reloading page to reset...');
          await evaluate('window.location.reload()');
          await new Promise(r => setTimeout(r, 1500));
          await ensureInSoloSetup();
        }
      }

      console.log('--- Setup Phase ---');
      const boardCountBefore = await evaluate('document.querySelectorAll(".board-wrapper").length');
      console.log(`Number of boards visible during setup: ${boardCountBefore}`);
      
      const setupInstructionText = await evaluate('document.querySelector(".instructions h2").textContent');
      console.log(`Setup Instruction: "${setupInstructionText}"`);

      // 0. Click inner cell D4 (should trigger error and not place marker)
      console.log('Clicking inner cell D4 (should trigger error)...');
      await evaluate(`
        (() => {
          const cells = Array.from(document.querySelectorAll(".board .cell"));
          const cell = cells.find(c => c.dataset.cellId === "D4");
          if (!cell) throw new Error("Cell D4 not found");
          cell.click();
        })()
      `);

      const errorInstructionText = await evaluate('document.querySelector(".instructions h2").textContent');
      console.log(`Instruction after clicking D4: "${errorInstructionText}"`);
      if (errorInstructionText !== "The entrance must be on the edge of the board!") {
        throw new Error(`Expected error instruction but got: "${errorInstructionText}"`);
      }

      const hasErrorClass = await evaluate('document.querySelector(".instructions").classList.contains("error")');
      console.log(`Does instruction have error class? ${hasErrorClass}`);
      if (!hasErrorClass) {
        throw new Error('Expected instructions container to have "error" class');
      }

      const entrancePlacedOnInner = await evaluate('document.querySelectorAll(".marker.entrance").length > 0');
      if (entrancePlacedOnInner) {
        throw new Error('Entrance marker should not have been placed on inner cell D4');
      }

      await takeScreenshot('entrance_placement_error.png');

      // 1. Click Cell G7 to place Entrance
      console.log('Clicking cell G7 to place Entrance...');
      await evaluate(`
        (() => {
          const cells = Array.from(document.querySelectorAll(".board .cell"));
          const cell = cells.find(c => c.dataset.cellId === "G7");
          if (!cell) throw new Error("Cell G7 not found");
          cell.click();
        })()
      `);

      // 1.5 Try placing Treasure adjacent to Entrance at F7 (should show error)
      console.log('Attempting to place Treasure adjacent to Entrance at F7...');
      await evaluate(`
        (() => {
          const cells = Array.from(document.querySelectorAll(".board .cell"));
          const cell = cells.find(c => c.dataset.cellId === "F7");
          if (!cell) throw new Error("Cell F7 not found");
          cell.click();
        })()
      `);

      const adjErrorMsg = await evaluate('document.querySelector(".instructions h2").textContent');
      console.log(`Instruction after clicking adjacent F7: "${adjErrorMsg}"`);
      if (adjErrorMsg !== "The treasure cannot be placed adjacent to the entrance!") {
        throw new Error(`Expected adjacency error but got: "${adjErrorMsg}"`);
      }

      const treasurePlacedOnAdj = await evaluate('document.querySelectorAll(".marker.treasure").length > 0');
      if (treasurePlacedOnAdj) {
        throw new Error('Treasure marker should not have been placed on adjacent cell F7');
      }

      await takeScreenshot('treasure_adjacency_error.png');

      // 2. Click Cell C2 to place Treasure
      console.log('Clicking cell C2 to place Treasure...');
      await evaluate(`
        (() => {
          const cells = Array.from(document.querySelectorAll(".board .cell"));
          const cell = cells.find(c => c.dataset.cellId === "C2");
          if (!cell) throw new Error("Cell C2 not found");
          cell.click();
        })()
      `);

      // 3. Place wall at F7 to begin wall setup
      console.log('Clicking cell F7 to place a wall...');
      await evaluate(`
        (() => {
          const cells = Array.from(document.querySelectorAll(".board .cell"));
          const cell = cells.find(c => c.dataset.cellId === "F7");
          if (!cell) throw new Error("Cell F7 not found");
          cell.click();
        })()
      `);

      // 4. Try placing a wall at G6 (which would block the path since G7 only has F7 and G6 as neighbors)
      console.log('Attempting to click G6 (should trigger path blockage error)...');
      await evaluate(`
        (() => {
          const cells = Array.from(document.querySelectorAll(".board .cell"));
          const cell = cells.find(c => c.dataset.cellId === "G6");
          if (!cell) throw new Error("Cell G6 not found");
          cell.click();
        })()
      `);

      const pathBlockedMsg = await evaluate('document.querySelector(".instructions h2").textContent');
      console.log(`Instruction after blocking path: "${pathBlockedMsg}"`);
      if (pathBlockedMsg !== "Cannot place wall here: it blocks all paths from entrance to treasure!") {
        throw new Error(`Expected path blocking error but got: "${pathBlockedMsg}"`);
      }

      const wallPlacedOnBlocked = await evaluate(`
        (() => {
          const cells = Array.from(document.querySelectorAll(".board .cell"));
          const cell = cells.find(c => c.dataset.cellId === "G6");
          return cell.querySelectorAll(".marker.wall").length > 0;
        })()
      `);
      if (wallPlacedOnBlocked) {
        throw new Error('Wall marker should not have been placed on cell G6');
      }

      await takeScreenshot('path_blocking_error.png');

      // 4.5 Click F7 again to remove the wall so we have a clean board to place 15 walls
      console.log('Clicking F7 again to remove the temporary wall...');
      await evaluate(`
        (() => {
          const cells = Array.from(document.querySelectorAll(".board .cell"));
          const cell = cells.find(c => c.dataset.cellId === "F7");
          if (!cell) throw new Error("Cell F7 not found");
          cell.click();
        })()
      `);

      // 5. Click 15 cells to place walls
      const walls = ["A4", "A5", "A6", "A7", "B2", "B5", "B6", "B7", "C4", "C7", "D2", "D4", "D6", "E3", "E5"];
      console.log(`Placing remaining ${walls.length} walls...`);
      for (const wallId of walls) {
        await evaluate(`
          (() => {
            const cells = Array.from(document.querySelectorAll(".board .cell"));
            const cell = cells.find(c => c.dataset.cellId === "${wallId}");
            if (!cell) throw new Error("Cell ${wallId} not found");
            cell.click();
          })()
        `);
      }

      const finalSetupMsg = await evaluate('document.querySelector(".instructions h2").textContent');
      console.log(`Setup message after placing all items: "${finalSetupMsg}"`);
      await takeScreenshot('setup_completed.png');

      // 4. Click Start Game
      console.log('Clicking "Start Game" button...');
      await evaluate('document.querySelector(".action-btn.start-btn").click()');

      // Verify Play phase layout
      console.log('--- Play Phase ---');
      const boardsCount = await evaluate('document.querySelectorAll(".board-wrapper").length');
      console.log(`Number of boards visible: ${boardsCount}`);
      
      const playMsg = await evaluate('document.querySelector(".instructions h2").textContent');
      console.log(`Instruction: "${playMsg}"`);
      await takeScreenshot('play_initial.png');

      // Click a clear cell (G6) on Play Board (index 1)
      console.log('Clicking cell G6 (clear path) on Play Board...');
      await evaluate(`
        (() => {
          const playBoard = document.querySelectorAll(".board-wrapper")[1];
          const cells = Array.from(playBoard.querySelectorAll(".cell"));
          const cell = cells.find(c => c.dataset.cellId === "G6");
          if (!cell) throw new Error("Cell G6 not found on Play Board");
          cell.click();
        })()
      `);
      
      let msg = await evaluate('document.querySelector(".instructions h2").textContent');
      console.log(`Instruction message: "${msg}"`);
      await takeScreenshot('play_click_b5.png');

      // Click a wall cell (B2) on Play Board (index 1)
      console.log('Clicking cell B2 (wall) on Play Board...');
      await evaluate(`
        (() => {
          const playBoard = document.querySelectorAll(".board-wrapper")[1];
          const cells = Array.from(playBoard.querySelectorAll(".cell"));
          const cell = cells.find(c => c.dataset.cellId === "B2");
          if (!cell) throw new Error("Cell B2 not found on Play Board");
          cell.click();
        })()
      `);
      
      msg = await evaluate('document.querySelector(".instructions h2").textContent');
      console.log(`Instruction message: "${msg}"`);
      await takeScreenshot('play_click_b6.png');

      // Click the remaining path cells to connect G7 and C2:
      // Path: G5 -> G4 -> G3 -> G2 -> G1 -> F1 -> E1 -> D1 -> C1
      const remainingPath = ["G5", "G4", "G3", "G2", "G1", "F1", "E1", "D1", "C1"];
      console.log("Clicking remaining path cells to connect entrance and treasure...");
      for (const cellId of remainingPath) {
        await evaluate(`
          (() => {
            const playBoard = document.querySelectorAll(".board-wrapper")[1];
            const cells = Array.from(playBoard.querySelectorAll(".cell"));
            const cell = cells.find(c => c.dataset.cellId === "${cellId}");
            if (!cell) throw new Error("Cell ${cellId} not found on Play Board");
            cell.click();
          })()
        `);
      }
      
      msg = await evaluate('document.querySelector(".instructions h2").textContent');
      console.log(`Instruction message: "${msg}"`);
      if (msg !== "Congratulations! You connected the entrance to the treasure!") {
        throw new Error(`Expected connection success message but got: "${msg}"`);
      }
      
      const isPlayAgainVisible = await evaluate('!!document.querySelector(".action-footer button") && document.querySelector(".action-footer button").textContent.trim() === "Play Again"');
      console.log(`Is Play Again button visible? ${isPlayAgainVisible}`);
      await takeScreenshot('play_win.png');

      // Click Play Again
      if (isPlayAgainVisible) {
        console.log('Clicking Play Again button...');
        await evaluate('document.querySelector(".action-footer button").click()');
        
        const boardsCountAfterReset = await evaluate('document.querySelectorAll(".board-wrapper").length');
        console.log(`Number of boards visible after Play Again: ${boardsCountAfterReset}`);
        const finalMsg = await evaluate('document.querySelector(".instructions h2").textContent');
        console.log(`Instruction message: "${finalMsg}"`);
        await takeScreenshot('after_reset.png');
      }

      console.log('All tests completed successfully!');
      ws.close();
    } catch (err) {
      console.error('Test execution failed:', err);
      ws.close();
      process.exit(1);
    }
  };

  ws.onerror = (err) => {
    console.error('WebSocket connection error:', err);
  };
}

main().catch(console.error);
