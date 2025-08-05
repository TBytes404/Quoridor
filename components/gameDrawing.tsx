import React, { useState, useCallback } from "react";
import {
  View,
  Dimensions,
  StyleSheet,
  PanResponder,
  Text,
  GestureResponderEvent,
  PanResponderGestureState,
} from "react-native";
import Svg, {
  Rect,
  Circle,
  Line,
  G,
  Defs,
  LinearGradient,
  Stop,
} from "react-native-svg";
import {
  GameState,
  Position,
  Wall,
  Move,
  Player,
  isValidPlayerMove,
  isValidWallPlacement,
  getPossibleMoves,
  GAME_CONSTANTS,
} from "../lib/gameLogic";

// ==================== TYPES ====================
interface DragState {
  isDragging: boolean;
  dragType: "player" | "wall" | null;
  startPos: Position | WallPlacement | null;
  currentPos: Position | null;
  wallOrientation: "horizontal" | "vertical" | null;
}

interface WallPlacement {
  x: number;
  y: number;
  orientation: "horizontal" | "vertical";
}

interface WallRenderProps {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface GameBoardProps {
  gameState: GameState;
  onPlayerMove: (position: Position) => void;
  onWallPlace: (wallPlacement: WallPlacement) => void;
  currentPlayerId: number;
  isInteractive?: boolean;
}

interface GridLinesProps {
  boardSize: number;
  cellSize: number;
}

interface GoalLinesProps {
  boardSize: number;
  cellSize: number;
}

interface WallsLayerProps {
  walls: Wall[];
  cellSize: number;
  wallThickness: number;
}

interface WallPreviewProps {
  wallPlacement: WallPlacement;
  cellSize: number;
  wallThickness: number;
}

interface PlayersLayerProps {
  players: { [key: number]: Player };
  cellSize: number;
  dragState: DragState;
  currentPlayerId: number;
}

interface MoveHintsProps {
  gameState: GameState;
  currentPlayerId: number;
  cellSize: number;
}

interface PlayerInfoProps {
  player: Player;
  isCurrentTurn: boolean;
  playerId: number;
}

interface GameStatusProps {
  gameState: GameState;
}

// ==================== MAIN GAME BOARD COMPONENT ====================
export const GameBoard: React.FC<GameBoardProps> = ({
  gameState,
  onPlayerMove,
  onWallPlace,
  currentPlayerId,
  isInteractive = true,
}) => {
  const [dragState, setDragState] = useState<DragState>({
    isDragging: false,
    dragType: null,
    startPos: null,
    currentPos: null,
    wallOrientation: null,
  });

  const screenWidth = Dimensions.get("window").width;
  const boardPadding = 20;
  const boardSize = screenWidth - boardPadding * 2;
  const cellSize = boardSize / 9;
  const wallThickness = 6;

  // ==================== TOUCH HANDLING ====================
  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () =>
      isInteractive && gameState.gamePhase === "playing",
    onMoveShouldSetPanResponder: () =>
      isInteractive && gameState.gamePhase === "playing",

    onPanResponderGrant: (evt: GestureResponderEvent) => {
      const touchX = evt.nativeEvent.locationX;
      const touchY = evt.nativeEvent.locationY;

      const cellX = Math.floor(touchX / cellSize);
      const cellY = Math.floor(touchY / cellSize);

      // Check if touching current player
      const currentPlayer = gameState.players[currentPlayerId];
      if (
        cellX === currentPlayer.position.x &&
        cellY === currentPlayer.position.y
      ) {
        setDragState({
          isDragging: true,
          dragType: "player",
          startPos: { x: cellX, y: cellY },
          currentPos: { x: touchX, y: touchY },
          wallOrientation: null,
        });
        return;
      }

      // Check if in wall placement area
      const wallPlacement = getWallPlacementFromTouch(touchX, touchY, cellSize);
      if (wallPlacement && currentPlayer.wallsRemaining > 0) {
        setDragState({
          isDragging: true,
          dragType: "wall",
          startPos: wallPlacement,
          currentPos: { x: touchX, y: touchY },
          wallOrientation: wallPlacement.orientation,
        });
      }
    },

    onPanResponderMove: (evt: GestureResponderEvent) => {
      if (dragState.isDragging) {
        const touchX = evt.nativeEvent.locationX;
        const touchY = evt.nativeEvent.locationY;

        setDragState((prev) => ({
          ...prev,
          currentPos: { x: touchX, y: touchY },
        }));
      }
    },

    onPanResponderRelease: (evt: GestureResponderEvent) => {
      if (dragState.isDragging) {
        const touchX = evt.nativeEvent.locationX;
        const touchY = evt.nativeEvent.locationY;

        if (dragState.dragType === "player") {
          handlePlayerDrop(touchX, touchY);
        } else if (dragState.dragType === "wall") {
          handleWallDrop(touchX, touchY);
        }
      }

      setDragState({
        isDragging: false,
        dragType: null,
        startPos: null,
        currentPos: null,
        wallOrientation: null,
      });
    },
  });

  // ==================== DROP HANDLERS ====================
  const handlePlayerDrop = useCallback(
    (touchX: number, touchY: number) => {
      const cellX = Math.floor(touchX / cellSize);
      const cellY = Math.floor(touchY / cellSize);

      if (cellX >= 0 && cellX < 9 && cellY >= 0 && cellY < 9) {
        const currentPlayer = gameState.players[currentPlayerId];
        const opponent = gameState.players[currentPlayerId === 1 ? 2 : 1];

        if (
          isValidPlayerMove(
            currentPlayer.position,
            { x: cellX, y: cellY },
            gameState.walls,
            opponent.position,
          )
        ) {
          onPlayerMove({ x: cellX, y: cellY });
        }
      }
    },
    [
      cellSize,
      gameState.players,
      gameState.walls,
      currentPlayerId,
      onPlayerMove,
    ],
  );

  const handleWallDrop = useCallback(
    (touchX: number, touchY: number) => {
      const wallPlacement = getWallPlacementFromTouch(touchX, touchY, cellSize);
      if (wallPlacement) {
        if (
          isValidWallPlacement(
            wallPlacement.x,
            wallPlacement.y,
            wallPlacement.orientation,
            gameState.walls,
            gameState.players,
          )
        ) {
          onWallPlace(wallPlacement);
        }
      }
    },
    [cellSize, gameState.walls, gameState.players, onWallPlace],
  );

  // ==================== RENDER METHODS ====================
  return (
    <View style={styles.container}>
      <View style={styles.boardContainer}>
        <Svg width={boardSize} height={boardSize} {...panResponder.panHandlers}>
          <Defs>
            <LinearGradient
              id="player1Gradient"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <Stop offset="0%" stopColor="#FF6B6B" stopOpacity="1" />
              <Stop offset="100%" stopColor="#FF5252" stopOpacity="1" />
            </LinearGradient>
            <LinearGradient
              id="player2Gradient"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <Stop offset="0%" stopColor="#4ECDC4" stopOpacity="1" />
              <Stop offset="100%" stopColor="#26C6DA" stopOpacity="1" />
            </LinearGradient>
          </Defs>

          {/* Grid Lines */}
          <GridLines boardSize={boardSize} cellSize={cellSize} />

          {/* Goal Lines */}
          <GoalLines boardSize={boardSize} cellSize={cellSize} />

          {/* Walls */}
          <WallsLayer
            walls={gameState.walls}
            cellSize={cellSize}
            wallThickness={wallThickness}
          />

          {/* Wall Preview */}
          {dragState.isDragging &&
            dragState.dragType === "wall" &&
            dragState.startPos && (
              <WallPreview
                wallPlacement={dragState.startPos as WallPlacement}
                cellSize={cellSize}
                wallThickness={wallThickness}
              />
            )}

          {/* Players */}
          <PlayersLayer
            players={gameState.players}
            cellSize={cellSize}
            dragState={dragState}
            currentPlayerId={currentPlayerId}
          />

          {/* Move Hints */}
          {dragState.isDragging && dragState.dragType === "player" && (
            <MoveHints
              gameState={gameState}
              currentPlayerId={currentPlayerId}
              cellSize={cellSize}
            />
          )}
        </Svg>
      </View>
    </View>
  );
};

