import { useState } from "react";

import Cell from "./Cell";
import Instructions from "./Instructions";

import { createBoard } from "../logic/boardLogic";

import type {
    GameState,
    MarkerType,
} from "../logic/types";

import {
    getSetupInstruction,
} from "../logic/gameFlow";

import { createMarker } from "../logic/markerLogic";

const board = createBoard();

export default function GameBoard() {
    const [state, setState] =
        useState<GameState>({
            markers: [],
            phase: "setup",
            activeTool: "entrance",
        });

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
            return;
        }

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
                    newMarkers.push(createMarker("entrance", id, prev.markers.length));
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
                    newMarkers.push(createMarker("treasure", id, prev.markers.length));
                }
                // Auto-advance to wall
                nextTool = "wall";
            } else if (prev.activeTool === "wall") {
                const currentWalls = prev.markers.filter(m => m.type === "wall").length;
                if (currentWalls < 15) {
                    newMarkers.push(createMarker("wall", id, prev.markers.length));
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
        setState(prev => ({
            ...prev,
            activeTool: tool,
        }));
    }

    function handleFinishSetup() {
        setState(prev => ({
            ...prev,
            phase: "finished",
        }));
    }

    function handleEditSetup() {
        setState(prev => ({
            ...prev,
            phase: "setup",
        }));
    }

    return (
        <div className="game-container">
            <Instructions text={getSetupInstruction(state.markers, state.activeTool)} />

            {state.phase === "setup" && (
                <div className="tool-selector">
                    <button
                        className={`tool-btn entrance-btn ${state.activeTool === "entrance" ? "active" : ""}`}
                        onClick={() => selectTool("entrance")}
                    >
                        Entrance ({hasEntrance ? "1" : "0"}/1)
                    </button>
                    <button
                        className={`tool-btn treasure-btn ${state.activeTool === "treasure" ? "active" : ""}`}
                        onClick={() => selectTool("treasure")}
                    >
                        Treasure ({hasTreasure ? "1" : "0"}/1)
                    </button>
                    <button
                        className={`tool-btn wall-btn ${state.activeTool === "wall" ? "active" : ""}`}
                        onClick={() => selectTool("wall")}
                    >
                        Wall ({wallsCount}/15)
                    </button>
                </div>
            )}

            <div className={`board ${state.phase === "finished" ? "finished" : ""}`}>
                {board.map(cell => (
                    <Cell
                        key={cell.id}
                        cell={cell}
                        markers={state.markers}
                        onClick={handleCellClick}
                    />
                ))}
            </div>

            <div className="action-footer">
                {setupReady && state.phase === "setup" && (
                    <button className="action-btn start-btn" onClick={handleFinishSetup}>
                        Start Game
                    </button>
                )}
                {state.phase === "finished" && (
                    <button className="action-btn edit-btn" onClick={handleEditSetup}>
                        Edit Setup
                    </button>
                )}
            </div>
        </div>
    );
}