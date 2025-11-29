import React, { useState } from 'react';
import { DEFAULT_PROMPT } from '../constants';
import { GameState } from '../types';

interface MenuProps {
  onStart: (prompt: string) => void;
  gameState: GameState;
  error?: string;
}

const Menu: React.FC<MenuProps> = ({ onStart, gameState, error }) => {
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStart(prompt);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-zinc-900 text-white font-mono p-4">
      <div className="max-w-md w-full bg-zinc-800 p-8 rounded-lg shadow-xl border border-zinc-700">
        <h1 className="text-4xl font-bold mb-2 text-red-600 text-center uppercase tracking-widest drop-shadow-md">
          Wolf3D AI
        </h1>
        <p className="text-zinc-400 text-center mb-8 text-sm">
          Procedurally generated raycasting engine
        </p>

        {error && (
            <div className="bg-red-900/50 border border-red-500 text-red-200 p-3 rounded mb-4 text-sm">
                Error: {error}
            </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-2">
              Level Description
            </label>
            <textarea
              className="w-full bg-black border border-zinc-600 rounded p-3 text-green-500 focus:outline-none focus:border-green-500 transition-colors h-32 resize-none"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the level..."
              disabled={gameState === 'LOADING'}
            />
            <p className="text-xs text-zinc-500 mt-1">
              Try: "A scary dungeon with hidden rooms" or "A wide open warehouse maze"
            </p>
          </div>

          <button
            type="submit"
            disabled={gameState === 'LOADING'}
            className={`w-full py-4 text-lg font-bold uppercase tracking-wider rounded transition-all transform active:scale-95
              ${gameState === 'LOADING' 
                ? 'bg-zinc-700 text-zinc-500 cursor-not-allowed' 
                : 'bg-red-700 hover:bg-red-600 text-white shadow-lg hover:shadow-red-900/50'
              }`}
          >
            {gameState === 'LOADING' ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Generating Level...
              </span>
            ) : (
              "Enter Level"
            )}
          </button>
        </form>

        <div className="mt-8 border-t border-zinc-700 pt-4">
           <div className="text-xs text-zinc-500 text-center">
             Powered by Google Gemini 2.5 Flash
           </div>
        </div>
      </div>
    </div>
  );
};

export default Menu;