const fs = require('fs');
const path = require('path');

async function main() {
  const url = 'http://localhost:5173/';
  console.log('Fetching targets...');
  
  // 1. Fetch active targets to find the first page
  const response = await fetch('http://127.0.0.1:9222/json');
  const targets = await response.json();
  const existingTarget = targets.find(t => t.url.includes('5173') || t.title.toLowerCase().includes('crypt'));
  
  let p1Target;
  if (existingTarget) {
    p1Target = existingTarget;
    console.log(`P1: Using existing tab: ${p1Target.url}`);
  } else {
    // Open P1 tab
    const p1Res = await fetch(`http://127.0.0.1:9222/json/new?url=${encodeURIComponent(url)}`, { method: 'PUT' });
    p1Target = await p1Res.json();
    console.log(`P1: Created new tab: ${p1Target.url}`);
  }
  
  // 2. Open P2 tab
  console.log('P2: Opening new tab...');
  const p2Res = await fetch('http://127.0.0.1:9222/json/new', { method: 'PUT' });
  const p2Target = await p2Res.json();
  console.log(`P2: Tab created (ID: ${p2Target.id})`);

  // Sleep to let them load
  await new Promise(r => setTimeout(r, 1000));

  const ws1 = new WebSocket(p1Target.webSocketDebuggerUrl);
  const ws2 = new WebSocket(p2Target.webSocketDebuggerUrl);

  const p1 = createClient(ws1, 'P1');
  const p2 = createClient(ws2, 'P2');

  await Promise.all([p1.connect(), p2.connect()]);

  // Navigate P2 to the game
  console.log('P2: Navigating to local game URL...');
  await p2.evaluate(`window.location.href = "${url}"`);
  await new Promise(r => setTimeout(r, 2500));

  try {
    // Helper to close connection
    async function cleanup() {
      // Close P2 tab to clean up environment
      await fetch(`http://127.0.0.1:9222/json/close/${p2Target.id}`);
      ws1.close();
      ws2.close();
    }

    // Reset both to lobby if they are not in lobby
    const p1InLobby = await p1.evaluate('!!document.querySelector(".lobby-container")');
    if (!p1InLobby) {
      console.log('P1: Resetting to lobby...');
      await p1.evaluate('window.location.reload()');
      await new Promise(r => setTimeout(r, 1500));
    }
    const p2InLobby = await p2.evaluate('!!document.querySelector(".lobby-container")');
    if (!p2InLobby) {
      console.log('P2: Resetting to lobby...');
      await p2.evaluate('window.location.reload()');
      await new Promise(r => setTimeout(r, 1500));
    }

    console.log('--- Multiplayer Matchmaking ---');
    // P1: Click Host Room
    console.log('P1: Clicking Host Room...');
    await p1.evaluate(`
      (() => {
        const btn = Array.from(document.querySelectorAll(".lobby-card button")).find(b => b.textContent.trim() === "Host Room");
        if (!btn) throw new Error("Host Room button not found");
        btn.click();
      })()
    `);
    // Wait for room code badge
    console.log('P1: Waiting for room code to be generated...');
    let roomCode = '';
    for (let i = 0; i < 20; i++) {
      roomCode = await p1.evaluate(`
        (() => {
          const badge = document.querySelector(".room-code-badge");
          return badge ? badge.textContent.trim() : "";
        })()
      `);
      if (roomCode) break;
      await new Promise(r => setTimeout(r, 250));
    }
    if (!roomCode) {
      throw new Error("P1 failed to generate a room code within timeout.");
    }
    console.log(`P1 generated room code: "${roomCode}"`);

    // P2: Enter room code and Join
    console.log(`P2: Typing room code "${roomCode}" and joining...`);
    await p2.evaluate(`
      (() => {
        const input = document.querySelector(".lobby-input");
        if (!input) throw new Error("Join room input not found");
        
        // React 16+ input setter tracker bypass
        const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
        nativeInputValueSetter.call(input, "${roomCode}");
        
        // Trigger input event for React state update
        input.dispatchEvent(new Event('input', { bubbles: true }));
        
        // Find join button
        const btn = Array.from(document.querySelectorAll(".lobby-card button")).find(b => b.textContent.trim() === "Join Room");
        if (!btn) throw new Error("Join Room button not found");
        if (btn.disabled) throw new Error("Join Room button is disabled!");
        btn.click();
      })()
    `);

    // Wait for connection to establish and transition to setup
    console.log('Waiting for WebRTC connection to open...');
    let p1Phase = 0;
    let p2Phase = 0;
    for (let i = 0; i < 20; i++) {
      p1Phase = await p1.evaluate('document.querySelectorAll(".board").length');
      p2Phase = await p2.evaluate('document.querySelectorAll(".board").length');
      if (p1Phase === 1 && p2Phase === 1) break;
      await new Promise(r => setTimeout(r, 500));
    }
    console.log(`P1 Boards Count: ${p1Phase}, P2 Boards Count: ${p2Phase}`);
    if (p1Phase !== 1 || p2Phase !== 1) {
      throw new Error(`Failed to establish WebRTC connection. P1 Boards: ${p1Phase}, P2 Boards: ${p2Phase}`);
    }
    console.log('P2P connection established successfully! Both players in Setup phase.');

    // Save initial setup screenshots
    await p1.takeScreenshot('multiplayer_setup_p1.png');
    await p2.takeScreenshot('multiplayer_setup_p2.png');

    console.log('--- Setup Boards ---');
    
    // Function to set up a player board
    async function setupBoard(client, name) {
      console.log(`${name}: Placing entrance at G7...`);
      await client.evaluate(`
        (() => {
          const cells = Array.from(document.querySelectorAll(".board .cell"));
          const cell = cells.find(c => c.dataset.cellId === "G7");
          cell.click();
        })()
      `);
      
      console.log(`${name}: Placing treasure at C2...`);
      await client.evaluate(`
        (() => {
          const cells = Array.from(document.querySelectorAll(".board .cell"));
          const cell = cells.find(c => c.dataset.cellId === "C2");
          cell.click();
        })()
      `);

      const walls = ["A4", "A5", "A6", "A7", "B2", "B5", "B6", "B7", "C4", "C7", "D2", "D4", "D6", "E3", "E5"];
      console.log(`${name}: Placing 15 walls...`);
      for (const wallId of walls) {
        await client.evaluate(`
          (() => {
            const cells = Array.from(document.querySelectorAll(".board .cell"));
            const cell = cells.find(c => c.dataset.cellId === "${wallId}");
            cell.click();
          })()
        `);
      }
    }

    // Set up both P1 and P2
    await setupBoard(p1, 'P1');
    await setupBoard(p2, 'P2');

    await p1.takeScreenshot('multiplayer_setup_complete_p1.png');
    await p2.takeScreenshot('multiplayer_setup_complete_p2.png');

    // Click Finish Setup on P1
    console.log('P1: Clicking Finish Setup...');
    await p1.evaluate('document.querySelector(".action-btn.start-btn").click()');
    await new Promise(r => setTimeout(r, 1000));
    
    // Check if P1 is in setup-waiting
    const p1WaitingText = await p1.evaluate('document.querySelector(".instructions h2").textContent');
    console.log(`P1 state instruction after finish: "${p1WaitingText}"`);
    await p1.takeScreenshot('multiplayer_setup_waiting_p1.png');

    // Click Finish Setup on P2
    console.log('P2: Clicking Finish Setup...');
    await p2.evaluate('document.querySelector(".action-btn.start-btn").click()');
    await new Promise(r => setTimeout(r, 2000)); // wait for message exchange

    console.log('--- Play Phase ---');

    // P1 (Host) guesses a winding path of 5 cells first to show some orange paths in multiplayer_playing_p1.png
    const initialGuesses = ["G6", "G5", "G4", "G3", "G2"];
    console.log('P1 (Host): Making initial path guesses...');
    for (const cellId of initialGuesses) {
      await p1.evaluate(`
        (() => {
          const guessBoard = document.querySelectorAll(".board-wrapper")[1];
          const cells = Array.from(guessBoard.querySelectorAll(".cell"));
          const cell = cells.find(c => c.dataset.cellId === "${cellId}");
          cell.click();
        })()
      `);
      await new Promise(r => setTimeout(r, 200));
    }

    const p1PlayText = await p1.evaluate('document.querySelector(".instructions h2").textContent');
    const p2PlayText = await p2.evaluate('document.querySelector(".instructions h2").textContent');
    console.log(`P1 (Host) Instruction: "${p1PlayText}"`);
    console.log(`P2 (Guest) Instruction: "${p2PlayText}"`);

    await p1.takeScreenshot('multiplayer_playing_p1.png');
    await p2.takeScreenshot('multiplayer_playing_p2.png');

    // P1 Turn: Click B2 (wall) on Guess Board
    console.log('P1 (Host): Guessing B2 (wall) on Guess Board...');
    await p1.evaluate(`
      (() => {
        const guessBoard = document.querySelectorAll(".board-wrapper")[1];
        const cells = Array.from(guessBoard.querySelectorAll(".cell"));
        const cell = cells.find(c => c.dataset.cellId === "B2");
        cell.click();
      })()
    `);
    
    await new Promise(r => setTimeout(r, 1000));
    const p1GuessB5Text = await p1.evaluate('document.querySelector(".instructions h2").textContent');
    console.log(`P1 Instruction after B2 guess: "${p1GuessB5Text}"`);

    // Verify P2 shows opponent's guess as dot on their secret board!
    const p2B5Markers = await p2.evaluate(`
      (() => {
        const secretBoard = document.querySelectorAll(".board-wrapper")[0];
        const cell = Array.from(secretBoard.querySelectorAll(".cell")).find(c => c.dataset.cellId === "B2");
        return Array.from(cell.querySelectorAll(".marker")).map(m => m.className);
      })()
    `);
    console.log(`P2 B2 secret cell markers:`, p2B5Markers);
    if (!p2B5Markers.some(m => m.includes('opponent-guess') && m.includes('wall'))) {
      throw new Error("P2 secret board did not render P1's guess wall dot on B2!");
    }

    await p1.takeScreenshot('multiplayer_after_guess_b5_p1.png');
    await p2.takeScreenshot('multiplayer_after_guess_b5_p2.png');

    // P2 Turn: Click B2 (wall) on P1's board to pass turn back to P1
    console.log('P2 (Guest): Guessing B2 (wall) on Guess Board to pass turn back...');
    await p2.evaluate(`
      (() => {
        const guessBoard = document.querySelectorAll(".board-wrapper")[1];
        const cells = Array.from(guessBoard.querySelectorAll(".cell"));
        const cell = cells.find(c => c.dataset.cellId === "B2");
        cell.click();
      })()
    `);
    await new Promise(r => setTimeout(r, 1000));

    // P1 Turn: Click the remaining path cells to connect G7 and C2:
    // Path: G1 -> F1 -> E1 -> D1 -> C1
    const remainingPath = ["G1", "F1", "E1", "D1", "C1"];
    console.log('P1 (Host): Guessing remaining path cells to connect entrance and treasure...');
    for (const cellId of remainingPath) {
      await p1.evaluate(`
        (() => {
          const guessBoard = document.querySelectorAll(".board-wrapper")[1];
          const cells = Array.from(guessBoard.querySelectorAll(".cell"));
          const cell = cells.find(c => c.dataset.cellId === "${cellId}");
          cell.click();
        })()
      `);
      await new Promise(r => setTimeout(r, 200));
    }

    await new Promise(r => setTimeout(r, 2000));
    const p1WinText = await p1.evaluate('document.querySelector(".instructions h2").textContent');
    const p2LossText = await p2.evaluate('document.querySelector(".instructions h2").textContent');
    console.log(`P1 Win message: "${p1WinText}"`);
    console.log(`P2 Loss message: "${p2LossText}"`);

    if (!p1WinText.includes('connected') || !p2LossText.includes('Defeat')) {
      throw new Error("Victory/Defeat screen did not trigger correctly!");
    }

    // Verify P2 shows opponent's final winning guess as dot on their secret board!
    const p2C1Markers = await p2.evaluate(`
      (() => {
        const secretBoard = document.querySelectorAll(".board-wrapper")[0];
        const cell = Array.from(secretBoard.querySelectorAll(".cell")).find(c => c.dataset.cellId === "C1");
        return Array.from(cell.querySelectorAll(".marker")).map(m => m.className);
      })()
    `);
    console.log(`P2 C1 secret cell markers:`, p2C1Markers);
    if (!p2C1Markers.some(m => m.includes('opponent-guess') && m.includes('path'))) {
      throw new Error("P2 secret board did not render P1's final guess path dot on C1!");
    }

    await p1.takeScreenshot('multiplayer_victory_p1.png');
    await p2.takeScreenshot('multiplayer_victory_p2.png');

    // Reset game using Play Again from P1
    console.log('P1: Clicking Play Again...');
    await p1.evaluate('document.querySelector(".action-footer button").click()');
    await new Promise(r => setTimeout(r, 2000));

    const p1ResetCount = await p1.evaluate('document.querySelectorAll(".board").length');
    const p2ResetCount = await p2.evaluate('document.querySelectorAll(".board").length');
    console.log(`Boards Count after Play Again: P1 = ${p1ResetCount}, P2 = ${p2ResetCount}`);

    if (p1ResetCount !== 1 || p2ResetCount !== 1) {
      throw new Error("Boards did not reset back to setup phase on Play Again!");
    }

    await p1.takeScreenshot('multiplayer_after_reset_p1.png');
    await p2.takeScreenshot('multiplayer_after_reset_p2.png');

    console.log('Multiplayer E2E test completed successfully!');
    await cleanup();
  } catch (err) {
    console.error('Multiplayer test failed:', err);
    ws1.close();
    ws2.close();
    process.exit(1);
  }
}