// ==================== GRID LINES COMPONENT ====================
const GridLines: React.FC<GridLinesProps> = ({ boardSize, cellSize }) => (
  <G>
    {/* Vertical lines */}
    {Array(10)
      .fill(null)
      .map((_, i) => (
        <Line
          key={`v-${i}`}
          x1={i * cellSize}
          y1={0}
          x2={i * cellSize}
          y2={boardSize}
          stroke="#E0E0E0"
          strokeWidth="1"
        />
      ))}

    {/* Horizontal lines */}
    {Array(10)
      .fill(null)
      .map((_, i) => (
        <Line
          key={`h-${i}`}
          x1={0}
          y1={i * cellSize}
          x2={boardSize}
          y2={i * cellSize}
          stroke="#E0E0E0"
          strokeWidth="1"
        />
      ))}
  </G>
);

// ==================== GOAL LINES COMPONENT ====================
const GoalLines: React.FC<GoalLinesProps> = ({ boardSize, cellSize }) => (
  <G>
    {/* Player 1 goal (bottom) */}
    <Line
      x1={0}
      y1={boardSize - 1}
      x2={boardSize}
      y2={boardSize - 1}
      stroke="#FF6B6B"
      strokeWidth="4"
      strokeOpacity="0.7"
    />

    {/* Player 2 goal (top) */}
    <Line
      x1={0}
      y1={1}
      x2={boardSize}
      y2={1}
      stroke="#4ECDC4"
      strokeWidth="4"
      strokeOpacity="0.7"
    />
  </G>
);

