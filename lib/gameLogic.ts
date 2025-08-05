// ==================== TYPES ====================
export interface Position {
  x: number;
  y: number;
}

export interface Player {
  position: Position;
  wallsRemaining: number;
  goalRow: number;
  color: string;
}

export interface Wall {
  id: string;
  x: number;
  y: number;
  orientation: "horizontal" | "vertical";
  type: "placed" | "preview";
}

export interface Move {
  type: "player" | "wall";
  to?: Position;
  x?: number;
  y?: number;
  orientation?: "horizontal" | "vertical";
}

export interface MoveHistoryEntry {
  player: number;
  move: Move;
  timestamp: number;
}

export interface GameState {
  board: (null | "player1" | "player2")[][];
  players: { [key: number]: Player };
  walls: Wall[];
  currentPlayer: number;
  gamePhase: "waiting" | "playing" | "finished";
  winner: number | null;
  moveHistory: MoveHistoryEntry[];
}

// ==================== CONSTANTS ====================
export const GAME_CONSTANTS = {
  BOARD_SIZE: 9,
  INITIAL_WALLS: 10,
  PLAYER_1_START: { x: 4, y: 0 },
  PLAYER_2_START: { x: 4, y: 8 },
  CELL_SIZE: 40,
  WALL_THICKNESS: 8,
  WALL_LENGTH: 88,
} as const;

// ==================== INITIAL STATE ====================
export const createInitialGameState = (): GameState => ({
  board: Array(9)
    .fill(null)
    .map(() => Array(9).fill(null)),

  players: {
    1: {
      position: { x: 4, y: 0 },
      wallsRemaining: 10,
      goalRow: 8,
      color: "#FF6B6B",
    },
    2: {
      position: { x: 4, y: 8 },
      wallsRemaining: 10,
      goalRow: 0,
      color: "#4ECDC4",
    },
  },

  walls: [],
  currentPlayer: 1,
  gamePhase: "waiting",
  winner: null,
  moveHistory: [],
});

// ==================== CORE GAME LOGIC ====================

/**
 * Validates if a player move is legal
 */
export const isValidPlayerMove = (
  fromPos: Position,
  toPos: Position,
  walls: Wall[],
  opponentPos: Position,
): boolean => {
  // Check bounds
  if (toPos.x < 0 || toPos.x >= 9 || toPos.y < 0 || toPos.y >= 9) {
    return false;
  }

  // Can't move to opponent's position
  if (toPos.x === opponentPos.x && toPos.y === opponentPos.y) {
    return false;
  }

  const dx = Math.abs(toPos.x - fromPos.x);
  const dy = Math.abs(toPos.y - fromPos.y);

  // Must move exactly 1 or 2 squares in one direction, or diagonal for jumps
  if ((dx === 1 && dy === 0) || (dx === 0 && dy === 1)) {
    // Normal adjacent move
    return !isPathBlockedByWall(fromPos, toPos, walls);
  }

  if ((dx === 2 && dy === 0) || (dx === 0 && dy === 2)) {
    // Jump move - must jump over opponent
    const middlePos: Position = {
      x: fromPos.x + (toPos.x - fromPos.x) / 2,
      y: fromPos.y + (toPos.y - fromPos.y) / 2,
    };

    // Opponent must be in middle position
    if (middlePos.x !== opponentPos.x || middlePos.y !== opponentPos.y) {
      return false;
    }

    // Check if path to middle and from middle to destination is clear
    return (
      !isPathBlockedByWall(fromPos, middlePos, walls) &&
      !isPathBlockedByWall(middlePos, toPos, walls)
    );
  }

  // Diagonal jump (when direct jump is blocked)
  if (dx === 1 && dy === 1) {
    return isValidDiagonalJump(fromPos, toPos, walls, opponentPos);
  }

  return false;
};

/**
 * Checks if a wall blocks the path between two adjacent cells
 */
export const isPathBlockedByWall = (
  from: Position,
  to: Position,
  walls: Wall[],
): boolean => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;

  for (const wall of walls) {
    if (wall.type !== "placed") continue;

    if (dx === 1) {
      // Moving right
      // Check for vertical wall between cells
      if (
        wall.orientation === "vertical" &&
        wall.x === to.x &&
        (wall.y === from.y || wall.y === from.y - 1)
      ) {
        return true;
      }
    } else if (dx === -1) {
      // Moving left
      if (
        wall.orientation === "vertical" &&
        wall.x === from.x &&
        (wall.y === from.y || wall.y === from.y - 1)
      ) {
        return true;
      }
    } else if (dy === 1) {
      // Moving down
      if (
        wall.orientation === "horizontal" &&
        wall.y === to.y &&
        (wall.x === from.x || wall.x === from.x - 1)
      ) {
        return true;
      }
    } else if (dy === -1) {
      // Moving up
      if (
        wall.orientation === "horizontal" &&
        wall.y === from.y &&
        (wall.x === from.x || wall.x === from.x - 1)
      ) {
        return true;
      }
    }
  }

  return false;
};

