import { Player, GameMap, RayHit, Vector2, CellType } from '../types';
import { SCREEN_WIDTH, SCREEN_HEIGHT } from '../constants';

/**
 * The core Raycasting function.
 * Returns an array of hit data, one for each horizontal pixel of the screen width.
 */
export const castRays = (player: Player, map: GameMap): RayHit[] => {
  const hits: RayHit[] = [];

  for (let x = 0; x < SCREEN_WIDTH; x++) {
    // Calculate ray position and direction
    // cameraX is x-coordinate in camera plane, from -1 to 1
    const cameraX = (2 * x) / SCREEN_WIDTH - 1;
    
    const rayDir: Vector2 = {
      x: player.dir.x + player.plane.x * cameraX,
      y: player.dir.y + player.plane.y * cameraX,
    };

    // Which box of the map we're in
    let mapX = Math.floor(player.pos.x);
    let mapY = Math.floor(player.pos.y);

    // Length of ray from current position to next x or y-side
    let sideDistX: number;
    let sideDistY: number;

    // Length of ray from one x or y-side to next x or y-side
    // Avoid division by zero
    const deltaDistX = rayDir.x === 0 ? 1e30 : Math.abs(1 / rayDir.x);
    const deltaDistY = rayDir.y === 0 ? 1e30 : Math.abs(1 / rayDir.y);
    
    let perpWallDist: number;

    // What direction to step in x or y-direction (either +1 or -1)
    let stepX: number;
    let stepY: number;

    let hit = 0; // Was there a wall hit?
    let side = 0; // Was a NS or a EW wall hit?
    let cellType = 0;

    // Calculate step and initial sideDist
    if (rayDir.x < 0) {
      stepX = -1;
      sideDistX = (player.pos.x - mapX) * deltaDistX;
    } else {
      stepX = 1;
      sideDistX = (mapX + 1.0 - player.pos.x) * deltaDistX;
    }

    if (rayDir.y < 0) {
      stepY = -1;
      sideDistY = (player.pos.y - mapY) * deltaDistY;
    } else {
      stepY = 1;
      sideDistY = (mapY + 1.0 - player.pos.y) * deltaDistY;
    }

    // Perform DDA
    let steps = 0;
    while (hit === 0 && steps < 100) { // Safety break to prevent infinite loops
      steps++;
      // Jump to next map square, OR in x-direction, OR in y-direction
      if (sideDistX < sideDistY) {
        sideDistX += deltaDistX;
        mapX += stepX;
        side = 0;
      } else {
        sideDistY += deltaDistY;
        mapY += stepY;
        side = 1;
      }
      
      // Check if ray has hit a wall
      if (mapX >= 0 && mapX < map.width && mapY >= 0 && mapY < map.height) {
        const cell = map.grid[mapY][mapX];
        if (cell > 0 && cell !== CellType.START) {
          hit = 1;
          cellType = cell;
        }
      } else {
        // Hit map boundary logic
        hit = 1;
        cellType = 1; 
      }
    }

    // Calculate distance projected on camera direction (Euclidean distance will give fisheye effect!)
    if (side === 0) {
      perpWallDist = (sideDistX - deltaDistX);
    } else {
      perpWallDist = (sideDistY - deltaDistY);
    }

    // Calculate texture X coordinate (0.0 to 1.0)
    let wallX: number; // where exactly the wall was hit
    if (side === 0) {
       wallX = player.pos.y + perpWallDist * rayDir.y;
    } else {
       wallX = player.pos.x + perpWallDist * rayDir.x;
    }
    wallX -= Math.floor(wallX);

    // X coordinate on the texture
    let textureX = wallX;
    if ((side === 0 && rayDir.x > 0) || (side === 1 && rayDir.y < 0)) {
        textureX = 1.0 - wallX;
    }

    hits.push({
      distance: perpWallDist,
      side,
      mapX,
      mapY,
      cellType,
      textureX
    });
  }

  return hits;
};