function createClient(ws, name) {
  // Listen for console messages
  ws.addEventListener('message', (event) => {
    try {
      const res = JSON.parse(event.data);
      if (res.method === 'Runtime.consoleAPICalled') {
        const args = res.params.args.map(arg => {
          if (arg.value !== undefined) return arg.value;
          return JSON.stringify(arg);
        }).join(' ');
        console.log(`[BROWSER ${name}] ${args}`);
      }
    } catch (e) {
      // ignore
    }
  });

  return {
    async connect() {
      return new Promise((resolve) => {
        const onOpen = () => {
          ws.send(JSON.stringify({
            id: 999999,
            method: 'Runtime.enable'
          }));
          resolve();
        };
        if (ws.readyState === WebSocket.OPEN) {
          onOpen();
        } else {
          ws.onopen = onOpen;
        }
      });
    },
    async evaluate(expression) {
      return new Promise((resolve, reject) => {
        const id = Math.floor(Math.random() * 1000000);
        const handleMsg = (event) => {
          const res = JSON.parse(event.data);
          if (res.id === id) {
            ws.removeEventListener('message', handleMsg);
            if (res.error) {
              reject(new Error(`${name} error: ${JSON.stringify(res.error)}`));
            } else if (res.result && res.result.subtype === 'error') {
              reject(new Error(`${name} runtime error: ${res.result.description}`));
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
    },
    async takeScreenshot(filename) {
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
  };
}

main().catch(console.error);