/**
 * Validates diagonal jump moves
 */
export const isValidDiagonalJump = (
  from: Position,
  to: Position,
  walls: Wall[],
  opponentPos: Position,
): boolean => {
  // Opponent must be adjacent to starting position
  const toOpponent = {
    x: opponentPos.x - from.x,
    y: opponentPos.y - from.y,
  };

  if (Math.abs(toOpponent.x) + Math.abs(toOpponent.y) !== 1) {
    return false;
  }

  // The direct jump destination
  const directJump: Position = {
    x: from.x + toOpponent.x * 2,
    y: from.y + toOpponent.y * 2,
  };

  // Check if direct jump is blocked or out of bounds
  const directJumpBlocked =
    directJump.x < 0 ||
    directJump.x >= 9 ||
    directJump.y < 0 ||
    directJump.y >= 9 ||
    isPathBlockedByWall(opponentPos, directJump, walls);

  if (directJumpBlocked) {
    // Diagonal move must be perpendicular to opponent direction
    const toDest = { x: to.x - opponentPos.x, y: to.y - opponentPos.y };

    // Check if diagonal move is valid (perpendicular to blocked direction)
    const isValidDiagonal =
      (toOpponent.x === 0 && toDest.y === 0 && Math.abs(toDest.x) === 1) ||
      (toOpponent.y === 0 && toDest.x === 0 && Math.abs(toDest.y) === 1);

    // Also check that the diagonal path isn't blocked
    return isValidDiagonal && !isPathBlockedByWall(opponentPos, to, walls);
  }

  return false;
};

/**
 * Validates wall placement
 */
export const isValidWallPlacement = (
  x: number,
  y: number,
  orientation: "horizontal" | "vertical",
  existingWalls: Wall[],
  players: { [key: number]: Player },
): boolean => {
  // Check bounds - walls are placed between cells
  if (orientation === "horizontal") {
    if (x < 0 || x >= 8 || y < 1 || y >= 9) return false;
  } else {
    if (x < 1 || x >= 9 || y < 0 || y >= 8) return false;
  }

  // Check for overlapping walls
  if (wallOverlaps(x, y, orientation, existingWalls)) {
    return false;
  }

  // Most important: Check if both players can still reach their goals
  const tempWalls: Wall[] = [
    ...existingWalls,
    {
      id: "temp",
      x,
      y,
      orientation,
      type: "placed",
    },
  ];

  return (
    hasPathToGoal(players[1], tempWalls) && hasPathToGoal(players[2], tempWalls)
  );
};

/**
 * Checks if a wall overlaps with existing walls
 */
export const wallOverlaps = (
  x: number,
  y: number,
  orientation: "horizontal" | "vertical",
  walls: Wall[],
): boolean => {
  for (const wall of walls) {
    if (wall.type !== "placed") continue;

    if (wall.orientation === orientation) {
      if (orientation === "horizontal") {
        // Same row, overlapping columns (horizontal walls span 2 cells)
        if (wall.y === y && Math.abs(wall.x - x) < 2) return true;
      } else {
        // Same column, overlapping rows (vertical walls span 2 cells)
        if (wall.x === x && Math.abs(wall.y - y) < 2) return true;
      }
    } else {
      // Different orientations - check intersection at grid points
      if (orientation === "horizontal" && wall.orientation === "vertical") {
        // Horizontal wall intersects vertical wall
        if (wall.x === x + 1 && wall.y === y - 1) return true;
      } else {
        // Vertical wall intersects horizontal wall
        if (wall.y === y + 1 && wall.x === x - 1) return true;
      }
    }
  }
  return false;
};

/**
 * Pathfinding: Check if player can reach their goal using BFS
 */
