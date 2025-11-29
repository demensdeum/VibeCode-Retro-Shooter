
import { GoogleGenAI, Type } from "@google/genai";
import { GameMap, CellType } from '../types';

// Safely retrieve API Key
const apiKey = process.env.API_KEY || '';

const ai = new GoogleGenAI({ apiKey });

export const generateLevel = async (prompt: string): Promise<GameMap> => {
  if (!apiKey) {
    throw new Error("API Key is missing. Cannot generate level.");
  }

  const model = "gemini-2.5-flash";
  
  const systemInstruction = `
    You are a level designer for a raycasting engine game (Wolfenstein 3D style).
    Generate a 2D integer array representing a map.
    
    Rules:
    - 0 represents Empty floor space.
    - 1, 2, 3, 4 represent different Wall types.
    - 5 represents the EXIT PORTAL (Goal). There must be exactly ONE '5'.
    - 8 represents ENEMY spawn points. Place 3-6 enemies in rooms.
    - 9 represents the Player Start Position (must be exactly one '9' in the grid).
    - The map MUST be fully enclosed by walls (borders must not be 0, 5, 8, or 9).
    - Ensure all playable areas are reachable from the start (no isolated islands).
    - The grid size should be roughly 16x16 to 24x24.
  `;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: `Generate a level with this theme: ${prompt}`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            themeName: { type: Type.STRING },
            width: { type: Type.INTEGER },
            height: { type: Type.INTEGER },
            grid: {
              type: Type.ARRAY,
              items: {
                type: Type.ARRAY,
                items: { type: Type.INTEGER }
              }
            }
          },
          required: ["themeName", "width", "height", "grid"]
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");

    const data = JSON.parse(text);

    // Validate grid
    const grid = data.grid;
    const height = grid.length;
    const width = grid[0].length;

    // Ensure borders are closed (fallback safety)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (y === 0 || y === height - 1 || x === 0 || x === width - 1) {
           grid[y][x] = 1; // Force wall at border
        }
      }
    }

    // Ensure start pos exists
    let hasStart = false;
    let hasExit = false;
    for(let y=0; y<height; y++) {
        for(let x=0; x<width; x++) {
            if(grid[y][x] === 9) hasStart = true;
            if(grid[y][x] === 5) hasExit = true;
        }
    }

    // Fallbacks
    if(!hasStart) grid[Math.floor(height/2)][Math.floor(width/2)] = 9;
    if(!hasExit) grid[Math.floor(height/2)][Math.floor(width/2) + 2] = 5;

    return {
      grid: grid,
      width: width,
      height: height,
      theme: data.themeName || "Unknown Sector"
    };

  } catch (error) {
    console.error("Level generation failed:", error);
    throw error;
  }
};
