
export interface Vector2 {
  x: number;
  y: number;
}

export interface Player {
  pos: Vector2;
  dir: Vector2; // Direction vector
  plane: Vector2; // Camera plane vector (determines FOV)
}

export enum CellType {
  EMPTY = 0,
  WALL_1 = 1, // Blue/Basic
  WALL_2 = 2, // Red/Brick
  WALL_3 = 3, // Green/Mossy
  WALL_4 = 4, // Purple/Secret
  GOAL = 5,   // Gold/Portal
  ENEMY_SPAWN = 8,
  START = 9,
}

export interface GameMap {
  grid: number[][];
  width: number;
  height: number;
  theme: string;
}

export interface RayHit {
  distance: number;
  side: number; // 0 for NS, 1 for EW (used for shading)
  mapX: number;
  mapY: number;
  cellType: number;
  textureX: number; // 0-1 coordinate for texture mapping
}

export interface Entity {
  id: number;
  x: number;
  y: number;
  type: 'ENEMY';
  state: 'ALIVE' | 'DEAD';
  texture: number; // Visual variant
  distToPlayer?: number; // Calculated per frame for sorting
}

export type GameState = 'MENU' | 'PLAYING' | 'LOADING' | 'ERROR';
