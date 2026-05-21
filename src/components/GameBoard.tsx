import { useState, useEffect, useRef } from "react";
import { Peer } from "peerjs";
import type { DataConnection } from "peerjs";

import Cell from "./Cell";
import Instructions from "./Instructions";

import { createBoard } from "../logic/boardLogic";

import type {
    GameState,
    MarkerType,
    Marker,
} from "../logic/types";

import {
    getSetupInstruction,
} from "../logic/gameFlow";

import { createMarker } from "../logic/markerLogic";
import { checkPathExists, checkPlayPathConnected, areCellsAdjacent, getPathVariant } from "../logic/pathfinding";

const board = createBoard();
const ROOM_PREFIX = "crypt-game-";

function generateRoomCode(): string {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let result = "";
    for (let i = 0; i < 5; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

export default function GameBoard() {
    const [gameMode, setGameMode] = useState<"solo" | "multiplayer" | null>(null);

    const [state, setState] =
        useState<GameState>({
            markers: [],
            phase: "setup",
            activeTool: "entrance",
        });

    const [playMarkers, setPlayMarkers] = useState<Marker[]>([]);
    const [gameWon, setGameWon] = useState<boolean>(false);
    const [playMessage, setPlayMessage] = useState<string>("");
    const [setupError, setSetupError] = useState<string>("");

    // PeerJS states
    const [peer, setPeer] = useState<Peer | null>(null);
    const [conn, setConn] = useState<DataConnection | null>(null);
    const [roomCode, setRoomCode] = useState<string>("");
    const [joinCode, setJoinCode] = useState<string>("");
    const [role, setRole] = useState<"host" | "guest" | null>(null);

    // Copy room code states
    const [copied, setCopied] = useState<boolean>(false);

    // Opponent secrets and guesses
    const [opponentSecret, setOpponentSecret] = useState<Marker[]>([]);
    const [opponentGuesses, setOpponentGuesses] = useState<Marker[]>([]);
    const [isOpponentReady, setIsOpponentReady] = useState<boolean>(false);

    // Clean up PeerJS instances on unmount using refs to avoid closing on state updates
    const connRef = useRef<DataConnection | null>(null);
    const peerRef = useRef<Peer | null>(null);

    useEffect(() => {
        connRef.current = conn;
    }, [conn]);

    useEffect(() => {
        peerRef.current = peer;
    }, [peer]);

    const handleIncomingDataRef = useRef(handleIncomingData);
    useEffect(() => {
        handleIncomingDataRef.current = handleIncomingData;
    });

    useEffect(() => {
        return () => {
            if (connRef.current) connRef.current.close();
            if (peerRef.current) peerRef.current.destroy();
        };
    }, []);

    const handleCopyCode = async () => {
        try {
            await navigator.clipboard.writeText(roomCode);
            setCopied(true);
            setTimeout(() => {
                setCopied(false);
            }, 2000);
        } catch (err) {
            console.error("Failed to copy code:", err);
        }
    };

    const hasEntrance = state.markers.some(m => m.type === "entrance");
    const hasTreasure = state.markers.some(m => m.type === "treasure");
    const wallsCount = state.markers.filter(m => m.type === "wall").length;
    const setupReady = hasEntrance && hasTreasure && wallsCount === 15;

    // Host Room
    function handleHostGame() {
        const code = generateRoomCode();
        setRole("host");
        setGameMode("multiplayer");
        setSetupError("");

        const newPeer = new Peer(`${ROOM_PREFIX}${code}`);
        setPeer(newPeer);

        newPeer.on("open", () => {
            console.log("Host Peer ID:", newPeer.id);
            setRoomCode(code);
        });

        newPeer.on("connection", (connection) => {
            console.log("Guest connected to host.");
            setupConnection(connection);
        });

        newPeer.on("error", (err) => {
            console.error("PeerJS host error:", err);
            setSetupError("Failed to host room. Please try again.");
            setRoomCode("");
            setGameMode(null);
            newPeer.destroy();
        });
    }

    // Join Room
    function handleJoinGame() {
        if (joinCode.length !== 5) return;
        setRole("guest");
        setGameMode("multiplayer");
        setRoomCode(joinCode);
        setSetupError("");

        const newPeer = new Peer();
        setPeer(newPeer);

        newPeer.on("open", () => {
            console.log("Guest Peer ID:", newPeer.id);
            const connection = newPeer.connect(`${ROOM_PREFIX}${joinCode}`);
            setupConnection(connection);
        });

        newPeer.on("error", (err) => {
            console.error("PeerJS guest error:", err);
            setSetupError("Failed to connect. Please verify room code.");
            setGameMode(null);
            newPeer.destroy();
        });
    }

    // Setup network connections
    function setupConnection(connection: DataConnection) {
        const handleOpen = () => {
            console.log("WebRTC P2P Connection opened.");
            setConn(connection);
            setState(prev => ({
                ...prev,
                phase: "setup",
            }));
            setSetupError("");
        };

        if (connection.open) {
            handleOpen();
        } else {
            connection.on("open", handleOpen);
        }

        connection.on("data", (data) => {
            handleIncomingDataRef.current(data);
        });

        connection.on("close", () => {
            console.log("WebRTC Connection closed.");
            setSetupError("Opponent disconnected.");
            handleCancelConnection();
        });

        connection.on("error", (err) => {
            console.error("Connection error:", err);
            setSetupError("Connection error. Returning to lobby.");
            handleCancelConnection();
        });
    }

    // Handle cancel or leave
    function handleCancelConnection() {
        if (conn) conn.close();
        if (peer) peer.destroy();
        setPeer(null);
        setConn(null);
        setGameMode(null);
        setRole(null);
        setRoomCode("");
        setJoinCode("");
        setOpponentSecret([]);
        setOpponentGuesses([]);
        setIsOpponentReady(false);
        setPlayMarkers([]);
        setGameWon(false);
        setPlayMessage("");
        setState({
            markers: [],
            phase: "setup",
            activeTool: "entrance",
        });
        setCopied(false);
    }

    // Handle incoming P2P WebRTC data
    function handleIncomingData(data: unknown) {
        if (!data || typeof data !== "object") return;
        const msg = data as {
            type?: string;
            markers?: Marker[];
            position?: string;
            isWall?: boolean;
            nextTurn?: boolean;
        };

        switch (msg.type) {
            case "ready": {
                const opponentMarkers = msg.markers || [];
                setOpponentSecret(opponentMarkers);
                setIsOpponentReady(true);

                if (state.phase === "setup-waiting") {
                    const initialGuesses = opponentMarkers.filter(
                        m => m.type === "entrance" || m.type === "treasure"
                    );
                    setPlayMarkers(initialGuesses);

                    if (role === "host") {
                        setPlayMessage("Your turn! Guess the path on your opponent's board.");
                        setState(prev => ({
                            ...prev,
                            phase: "playing",
                        }));
                    } else {
                        setPlayMessage("Opponent's turn. Waiting for their guess...");
                        setState(prev => ({
                            ...prev,
                            phase: "playing-waiting",
                        }));
                    }
                }
                break;
            }

            case "guess": {
                const position = msg.position || "";
                const isWall = !!msg.isWall;
                const nextTurn = !!msg.nextTurn;
                const typeSuffix = isWall ? "wall" : "path";
                const newGuess: Marker = {
                    id: `opponent-guess-${position}`,
                    type: `opponent-guess ${typeSuffix}` as MarkerType,
                    position,
                };

                setOpponentGuesses(prev => [...prev, newGuess]);

                if (nextTurn) {
                    if (state.phase === "playing-waiting") {
                        setPlayMessage("Your turn! Guess the path on your opponent's board.");
                        setState(prev => ({
                            ...prev,
                            phase: "playing",
                        }));
                    }
                } else {
                    setPlayMessage("Opponent guessed a path. They are guessing again...");
                }
                break;
            }

            case "victory": {
                const position = msg.position || "";
                if (position) {
                    const newGuess: Marker = {
                        id: `opponent-guess-${position}`,
                        type: "opponent-guess path",
                        position,
                    };
                    setOpponentGuesses(prev => [...prev, newGuess]);
                }
                setGameWon(true);
                setPlayMessage("Defeat! Opponent connected their path first!");
                setState(prev => ({
                    ...prev,
                    phase: "finished",
                }));
                break;
            }

            case "play-again": {
                setPlayMarkers([]);
                setOpponentSecret([]);
                setOpponentGuesses([]);
                setIsOpponentReady(false);
                setGameWon(false);
                setPlayMessage("");
                setSetupError("");
                setState({
                    markers: [],
                    phase: "setup",
                    activeTool: "entrance",
                });
                break;
            }
        }
    }

    function handleCellClick(id: string) {
        if (state.phase !== "setup") return;

        const existingMarker = state.markers.find(m => m.position === id);

        if (existingMarker) {
            // Remove the existing marker
            setState(prev => ({
                ...prev,
                markers: prev.markers.filter(m => m.id !== existingMarker.id),
                activeTool: existingMarker.type,
            }));
            setSetupError("");
            return;
        }

        const entranceMarker = state.markers.find(m => m.type === "entrance");
        const treasureMarker = state.markers.find(m => m.type === "treasure");
        const wallMarkers = state.markers.filter(m => m.type === "wall");
        const wallPositions = new Set(wallMarkers.map(m => m.position));

        if (state.activeTool === "entrance") {
            const isEdge = id.startsWith("A") || id.startsWith("G") || id.endsWith("1") || id.endsWith("7");
            if (!isEdge) {
                setSetupError("The entrance must be on the edge of the board!");
                return;
            }
            if (treasureMarker) {
                if (areCellsAdjacent(id, treasureMarker.position)) {
                    setSetupError("The entrance cannot be placed adjacent to the treasure!");
                    return;
                }
                const pathExists = checkPathExists(id, treasureMarker.position, wallPositions);
                if (!pathExists) {
                    setSetupError("Cannot place entrance here: it blocks all paths to the treasure!");
                    return;
                }
            }
        } else if (state.activeTool === "treasure") {
            if (entranceMarker) {
                if (areCellsAdjacent(entranceMarker.position, id)) {
                    setSetupError("The treasure cannot be placed adjacent to the entrance!");
                    return;
                }
                const pathExists = checkPathExists(entranceMarker.position, id, wallPositions);
                if (!pathExists) {
                    setSetupError("Cannot place treasure here: it blocks all paths from the entrance!");
                    return;
                }
            }
        } else if (state.activeTool === "wall") {
            const currentWalls = state.markers.filter(m => m.type === "wall").length;
            if (currentWalls < 15) {
                const newWalls = new Set(wallPositions);
                newWalls.add(id);
                if (entranceMarker && treasureMarker) {
                    const pathExists = checkPathExists(entranceMarker.position, treasureMarker.position, newWalls);
                    if (!pathExists) {
                        setSetupError("Cannot place wall here: it blocks all paths from entrance to treasure!");
                        return;
                    }
                }
            }
        }

        setSetupError("");

        // Place a new marker based on activeTool
        setState(prev => {
            let nextTool = prev.activeTool;
            const newMarkers = [...prev.markers];

            if (prev.activeTool === "entrance") {
                const entranceIdx = prev.markers.findIndex(m => m.type === "entrance");
                if (entranceIdx >= 0) {
                    newMarkers[entranceIdx] = { ...newMarkers[entranceIdx], position: id };
                } else {
                    newMarkers.push(createMarker("entrance", id));
                }
                nextTool = "treasure";
            } else if (prev.activeTool === "treasure") {
                const treasureIdx = prev.markers.findIndex(m => m.type === "treasure");
                if (treasureIdx >= 0) {
                    newMarkers[treasureIdx] = { ...newMarkers[treasureIdx], position: id };
                } else {
                    newMarkers.push(createMarker("treasure", id));
                }
                nextTool = "wall";
            } else if (prev.activeTool === "wall") {
                const currentWalls = prev.markers.filter(m => m.type === "wall").length;
                if (currentWalls < 15) {
                    newMarkers.push(createMarker("wall", id));
                }
            }

            return {
                ...prev,
                markers: newMarkers,
                activeTool: nextTool,
            };
        });
    }

    function selectTool(tool: MarkerType) {
        if (state.phase !== "setup") return;
        setSetupError("");
        setState(prev => ({
            ...prev,
            activeTool: tool,
        }));
    }

    function handleFinishSetup() {
        if (gameMode === "solo") {
            const entrance = state.markers.find(m => m.type === "entrance");
            const treasure = state.markers.find(m => m.type === "treasure");

            const initialPlayMarkers: Marker[] = [];
            if (entrance) initialPlayMarkers.push({ ...entrance });
            if (treasure) initialPlayMarkers.push({ ...treasure });

            setPlayMarkers(initialPlayMarkers);

            const isAlreadyConnected = entrance && treasure && checkPlayPathConnected(entrance.position, treasure.position, new Set<string>());
            if (isAlreadyConnected) {
                setGameWon(true);
                setPlayMessage("Congratulations! You connected the entrance to the treasure!");
            } else {
                setGameWon(false);
                setPlayMessage("Find the path from the entrance to the treasure! Click cells on the play board.");
            }

            setState(prev => ({
                ...prev,
                phase: "finished",
            }));
            return;
        }

        // Multiplayer Finish Setup
        if (conn) {
            conn.send({ type: "ready", markers: state.markers });

            if (isOpponentReady) {
                const initialGuesses = opponentSecret.filter(
                    m => m.type === "entrance" || m.type === "treasure"
                );
                setPlayMarkers(initialGuesses);

                if (role === "host") {
                    setPlayMessage("Your turn! Guess the path on your opponent's board.");
                    setState(prev => ({
                        ...prev,
                        phase: "playing",
                    }));
                } else {
                    setPlayMessage("Opponent's turn. Waiting for their guess...");
                    setState(prev => ({
                        ...prev,
                        phase: "playing-waiting",
                    }));
                }
            } else {
                setState(prev => ({
                    ...prev,
                    phase: "setup-waiting",
                }));
            }
        }
    }

    function handlePlayCellClick(id: string) {
        if (gameMode === "solo") {
            if (gameWon) return;

            const existingMarker = playMarkers.find(m => m.position === id);
            if (existingMarker) return;

            const hasSecretWall = state.markers.some(m => m.type === "wall" && m.position === id);

            if (hasSecretWall) {
                const wallMarker = createMarker("wall", id);
                setPlayMarkers(prev => [...prev, wallMarker]);
                setPlayMessage(`Ouch! You hit a wall at ${id}!`);
            } else {
                const pathMarker = createMarker("path", id);
                setPlayMarkers(prev => [...prev, pathMarker]);

                const entrance = state.markers.find(m => m.type === "entrance")?.position;
                const treasure = state.markers.find(m => m.type === "treasure")?.position;

                if (entrance && treasure) {
                    const nextPaths = new Set(
                        playMarkers.filter(m => m.type === "path").map(m => m.position)
                    );
                    nextPaths.add(id);

                    if (checkPlayPathConnected(entrance, treasure, nextPaths)) {
                        setGameWon(true);
                        setPlayMessage("Congratulations! You connected the entrance to the treasure!");
                    } else {
                        setPlayMessage("Path is clear. Keep going!");
                    }
                } else {
                    setPlayMessage("Path is clear. Keep going!");
                }
            }
            return;
        }

        // Multiplayer guessing logic
        if (state.phase !== "playing" || gameWon) return;

        const existing = playMarkers.find(m => m.position === id);
        if (existing) return;

        const hasSecretWall = opponentSecret.some(m => m.type === "wall" && m.position === id);

        if (hasSecretWall) {
            const wallMarker = createMarker("wall", id);
            setPlayMarkers(prev => [...prev, wallMarker]);
            setPlayMessage(`Ouch! You hit a wall at ${id}! Pass turn.`);

            setState(prev => ({
                ...prev,
                phase: "playing-waiting",
            }));
            setPlayMessage("Opponent's turn. Waiting for their guess...");

            if (conn) {
                conn.send({
                    type: "guess",
                    position: id,
                    isWall: true,
                    nextTurn: true,
                });
            }
        } else {
            const pathMarker = createMarker("path", id);
            const updatedMarkers = [...playMarkers, pathMarker];
            setPlayMarkers(updatedMarkers);
            setPlayMessage(`Path is clear at ${id}! Guess again.`);

            const entrancePos = opponentSecret.find(m => m.type === "entrance")?.position;
            const treasurePos = opponentSecret.find(m => m.type === "treasure")?.position;

            if (entrancePos && treasurePos) {
                const nextPaths = new Set(
                    updatedMarkers.filter(m => m.type === "path").map(m => m.position)
                );

                if (checkPlayPathConnected(entrancePos, treasurePos, nextPaths)) {
                    setGameWon(true);
                    setPlayMessage("Congratulations! You connected the entrance to the treasure!");
                    setState(prev => ({
                        ...prev,
                        phase: "finished",
                    }));
                    if (conn) {
                        conn.send({ type: "victory", position: id });
                    }
                    return;
                }
            }

            if (conn) {
                conn.send({
                    type: "guess",
                    position: id,
                    isWall: false,
                    nextTurn: false,
                });
            }
        }
    }

    function handlePlayAgain() {
        if (gameMode === "solo") {
            setState({
                markers: [],
                phase: "setup",
                activeTool: "entrance",
            });
            setPlayMarkers([]);
            setGameWon(false);
            setPlayMessage("");
            setSetupError("");
            return;
        }

        // Multiplayer reset
        if (conn) {
            conn.send({ type: "play-again" });
        }
        setPlayMarkers([]);
        setOpponentSecret([]);
        setOpponentGuesses([]);
        setIsOpponentReady(false);
        setGameWon(false);
        setPlayMessage("");
        setSetupError("");
        setState({
            markers: [],
            phase: "setup",
            activeTool: "entrance",
        });
    }

    // Lobby dashboard view
    if (gameMode === null) {
        return (
            <div className="app-layout">
                <header className="header">
                    <h1 className="title">crypt</h1>
                </header>

                <div className="lobby-container">
                    <h2 className="lobby-title">Crypt Maze Game</h2>
                    <p className="lobby-subtitle">Build a secret maze and guess your friend's path before they guess yours!</p>

                    <div className="lobby-cards">
                        <div className="lobby-card">
                            <h3>Solo Mode</h3>
                            <p>Practice building and solving mazes by yourself.</p>
                            <button className="action-btn start-btn lobby-btn solo-btn" onClick={() => setGameMode("solo")}>
                                Play Solo
                            </button>
                        </div>

                        <div className="lobby-card">
                            <h3>Host Game</h3>
                            <p>Create a game room and invite a friend.</p>
                            <button className="action-btn start-btn" onClick={handleHostGame}>
                                Host Room
                            </button>
                        </div>

                        <div className="lobby-card">
                            <h3>Join Game</h3>
                            <p>Enter a 5-letter room code to join your friend.</p>
                            <input
                                className="lobby-input"
                                type="text"
                                placeholder="CODE"
                                maxLength={5}
                                value={joinCode}
                                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                            />
                            <button className="action-btn start-btn" onClick={handleJoinGame} disabled={joinCode.length !== 5}>
                                Join Room
                            </button>
                        </div>
                    </div>
                    {setupError && <div className="alert-message">{setupError}</div>}
                </div>
            </div>
        );
    }

    // Waiting connection screen
    if (gameMode === "multiplayer" && !conn) {
        const isCreatingRoom = role === "host" && !roomCode;
        return (
            <div className="app-layout">
                <header className="header">
                    <h1 className="title">crypt</h1>
                </header>

                <div className="transition-screen">
                    {isCreatingRoom ? (
                        <>
                            <h2>Creating Room...</h2>
                            <div className="waiting-spinner" />
                            <p className="lobby-subtitle">Setting up connection server...</p>
                        </>
                    ) : role === "host" ? (
                        <>
                            <h2>Room Created</h2>
                            <p>Share this code with your friend to connect:</p>
                            <div className="room-code-container">
                                <div
                                    className="room-code-badge"
                                    onClick={handleCopyCode}
                                    style={{ cursor: "pointer" }}
                                    title="Click to copy room code"
                                >
                                    {roomCode}
                                </div>
                                <button
                                    className="copy-option-btn"
                                    onClick={handleCopyCode}
                                >
                                    {copied ? "✓ Copied!" : "📋 Copy Code"}
                                </button>
                            </div>
                            <div className="waiting-spinner" />
                            <p className="lobby-subtitle">Waiting for player 2 to join...</p>
                        </>
                    ) : (
                        <>
                            <h2>Connecting to Room</h2>
                            <p>Joining room code: <strong>{roomCode}</strong></p>
                            <div className="waiting-spinner" />
                        </>
                    )}
                    <button
                        className="action-btn edit-btn"
                        onClick={handleCancelConnection}
                        style={{ marginTop: "16px" }}
                    >
                        Cancel & Return to Lobby
                    </button>
                </div>
            </div>
        );
    }

    // Compute directional footstep variants for all play-board path markers.
    // All path positions form the connection graph; entrance + treasure positions
    // count as neighbors so the first step adjacent to the entrance orients correctly.
    // The last-placed path marker always gets the "end" (stopping) variant.
    const playPathPositions = new Set(
        playMarkers.filter(m => m.type === "path").map(m => m.position)
    );
    const playEntrancePos = playMarkers.find(m => m.type === "entrance")?.position;
    const playTreasurePos = playMarkers.find(m => m.type === "treasure")?.position;
    const lastPathPos = [...playMarkers].reverse().find(m => m.type === "path")?.position;

    const playMarkersWithVariants = playMarkers.map(m => {
        if (m.type !== "path") return m;
        const variant = m.position === lastPathPos
            ? "end"
            : getPathVariant(m.position, playPathPositions, playEntrancePos, playTreasurePos);
        return { ...m, variant };
    });

    return (
        <div className="app-layout">
            <header className="header">
                <h1 className="title">crypt</h1>
                {gameMode === "multiplayer" && (
                    <div className="header-status">
                        <span className="status-badge">Room: {roomCode}</span>
                        <span className={`player-tag ${role === "host" ? "p1" : "p2"}`}>
                            {role === "host" ? "P1 (Host)" : "P2 (Guest)"}
                        </span>
                    </div>
                )}
            </header>

            <div className="board-area">
                {/* Left Board: Setup Board */}
                <div className="board-wrapper">
                    {state.phase !== "setup" && <h3 className="board-title">Your Secret Board</h3>}
                    <div className={`board ${state.phase !== "setup" ? "finished" : ""}`}>
                        {board.map(cell => {
                            const isEntranceTool = state.activeTool === "entrance";
                            const isEdge = cell.id.startsWith("A") || cell.id.startsWith("G") || cell.id.endsWith("1") || cell.id.endsWith("7");

                            let blocksPath = false;

                            const entranceMarker = state.markers.find(m => m.type === "entrance");
                            const treasureMarker = state.markers.find(m => m.type === "treasure");
                            const wallMarkers = state.markers.filter(m => m.type === "wall");
                            const wallPositions = new Set(wallMarkers.map(m => m.position));

                            const hasExisting = state.markers.some(m => m.position === cell.id);

                            if (!hasExisting) {
                                if (state.activeTool === "entrance" && treasureMarker) {
                                    const isAdjacent = areCellsAdjacent(cell.id, treasureMarker.position);
                                    blocksPath = isEdge && (isAdjacent || !checkPathExists(cell.id, treasureMarker.position, wallPositions));
                                } else if (state.activeTool === "treasure" && entranceMarker) {
                                    const isAdjacent = areCellsAdjacent(entranceMarker.position, cell.id);
                                    blocksPath = isAdjacent || !checkPathExists(entranceMarker.position, cell.id, wallPositions);
                                } else if (state.activeTool === "wall" && entranceMarker && treasureMarker) {
                                    const testWalls = new Set(wallPositions);
                                    testWalls.add(cell.id);
                                    blocksPath = !checkPathExists(entranceMarker.position, treasureMarker.position, testWalls);
                                }
                            }

                            const disabledPlacement = (isEntranceTool && !isEdge) || blocksPath;
                            const cellMarkers = state.phase === "setup"
                                ? state.markers
                                : [...state.markers, ...opponentGuesses];

                            return (
                                <Cell
                                    key={cell.id}
                                    cell={cell}
                                    markers={cellMarkers}
                                    onClick={state.phase === "setup" ? handleCellClick : () => { }}
                                    disabledPlacement={state.phase === "setup" && disabledPlacement}
                                />
                            );
                        })}
                    </div>
                </div>

                {/* Setup Tool Selector */}
                {state.phase === "setup" && (
                    <div className="tool-selector">
                        <button
                            className={`tool-btn entrance-btn ${state.activeTool === "entrance" ? "active" : ""}`}
                            onClick={() => selectTool("entrance")}
                            title="Entrance Marker"
                        >
                            <span className="marker-dot entrance" />
                            <span className="tool-count">X {hasEntrance ? "0" : "1"}</span>
                        </button>
                        <button
                            className={`tool-btn treasure-btn ${state.activeTool === "treasure" ? "active" : ""}`}
                            onClick={() => selectTool("treasure")}
                            title="Treasure Marker"
                        >
                            <span className="marker-dot treasure" />
                            <span className="tool-count">X {hasTreasure ? "0" : "1"}</span>
                        </button>
                        <button
                            className={`tool-btn wall-btn ${state.activeTool === "wall" ? "active" : ""}`}
                            onClick={() => selectTool("wall")}
                            title="Wall Marker"
                        >
                            <span className="marker-dot wall" />
                            <span className="tool-count">X {15 - wallsCount}</span>
                        </button>
                    </div>
                )}

                {/* Right Board / Setup Waiting / Finished / Play Board */}
                {gameMode === "solo" && state.phase === "finished" && (
                    <div className="board-wrapper">
                        <h3 className="board-title">Play Board</h3>
                        <div className={`board ${gameWon ? "finished" : ""}`}>
                            {board.map(cell => (
                                <Cell
                                    key={cell.id}
                                    cell={cell}
                                    markers={playMarkersWithVariants}
                                    onClick={handlePlayCellClick}
                                />
                            ))}
                        </div>
                    </div>
                )}

                {gameMode === "multiplayer" && state.phase === "setup-waiting" && (
                    <div className="setup-waiting-overlay">
                        <div className="lobby-card" style={{ padding: "32px", width: "100%", maxWidth: "320px", boxSizing: "border-box" }}>
                            <h3>Setup Completed!</h3>
                            <div className="waiting-spinner" style={{ margin: "16px auto" }} />
                            <p className="lobby-subtitle" style={{ margin: 0 }}>Waiting for opponent to finish setup...</p>
                        </div>
                    </div>
                )}

                {gameMode === "multiplayer" && (state.phase === "playing" || state.phase === "playing-waiting") && (
                    <div className="board-wrapper">
                        <h3 className="board-title">Guess Board</h3>
                        <div className={`board ${state.phase === "playing-waiting" ? "finished" : ""}`}>
                            {board.map(cell => (
                                <Cell
                                    key={cell.id}
                                    cell={cell}
                                    markers={playMarkersWithVariants}
                                    onClick={handlePlayCellClick}
                                />
                            ))}
                        </div>
                    </div>
                )}

                {gameMode === "multiplayer" && state.phase === "finished" && (
                    <div className="board-wrapper">
                        <h3 className="board-title">Opponent's Secret Board</h3>
                        <div className="board finished">
                            {board.map(cell => (
                                <Cell
                                    key={cell.id}
                                    cell={cell}
                                    markers={[
                                        ...opponentSecret,
                                        ...playMarkersWithVariants.filter(m => m.type === "path")
                                    ]}
                                    onClick={() => { }}
                                />
                            ))}
                        </div>
                    </div>
                )}
            </div>

            <div className="footer-area">
                <Instructions
                    text={
                        state.phase === "setup"
                            ? (setupError || getSetupInstruction(state.markers, state.activeTool))
                            : (state.phase === "setup-waiting" ? "Waiting for opponent to finish setup..." : playMessage)
                    }
                    isError={state.phase === "setup" && !!setupError}
                />

                <div className="action-footer">
                    {state.phase === "setup" ? (
                        <button
                            className="action-btn start-btn"
                            onClick={handleFinishSetup}
                            style={{ visibility: setupReady ? "visible" : "hidden" }}
                        >
                            {gameMode === "solo" ? "Start Game" : "Finish Setup"}
                        </button>
                    ) : (
                        <div style={{ display: "flex", gap: "16px" }}>
                            {gameWon && (
                                <button className="action-btn start-btn" onClick={handlePlayAgain}>
                                    Play Again
                                </button>
                            )}
                            {gameMode === "multiplayer" && (
                                <button className="action-btn edit-btn" onClick={handleCancelConnection}>
                                    Leave Room
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}