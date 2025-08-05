import React, { useState, useEffect } from "react";
import {
  Text,
  View,
  StyleSheet,
  Alert,
  SafeAreaView,
  ScrollView,
} from "react-native";
import { GameBoard, PlayerInfo, GameStatus } from "../components/gameDrawing";
import {
  GameState,
  Position,
  createInitialGameState,
  makeMove,
  isValidPlayerMove,
  isValidWallPlacement,
  getWinner,
} from "../lib/gameLogic";

interface WallPlacement {
  x: number;
  y: number;
  orientation: "horizontal" | "vertical";
}

// ==================== MAIN GAME SCREEN COMPONENT ====================
export const QuoridorGameScreen: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(() => {
    const initialState = createInitialGameState();
    return {
      ...initialState,
      gamePhase: "playing", // Start game immediately for demo
    };
  });

  // ==================== GAME HANDLERS ====================
  const handlePlayerMove = (position: Position) => {
    if (gameState.gamePhase !== "playing") return;

    const currentPlayer = gameState.players[gameState.currentPlayer];
    const opponent = gameState.players[gameState.currentPlayer === 1 ? 2 : 1];

    // Validate move
    if (
      !isValidPlayerMove(
        currentPlayer.position,
        position,
        gameState.walls,
        opponent.position,
      )
    ) {
      Alert.alert("Invalid Move", "That move is not allowed.");
      return;
    }

    // Make the move
    const newGameState = makeMove(gameState, gameState.currentPlayer, {
      type: "player",
      to: position,
    });

    setGameState(newGameState);
  };

  const handleWallPlace = (wallPlacement: WallPlacement) => {
    if (gameState.gamePhase !== "playing") return;

    const currentPlayer = gameState.players[gameState.currentPlayer];

    // Check if player has walls remaining
    if (currentPlayer.wallsRemaining <= 0) {
      Alert.alert("No Walls Left", "You have no walls remaining.");
      return;
    }

    // Validate wall placement
    if (
      !isValidWallPlacement(
        wallPlacement.x,
        wallPlacement.y,
        wallPlacement.orientation,
        gameState.walls,
        gameState.players,
      )
    ) {
      Alert.alert(
        "Invalid Wall Placement",
        "That wall placement would block a player from reaching their goal.",
      );
      return;
    }

    // Place the wall
    const newGameState = makeMove(gameState, gameState.currentPlayer, {
      type: "wall",
      x: wallPlacement.x,
      y: wallPlacement.y,
      orientation: wallPlacement.orientation,
    });

    setGameState(newGameState);
  };

  const handleResetGame = () => {
    Alert.alert("Reset Game", "Are you sure you want to start a new game?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Reset",
        style: "destructive",
        onPress: () => {
          const newState = createInitialGameState();
          setGameState({
            ...newState,
            gamePhase: "playing",
          });
        },
      },
    ]);
  };

  // ==================== EFFECTS ====================
  useEffect(() => {
    // Check for winner after each move
    const winner = getWinner(gameState);
    if (winner && gameState.gamePhase === "playing") {
      setGameState((prevState) => ({
        ...prevState,
        winner,
        gamePhase: "finished",
      }));
    }
  }, [gameState.players]);

  useEffect(() => {
    // Show winner alert
    if (gameState.gamePhase === "finished" && gameState.winner) {
      setTimeout(() => {
        Alert.alert("🎉 Game Over!", `Player ${gameState.winner} wins!`, [
          { text: "New Game", onPress: handleResetGame },
        ]);
      }, 500);
    }
  }, [gameState.gamePhase, gameState.winner]);

  // ==================== RENDER ====================
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        {/* Game Status */}
        <GameStatus gameState={gameState} />

        {/* Player Info */}
        <View style={styles.playersContainer}>
          <PlayerInfo
            player={gameState.players[1]}
            isCurrentTurn={gameState.currentPlayer === 1}
            playerId={1}
          />
          <PlayerInfo
            player={gameState.players[2]}
            isCurrentTurn={gameState.currentPlayer === 2}
            playerId={2}
          />
        </View>

        {/* Game Board */}
        <GameBoard
          gameState={gameState}
          onPlayerMove={handlePlayerMove}
          onWallPlace={handleWallPlace}
          currentPlayerId={gameState.currentPlayer}
          isInteractive={gameState.gamePhase === "playing"}
        />

        {/* Game Instructions */}
        <View style={styles.instructionsContainer}>
          <Text style={styles.instructionsTitle}>How to Play:</Text>
          <Text style={styles.instructionsText}>
            • Drag your piece to move to an adjacent cell
          </Text>
          <Text style={styles.instructionsText}>
            • Jump over your opponent when adjacent
          </Text>
          <Text style={styles.instructionsText}>
            • Drag near grid lines to place walls
          </Text>
          <Text style={styles.instructionsText}>
            • Reach the opposite side to win!
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

// ==================== STYLES ====================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F0F4F8",
  },
  scrollContainer: {
    flexGrow: 1,
    padding: 16,
  },
  playersContainer: {
    marginVertical: 8,
  },
  instructionsContainer: {
    marginTop: 20,
    padding: 16,
    backgroundColor: "white",
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  instructionsTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 12,
  },
  instructionsText: {
    fontSize: 14,
    color: "#666",
    marginBottom: 4,
    lineHeight: 20,
  },
});

export default QuoridorGameScreen;