// ==================== WALLS LAYER COMPONENT ====================
const WallsLayer: React.FC<WallsLayerProps> = ({
  walls,
  cellSize,
  wallThickness,
}) => (
  <G>
    {walls
      .filter((wall) => wall.type === "placed")
      .map((wall) => {
        const wallProps = getWallRenderProps(wall, cellSize, wallThickness);
        return (
          <Rect
            key={wall.id}
            x={wallProps.x}
            y={wallProps.y}
            width={wallProps.width}
            height={wallProps.height}
            fill="#8D4E85"
            rx="2"
            ry="2"
          />
        );
      })}
  </G>
);

// ==================== WALL PREVIEW COMPONENT ====================
const WallPreview: React.FC<WallPreviewProps> = ({
  wallPlacement,
  cellSize,
  wallThickness,
}) => {
  const wallProps = getWallRenderProps(wallPlacement, cellSize, wallThickness);

  return (
    <Rect
      x={wallProps.x}
      y={wallProps.y}
      width={wallProps.width}
      height={wallProps.height}
      fill="#8D4E85"
      fillOpacity="0.5"
      stroke="#8D4E85"
      strokeWidth="2"
      strokeDasharray="5,5"
      rx="2"
      ry="2"
    />
  );
};

// ==================== PLAYERS LAYER COMPONENT ====================
const PlayersLayer: React.FC<PlayersLayerProps> = ({
  players,
  cellSize,
  dragState,
  currentPlayerId,
}) => (
  <G>
    {Object.entries(players).map(([playerIdStr, player]) => {
      const playerId = parseInt(playerIdStr);
      const isCurrentPlayer = playerId === currentPlayerId;
      const isDragging =
        dragState.isDragging &&
        dragState.dragType === "player" &&
        isCurrentPlayer;

      let x: number, y: number;

      if (isDragging && dragState.currentPos) {
        // Use drag position
        x = dragState.currentPos.x;
        y = dragState.currentPos.y;
      } else {
        // Use board position
        x = player.position.x * cellSize + cellSize / 2;
        y = player.position.y * cellSize + cellSize / 2;
      }

      return (
        <Circle
          key={playerId}
          cx={x}
          cy={y}
          r={cellSize * 0.3}
          fill={`url(#player${playerId}Gradient)`}
          stroke={isCurrentPlayer ? "#FFD700" : "white"}
          strokeWidth={isCurrentPlayer ? "3" : "2"}
          opacity={isDragging ? 0.8 : 1}
        />
      );
    })}
  </G>
);

// ==================== MOVE HINTS COMPONENT ====================
const MoveHints: React.FC<MoveHintsProps> = ({
  gameState,
  currentPlayerId,
  cellSize,
}) => {
  const possibleMoves = getPossibleMoves(gameState, currentPlayerId).filter(
    (move) => move.type === "player",
  );

  return (
    <G>
      {possibleMoves.map((move, index) => {
        if (!move.to) return null;
        return (
          <Circle
            key={index}
            cx={move.to.x * cellSize + cellSize / 2}
            cy={move.to.y * cellSize + cellSize / 2}
            r={cellSize * 0.15}
            fill="#FFD700"
            fillOpacity="0.6"
            stroke="#FFC107"
            strokeWidth="2"
          />
        );
      })}
    </G>
  );
};

