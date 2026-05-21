import { useState } from "react";

import Cell from "./Cell";
import Instructions from "./Instructions";

import { createBoard } from "../logic/boardLogic";

import type {
    GameState,
} from "../logic/types";

import {
    getInstruction,
    getNextMarkerType,
} from "../logic/gameFlow";

import { createMarker } from "../logic/markerLogic";

const board = createBoard();

export default function GameBoard() {
    const [state, setState] =
        useState<GameState>({
            markers: [],
            phase: "placing",
            currentMarkerType: "entrance",
            pendingPosition: null,
            wallsPlaced: 0,
        });

    function handleCellClick(id: string) {
        if (state.phase !== "placing") return;

        const hasMarker = state.markers.some(m => m.position === id);
        if (hasMarker) return;

        setState(prev => ({
            ...prev,
            pendingPosition: id,
            phase: "confirming",
        }));
    }

    function handleConfirm() {
        if (!state.pendingPosition) return;

        const newMarker = createMarker(
            state.currentMarkerType,
            state.pendingPosition,
            state.markers.length
        );

        const newWallsPlaced =
            state.currentMarkerType === "wall"
                ? state.wallsPlaced + 1
                : state.wallsPlaced;

        const nextType = getNextMarkerType(
            state.currentMarkerType,
            newWallsPlaced
        );

        setState(prev => ({
            ...prev,
            markers: [
                ...prev.markers,
                newMarker,
            ],
            pendingPosition: null,
            phase: nextType
                ? "placing"
                : "finished",
            currentMarkerType:
                nextType ?? "wall",
            wallsPlaced: newWallsPlaced,
        }));
    }

    function handleCancel() {
        setState(prev => ({
            ...prev,
            pendingPosition: null,
            phase: "placing",
        }));
    }

    return (
        <>
            <Instructions
                text={getInstruction(state)}
                onConfirm={handleConfirm}
                onCancel={handleCancel}
                showConfirm={
                    state.phase === "confirming"
                }
            />

            <div className="board">
                {board.map(cell => (
                    <Cell
                        key={cell.id}
                        cell={cell}
                        markers={state.markers}
                        pendingPosition={
                            state.pendingPosition
                        }
                        onClick={handleCellClick}
                    />
                ))}
            </div>
        </>
    );
}