export const hasPathToGoal = (player: Player, walls: Wall[]): boolean => {
  const queue: Position[] = [{ ...player.position }];
  const visited = new Set<string>();
  visited.add(`${player.position.x},${player.position.y}`);

  while (queue.length > 0) {
    const current = queue.shift()!;

    // Check if reached goal
    if (current.y === player.goalRow) {
      return true;
    }

    // Check all 4 directions
    const directions: Position[] = [
      { x: 0, y: 1 }, // down
      { x: 0, y: -1 }, // up
      { x: 1, y: 0 }, // right
      { x: -1, y: 0 }, // left
    ];

    for (const dir of directions) {
      const next: Position = {
        x: current.x + dir.x,
        y: current.y + dir.y,
      };

      // Check bounds
      if (next.x < 0 || next.x >= 9 || next.y < 0 || next.y >= 9) continue;

      const posKey = `${next.x},${next.y}`;
      if (visited.has(posKey)) continue;

      // Check if path is blocked by wall
      if (!isPathBlockedByWall(current, next, walls)) {
        visited.add(posKey);
        queue.push(next);
      }
    }
  }

  return false;
};

/**
 * Game state update functions
 */
export const makeMove = (
  gameState: GameState,
  playerId: number,
  move: Move,
): GameState => {
  // Create deep copy of game state
  const newState: GameState = {
    ...gameState,
    players: { ...gameState.players },
    walls: [...gameState.walls],
    moveHistory: [...gameState.moveHistory],
  };

  // Deep copy players
  newState.players[playerId] = { ...gameState.players[playerId] };

  if (move.type === "player" && move.to) {
    // Update player position
    newState.players[playerId].position = { ...move.to };

    // Check for winner
    if (move.to.y === newState.players[playerId].goalRow) {
      newState.winner = playerId;
      newState.gamePhase = "finished";
    }
  } else if (
    move.type === "wall" &&
    move.x !== undefined &&
    move.y !== undefined &&
    move.orientation
  ) {
    // Place wall
    newState.walls.push({
      id: `wall-${Date.now()}-${Math.random()}`,
      x: move.x,
      y: move.y,
      orientation: move.orientation,
      type: "placed",
    });

    // Decrease wall count
    newState.players[playerId].wallsRemaining--;
  }

  // Switch turns (only if game is still playing)
  if (newState.gamePhase === "playing") {
    newState.currentPlayer = playerId === 1 ? 2 : 1;
  }

  // Add to move history
  newState.moveHistory.push({
    player: playerId,
    move: { ...move },
    timestamp: Date.now(),
  });

  return newState;
};

/**
 * Get all possible moves for current player
 */
export const getPossibleMoves = (
  gameState: GameState,
  playerId: number,
): Move[] => {
  const player = gameState.players[playerId];
  const opponent = gameState.players[playerId === 1 ? 2 : 1];
  const moves: Move[] = [];

  // Player moves - check all possible directions including jumps
  const directions: Position[] = [
    // Adjacent moves
    { x: 0, y: 1 },
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    // Jump moves
    { x: 0, y: 2 },
    { x: 0, y: -2 },
    { x: 2, y: 0 },
    { x: -2, y: 0 },
    // Diagonal jumps
    { x: 1, y: 1 },
    { x: 1, y: -1 },
    { x: -1, y: 1 },
    { x: -1, y: -1 },
  ];

  for (const dir of directions) {
    const to: Position = {
      x: player.position.x + dir.x,
      y: player.position.y + dir.y,
    };

    if (to.x >= 0 && to.x < 9 && to.y >= 0 && to.y < 9) {
      if (
        isValidPlayerMove(
          player.position,
          to,
          gameState.walls,
          opponent.position,
        )
      ) {
        moves.push({ type: "player", to });
      }
    }
  }

  // Wall moves (if player has walls remaining)
  if (player.wallsRemaining > 0) {
    // Check horizontal walls
    for (let x = 0; x < 8; x++) {
      for (let y = 1; y < 9; y++) {
        if (
          isValidWallPlacement(
            x,
            y,
            "horizontal",
            gameState.walls,
            gameState.players,
          )
        ) {
          moves.push({ type: "wall", x, y, orientation: "horizontal" });
        }
      }
    }

    // Check vertical walls
    for (let x = 1; x < 9; x++) {
      for (let y = 0; y < 8; y++) {
        if (
          isValidWallPlacement(
            x,
            y,
            "vertical",
            gameState.walls,
            gameState.players,
          )
        ) {
          moves.push({ type: "wall", x, y, orientation: "vertical" });
        }
      }
    }
  }

  return moves;
};

/**
 * Check if game is in a valid state
 */
export const isValidGameState = (gameState: GameState): boolean => {
  // Check if both players can reach their goals
  return (
    hasPathToGoal(gameState.players[1], gameState.walls) &&
    hasPathToGoal(gameState.players[2], gameState.walls)
  );
};

/**
 * Get winner if game is finished
 */
export const getWinner = (gameState: GameState): number | null => {
  for (const [playerId, player] of Object.entries(gameState.players)) {
    if (player.position.y === player.goalRow) {
      return parseInt(playerId);
    }
  }
  return null;
};
