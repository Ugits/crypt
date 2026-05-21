import { useState } from "react";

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
import { checkPathExists, checkPlayPathConnected, areCellsAdjacent } from "../logic/pathfinding";

const board = createBoard();

export default function GameBoard() {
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

    const hasEntrance = state.markers.some(m => m.type === "entrance");
    const hasTreasure = state.markers.some(m => m.type === "treasure");
    const wallsCount = state.markers.filter(m => m.type === "wall").length;
    const setupReady = hasEntrance && hasTreasure && wallsCount === 15;

    function handleCellClick(id: string) {
        if (state.phase === "finished") return;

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
                    // Move existing entrance
                    newMarkers[entranceIdx] = { ...newMarkers[entranceIdx], position: id };
                } else {
                    // Place new entrance
                    newMarkers.push(createMarker("entrance", id));
                }
                // Auto-advance to treasure
                nextTool = "treasure";
            } else if (prev.activeTool === "treasure") {
                const treasureIdx = prev.markers.findIndex(m => m.type === "treasure");
                if (treasureIdx >= 0) {
                    // Move existing treasure
                    newMarkers[treasureIdx] = { ...newMarkers[treasureIdx], position: id };
                } else {
                    // Place new treasure
                    newMarkers.push(createMarker("treasure", id));
                }
                // Auto-advance to wall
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
        if (state.phase === "finished") return;
        setSetupError("");
        setState(prev => ({
            ...prev,
            activeTool: tool,
        }));
    }

    function handleFinishSetup() {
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
    }

    function handlePlayCellClick(id: string) {
        if (gameWon) return;

        const existingMarker = playMarkers.find(m => m.position === id);
        
        if (existingMarker) {
            return;
        }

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
    }

    function handlePlayAgain() {
        setState(prev => ({
            ...prev,
            markers: [],
            phase: "setup",
            activeTool: "entrance",
        }));
        setPlayMarkers([]);
        setGameWon(false);
        setPlayMessage("");
        setSetupError("");
    }

    return (
        <div className="app-layout">
            <header className="header">
                <h1 className="title">sphinx</h1>
            </header>

            <div className="board-area">
                {/* Left Board: Setup Board */}
                <div className="board-wrapper">
                    {state.phase === "finished" && <h3 className="board-title">Setup Board (Secret)</h3>}
                    <div className={`board ${state.phase === "finished" ? "finished" : ""}`}>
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
                            return (
                                <Cell
                                    key={cell.id}
                                    cell={cell}
                                    markers={state.markers}
                                    onClick={state.phase === "setup" ? handleCellClick : () => {}}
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

                {/* Right Board: Play Board */}
                {state.phase === "finished" && (
                    <div className="board-wrapper">
                        <h3 className="board-title">Play Board</h3>
                        <div className={`board ${gameWon ? "finished" : ""}`}>
                            {board.map(cell => (
                                <Cell
                                    key={cell.id}
                                    cell={cell}
                                    markers={playMarkers}
                                    onClick={handlePlayCellClick}
                                />
                            ))}
                        </div>
                    </div>
                )}
            </div>

            <div className="footer-area">
                <Instructions 
                    text={state.phase === "setup" ? (setupError || getSetupInstruction(state.markers, state.activeTool)) : playMessage} 
                    isError={state.phase === "setup" && !!setupError}
                />
                
                <div className="action-footer">
                    {state.phase === "setup" ? (
                        <button
                            className="action-btn start-btn"
                            onClick={handleFinishSetup}
                            style={{ visibility: setupReady ? "visible" : "hidden" }}
                        >
                            Start Game
                        </button>
                    ) : (
                        gameWon && (
                            <button className="action-btn start-btn" onClick={handlePlayAgain}>
                                Play Again
                            </button>
                        )
                    )}
                </div>
            </div>
        </div>
    );
}