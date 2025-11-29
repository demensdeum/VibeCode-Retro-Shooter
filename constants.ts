
export const SCREEN_WIDTH = 640;
export const SCREEN_HEIGHT = 480;
export const TICK_RATE = 30; // Physics updates per second
export const FOV = 0.66; // Field of View (tan(66/2 deg))

export const MOVE_SPEED = 0.15; // Speed per tick
export const ROT_SPEED = 0.1; // Rotation speed (radians) per tick

// Minimap settings
export const MINIMAP_SCALE = 8;
export const MINIMAP_SIZE = 150;

// Wall Colors (Fallback if no textures)
// [Dark Side, Light Side]
export const WALL_COLORS: Record<number, [string, string]> = {
  1: ['#1e3a8a', '#3b82f6'], // Blue
  2: ['#991b1b', '#ef4444'], // Red
  3: ['#14532d', '#22c55e'], // Green
  4: ['#581c87', '#a855f7'], // Purple
  5: ['#a16207', '#eab308'], // Gold (Portal)
};

export const CEILING_COLOR = '#333333';
export const FLOOR_COLOR = '#555555';

export const INITIAL_MAP_SIZE = 20;

export const DEFAULT_PROMPT = "A sci-fi base with narrow corridors and guard posts.";

export const ENEMY_SPEED = 0.05;
export const ENEMY_COLOR = '#ef4444'; // Red
export const DEAD_COLOR = '#7f1d1d'; // Dark Red
