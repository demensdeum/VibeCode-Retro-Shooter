
import React, { useState } from 'react';
import GameCanvas from './components/GameCanvas';
import Menu from './components/Menu';
import { generateLevel } from './services/geminiService';
import { GameMap, GameState } from './types';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>('MENU');
  const [currentMap, setCurrentMap] = useState<GameMap | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [lastPrompt, setLastPrompt] = useState<string>("");
  const [levelCount, setLevelCount] = useState<number>(1);

  const handleStartGame = async (prompt: string) => {
    setGameState('LOADING');
    setError(undefined);
    setLastPrompt(prompt);
    setLevelCount(1);
    
    try {
      const map = await generateLevel(prompt);
      setCurrentMap(map);
      setGameState('PLAYING');
    } catch (err) {
      console.error(err);
      setError("Failed to generate level. Please try again. (Check API Key)");
      setGameState('MENU');
    }
  };

  const handleNextLevel = async () => {
      setGameState('LOADING');
      try {
        const nextLevelNum = levelCount + 1;
        const map = await generateLevel(`${lastPrompt} (Level ${nextLevelNum}, harder, more enemies)`);
        setCurrentMap(map);
        setLevelCount(nextLevelNum);
        setGameState('PLAYING');
      } catch (err) {
          console.error(err);
          setError("Failed to load next level.");
          setGameState('MENU');
      }
  };

  const handleExitGame = () => {
    setGameState('MENU');
    setCurrentMap(null);
  };

  return (
    <div className="w-full h-screen bg-black overflow-hidden">
      {gameState === 'PLAYING' && currentMap ? (
        <GameCanvas 
            map={currentMap} 
            onExit={handleExitGame} 
            onNextLevel={handleNextLevel}
        />
      ) : (
        <Menu onStart={handleStartGame} gameState={gameState} error={error} />
      )}
    </div>
  );
};

export default App;