// ==================== UTILITY FUNCTIONS ====================

/**
 * Determines wall placement from touch coordinates
 */
const getWallPlacementFromTouch = (
  touchX: number,
  touchY: number,
  cellSize: number,
): WallPlacement | null => {
  const gridX = touchX / cellSize;
  const gridY = touchY / cellSize;

  // Check if touch is near a grid intersection (wall placement area)
  const nearVerticalWall = Math.abs(gridX - Math.round(gridX)) < 0.2;
  const nearHorizontalWall = Math.abs(gridY - Math.round(gridY)) < 0.2;

  if (nearVerticalWall && !nearHorizontalWall) {
    // Vertical wall
    const x = Math.round(gridX);
    const y = Math.floor(gridY);

    // Check bounds for vertical walls
    if (x >= 1 && x < 9 && y >= 0 && y < 8) {
      return { x, y, orientation: "vertical" };
    }
  } else if (nearHorizontalWall && !nearVerticalWall) {
    // Horizontal wall
    const x = Math.floor(gridX);
    const y = Math.round(gridY);

    // Check bounds for horizontal walls
    if (x >= 0 && x < 8 && y >= 1 && y < 9) {
      return { x, y, orientation: "horizontal" };
    }
  }

  return null;
};

/**
 * Gets rendering properties for a wall
 */
const getWallRenderProps = (
  wall: WallPlacement | Wall,
  cellSize: number,
  wallThickness: number,
): WallRenderProps => {
  if (wall.orientation === "horizontal") {
    return {
      x: wall.x * cellSize,
      y: wall.y * cellSize - wallThickness / 2,
      width: cellSize * 2,
      height: wallThickness,
    };
  } else {
    return {
      x: wall.x * cellSize - wallThickness / 2,
      y: wall.y * cellSize,
      width: wallThickness,
      height: cellSize * 2,
    };
  }
};

// ==================== STYLES ====================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F5F5F5",
  },
  boardContainer: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
  },
  playerInfo: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    margin: 8,
    backgroundColor: "white",
    borderRadius: 8,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  currentPlayer: {
    borderWidth: 2,
    borderColor: "#FFD700",
    shadowColor: "#FFD700",
    shadowOpacity: 0.3,
  },
  playerIndicator: {
    width: 20,
    height: 20,
    borderRadius: 10,
    marginRight: 12,
  },
  playerName: {
    fontSize: 16,
    fontWeight: "bold",
    flex: 1,
    color: "#333",
  },
  wallCount: {
    fontSize: 14,
    color: "#666",
    fontWeight: "500",
  },
  gameStatus: {
    padding: 16,
    margin: 8,
    backgroundColor: "white",
    borderRadius: 8,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  winnerText: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#4CAF50",
    textAlign: "center",
  },
  turnText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    textAlign: "center",
  },
  waitingText: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
  },
});

// ==================== GAME UI COMPONENTS ====================

export const PlayerInfo: React.FC<PlayerInfoProps> = ({
  player,
  isCurrentTurn,
  playerId,
}) => (
  <View style={[styles.playerInfo, isCurrentTurn && styles.currentPlayer]}>
    <View style={[styles.playerIndicator, { backgroundColor: player.color }]} />
    <Text style={styles.playerName}>Player {playerId}</Text>
    <Text style={styles.wallCount}>Walls: {player.wallsRemaining}</Text>
  </View>
);

export const GameStatus: React.FC<GameStatusProps> = ({ gameState }) => {
  if (gameState.gamePhase === "finished") {
    return (
      <View style={styles.gameStatus}>
        <Text style={styles.winnerText}>
          Player {gameState.winner} Wins! 🎉
        </Text>
      </View>
    );
  }

  if (gameState.gamePhase === "playing") {
    return (
      <View style={styles.gameStatus}>
        <Text style={styles.turnText}>
          Player {gameState.currentPlayer}'s Turn
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.gameStatus}>
      <Text style={styles.waitingText}>Waiting for players...</Text>
    </View>
  );
};
