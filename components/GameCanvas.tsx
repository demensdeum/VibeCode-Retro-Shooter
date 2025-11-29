import React, { useRef, useEffect, useCallback, useState } from 'react';
import * as THREE from 'three';
import { Player, GameMap, CellType, Entity, Vector2 } from '../types';
import { SCREEN_WIDTH, SCREEN_HEIGHT, MOVE_SPEED, ROT_SPEED, ENEMY_SPEED } from '../constants';

// --- Procedural Texture Generation ---
const createTexture = (type: 'wall' | 'brick' | 'moss' | 'floor' | 'enemy' | 'portal', colorHex: string): THREE.Texture => {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return new THREE.CanvasTexture(canvas);

    // Base color
    ctx.fillStyle = colorHex;
    ctx.fillRect(0, 0, size, size);

    // Noise/Pattern
    if (type === 'brick' || type === 'wall') {
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        // Horizontal lines
        ctx.fillRect(0, 15, size, 2);
        ctx.fillRect(0, 31, size, 2);
        ctx.fillRect(0, 47, size, 2);
        // Vertical lines (staggered)
        for(let i=0; i<4; i++) {
             let offset = (i % 2) * 16;
             for(let x=0; x<size; x+=32) {
                 ctx.fillRect(x + offset, i*16, 2, 16);
             }
        }
        // Grime
        for(let i=0; i<20; i++) {
            ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.05)';
            ctx.fillRect(Math.random()*size, Math.random()*size, 2, 2);
        }
    } else if (type === 'moss') {
        ctx.fillStyle = '#2d4f1e';
        for(let i=0; i<100; i++) {
            ctx.beginPath();
            ctx.arc(Math.random()*size, Math.random()*size, Math.random()*3, 0, Math.PI*2);
            ctx.fill();
        }
    } else if (type === 'enemy') {
        // Simple face
        ctx.fillStyle = '#ef4444'; // Red body
        ctx.fillRect(16, 8, 32, 48);
        ctx.fillStyle = '#00ff00'; // Green eyes
        ctx.fillRect(20, 16, 8, 4);
        ctx.fillRect(36, 16, 8, 4);
        ctx.fillStyle = '#000000'; // Mouth
        ctx.fillRect(24, 32, 16, 8);
    } else if (type === 'portal') {
         // Swirl
         const cx = size/2;
         const cy = size/2;
         for(let i=0; i<10; i++) {
             ctx.beginPath();
             ctx.strokeStyle = i % 2 === 0 ? '#fbbf24' : '#d97706';
             ctx.lineWidth = 3;
             ctx.arc(cx, cy, i * 3, 0, Math.PI*2);
             ctx.stroke();
         }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter; // Retro pixel look
    tex.minFilter = THREE.NearestFilter;
    return tex;
};

// Cache materials
const MATERIALS: Record<string, THREE.Material> = {
    floor: new THREE.MeshLambertMaterial({ map: createTexture('floor', '#555555'), side: THREE.DoubleSide }),
    ceiling: new THREE.MeshBasicMaterial({ color: 0x333333, side: THREE.DoubleSide }),
    wall1: new THREE.MeshStandardMaterial({ map: createTexture('wall', '#1e3a8a') }), // Blue
    wall2: new THREE.MeshStandardMaterial({ map: createTexture('brick', '#991b1b') }), // Red
    wall3: new THREE.MeshStandardMaterial({ map: createTexture('moss', '#14532d') }),  // Green
    wall4: new THREE.MeshStandardMaterial({ map: createTexture('wall', '#581c87') }),  // Purple
    portal: new THREE.MeshBasicMaterial({ map: createTexture('portal', '#f59e0b'), transparent: true, opacity: 0.9 }),
    enemy: new THREE.SpriteMaterial({ map: createTexture('enemy', '#ffffff') }),
};


interface GameCanvasProps {
  map: GameMap;
  onExit: () => void;
  onNextLevel: () => void;
}

const GameCanvas: React.FC<GameCanvasProps> = ({ map, onExit, onNextLevel }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const enemyMeshesRef = useRef<Map<number, THREE.Sprite>>(new Map());
  const portalMeshRef = useRef<THREE.Mesh | null>(null);
  
  // Game Logic State
  const [player, setPlayer] = useState<Player>({
    pos: { x: 2.5, y: 2.5 }, 
    dir: { x: -1, y: 0 },
    plane: { x: 0, y: 0.66 } 
  });
  const [entities, setEntities] = useState<Entity[]>([]);
  const [goalPos, setGoalPos] = useState<Vector2 | null>(null);
  const [message, setMessage] = useState<string>("");
  
  // Gun State
  const gunBarrelRef = useRef<HTMLDivElement>(null);
  const gunSpeedRef = useRef<number>(0);
  const gunRotationRef = useRef<number>(0);
  const [isFiringState, setIsFiringState] = useState(false); // Only for muzzle flash render

  // Input & Loop Refs
  const keysPressed = useRef<{ [key: string]: boolean }>({});
  const requestRef = useRef<number | null>(null);
  const lastShotTime = useRef<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // --- Audio ---
  const playShootSound = useCallback(() => {
    if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    const ctx = audioCtxRef.current;
    if (!ctx) return;

    if (ctx.state === 'suspended') ctx.resume();

    // Randomize pitch slightly for minigun effect
    const detune = (Math.random() - 0.5) * 200; 

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(100, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.1);
    osc.detune.value = detune;
    
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  }, []);

  // --- Combat Logic ---
  const fireWeapon = useCallback(() => {
      playShootSound();

      if (cameraRef.current && sceneRef.current) {
        const raycaster = new THREE.Raycaster();
        // Add slight randomness to aim for minigun spread
        const spreadX = (Math.random() - 0.5) * 0.1;
        const spreadY = (Math.random() - 0.5) * 0.05;
        
        raycaster.setFromCamera(new THREE.Vector2(spreadX, spreadY), cameraRef.current);
        
        // Filter objects to hit (Enemies)
        const enemySprites = Array.from(enemyMeshesRef.current.values());
        const intersects = raycaster.intersectObjects(enemySprites);

        if (intersects.length > 0) {
            const hitObj = intersects[0].object;
            // Find entity ID
            let hitId = -1;
            enemyMeshesRef.current.forEach((sprite, id) => {
                if (sprite === hitObj) hitId = id;
            });
            
            if (hitId !== -1) {
                setEntities(prev => prev.map(e => {
                    if (e.id === hitId && e.state === 'ALIVE') {
                        return { ...e, state: 'DEAD' };
                    }
                    return e;
                }));
            }
        }
     }
  }, [playShootSound]);

  // --- Three.js Setup & Level Build ---
  useEffect(() => {
    if (!containerRef.current) return;

    // 1. Scene Setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x333333);
    scene.fog = new THREE.Fog(0x000000, 1, 15);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(75, SCREEN_WIDTH / SCREEN_HEIGHT, 0.1, 1000);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: false });
    renderer.setSize(SCREEN_WIDTH, SCREEN_HEIGHT);
    renderer.domElement.style.imageRendering = "pixelated"; 
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);
    
    const playerLight = new THREE.PointLight(0xffffff, 0.8, 10);
    camera.add(playerLight);
    scene.add(camera);

    // 2. Build Level
    const wallGeo = new THREE.BoxGeometry(1, 1, 1);
    const floorGeo = new THREE.PlaneGeometry(map.width, map.height);
    
    const floor = new THREE.Mesh(floorGeo, MATERIALS.floor);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(map.width/2, 0, map.height/2);
    scene.add(floor);

    const ceiling = new THREE.Mesh(floorGeo, MATERIALS.ceiling);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(map.width/2, 1, map.height/2);
    scene.add(ceiling);

    const newEntities: Entity[] = [];
    let foundGoal: Vector2 | null = null;

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const cell = map.grid[y][x];

        // Walls
        if (cell >= 1 && cell <= 4) {
          const mat = MATERIALS[`wall${cell}`] || MATERIALS.wall1;
          const mesh = new THREE.Mesh(wallGeo, mat);
          mesh.position.set(x + 0.5, 0.5, y + 0.5);
          scene.add(mesh);
        }
        
        // Goal
        else if (cell === CellType.GOAL) {
          foundGoal = { x: x + 0.5, y: y + 0.5 };
          const portalGeo = new THREE.TorusGeometry(0.3, 0.1, 8, 16);
          const portalMesh = new THREE.Mesh(portalGeo, MATERIALS.portal);
          portalMesh.position.set(x + 0.5, 0.5, y + 0.5);
          scene.add(portalMesh);
          portalMeshRef.current = portalMesh;
          map.grid[y][x] = 0;
        }
        
        // Start
        else if (cell === CellType.START) {
           camera.position.set(x + 0.5, 0.5, y + 0.5);
           setPlayer({ pos: { x: x+0.5, y: y+0.5 }, dir: { x: 0, y: -1 }, plane: { x: 0.66, y: 0 } });
           map.grid[y][x] = 0;
        }

        // Enemies
        else if (cell === CellType.ENEMY_SPAWN) {
             const id = Math.random();
             newEntities.push({
                id,
                x: x + 0.5,
                y: y + 0.5,
                type: 'ENEMY',
                state: 'ALIVE',
                texture: 1
             });
             map.grid[y][x] = 0;
             
             const sprite = new THREE.Sprite(MATERIALS.enemy);
             sprite.position.set(x + 0.5, 0.4, y + 0.5);
             sprite.scale.set(0.6, 0.8, 1);
             enemyMeshesRef.current.set(id, sprite);
             scene.add(sprite);
        }
      }
    }

    setEntities(newEntities);
    setGoalPos(foundGoal);
    setMessage("Find the Gold Portal!");
    const timer = setTimeout(() => setMessage(""), 3000);

    return () => {
      clearTimeout(timer);
      if (rendererRef.current) {
          rendererRef.current.dispose();
          const dom = rendererRef.current.domElement;
          if (dom && dom.parentNode) dom.parentNode.removeChild(dom);
      }
      scene.clear();
      enemyMeshesRef.current.clear();
    };
  }, [map]);


  // --- Input Handlers ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
        keysPressed.current[e.code] = true;
        if (e.code === 'Escape') onExit();
        // Space logic moved to game loop for auto-fire
    };

    const handleKeyUp = (e: KeyboardEvent) => {
        keysPressed.current[e.code] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
        if (audioCtxRef.current) audioCtxRef.current.close();
    };
  }, [onExit]);


  // --- Game Loop ---
  useEffect(() => {
    const animate = () => {
        requestRef.current = requestAnimationFrame(animate);
        
        const camera = cameraRef.current;
        if (!camera) return;

        // 1. Minigun Logic
        if (keysPressed.current['Space']) {
            // Spin up
            gunSpeedRef.current = Math.min(gunSpeedRef.current + 1.0, 30);
            
            // Trigger fire
            if (gunSpeedRef.current > 15) { // Needs to be spinning fast enough to fire
                const now = Date.now();
                if (now - lastShotTime.current > 70) { // 70ms fire rate
                    lastShotTime.current = now;
                    fireWeapon();
                    setIsFiringState(true);
                    // Reset flash after short delay
                    setTimeout(() => setIsFiringState(false), 40);
                }
            }
        } else {
            // Spin down
            gunSpeedRef.current = Math.max(gunSpeedRef.current - 0.5, 0);
        }

        // Apply Rotation
        if (gunSpeedRef.current > 0) {
            gunRotationRef.current += gunSpeedRef.current;
            if (gunBarrelRef.current) {
                gunBarrelRef.current.style.transform = `rotate(${gunRotationRef.current}deg)`;
            }
        }


        // 2. Player Movement
        const moveStep = MOVE_SPEED;
        const rotStep = ROT_SPEED * 0.5;
        
        const forward = new THREE.Vector3();
        camera.getWorldDirection(forward);
        forward.y = 0;
        forward.normalize();
        
        const right = new THREE.Vector3();
        right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

        const oldPos = camera.position.clone();
        let newPos = oldPos.clone();

        if (keysPressed.current['ArrowUp'] || keysPressed.current['KeyW']) {
            newPos.addScaledVector(forward, moveStep);
        }
        if (keysPressed.current['ArrowDown'] || keysPressed.current['KeyS']) {
            newPos.addScaledVector(forward, -moveStep);
        }
        if (keysPressed.current['KeyA']) {
             newPos.addScaledVector(right, -moveStep);
        }
        if (keysPressed.current['KeyD']) {
             newPos.addScaledVector(right, moveStep);
        }

        if (keysPressed.current['ArrowLeft'] || keysPressed.current['KeyQ']) {
            camera.rotation.y += rotStep;
        }
        if (keysPressed.current['ArrowRight'] || keysPressed.current['KeyE']) {
            camera.rotation.y -= rotStep;
        }

        // Collision
        const gridX = Math.floor(newPos.x);
        const gridY = Math.floor(oldPos.z);
        if (map.grid[gridY] && map.grid[gridY][gridX] === 0) {
            camera.position.x = newPos.x;
        }
        const gridX2 = Math.floor(camera.position.x);
        const gridY2 = Math.floor(newPos.z);
        if (map.grid[gridY2] && map.grid[gridY2][gridX2] === 0) {
            camera.position.z = newPos.z;
        }

        setPlayer(prev => ({ ...prev, pos: { x: camera.position.x, y: camera.position.z } }));


        // 3. Environment & Entities
        if (portalMeshRef.current) {
            portalMeshRef.current.rotation.z += 0.05;
            portalMeshRef.current.rotation.y += 0.02;
            const dist = camera.position.distanceTo(portalMeshRef.current.position);
            if (dist < 0.8) onNextLevel();
        }

        setEntities(prev => prev.map(ent => {
             const sprite = enemyMeshesRef.current.get(ent.id);
             if (!sprite) return ent;

             if (ent.state === 'DEAD') {
                 sprite.material.color.setHex(0x555555);
                 sprite.position.y = 0.1;
                 sprite.scale.y = 0.2;
                 return ent;
             }

             const dx = camera.position.x - ent.x;
             const dy = camera.position.z - ent.y;
             const dist = Math.sqrt(dx*dx + dy*dy);

             if (dist < 10 && dist > 1.2) {
                 const moveX = (dx / dist) * ENEMY_SPEED;
                 const moveY = (dy / dist) * ENEMY_SPEED;
                 const nextX = ent.x + moveX;
                 const nextY = ent.y + moveY;
                 if (map.grid[Math.floor(nextY)][Math.floor(nextX)] === 0) {
                     ent.x = nextX;
                     ent.y = nextY;
                     sprite.position.set(ent.x, 0.4, ent.y);
                 }
             }
             return ent;
        }));


        // 4. Render
        if (rendererRef.current && sceneRef.current) {
            rendererRef.current.render(sceneRef.current, camera);
        }
    };
    
    requestRef.current = requestAnimationFrame(animate);
    return () => {
        if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [map, onNextLevel, goalPos, fireWeapon]); 

  // UI Updates
  const distanceToGoal = goalPos 
    ? Math.floor(Math.sqrt(Math.pow(player.pos.x - goalPos.x, 2) + Math.pow(player.pos.y - goalPos.y, 2)))
    : 0;

  return (
    <div className="relative flex justify-center items-center h-full bg-black w-full" ref={containerRef}>
      
      {message && (
          <div className="absolute top-1/4 left-1/2 transform -translate-x-1/2 text-yellow-400 text-2xl font-bold bg-black/70 px-6 py-2 rounded animate-pulse pointer-events-none z-10">
              {message}
          </div>
      )}

      {goalPos && (
        <div className="absolute top-4 right-4 text-yellow-400 font-mono text-xl font-bold bg-black/50 p-3 rounded border border-yellow-600/50 backdrop-blur-sm shadow-lg pointer-events-none z-10">
           EXIT: {distanceToGoal}m
        </div>
      )}

      {/* Minigun Overlay */}
      <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 pointer-events-none z-20 flex flex-col items-center">
           {/* Muzzle Flash */}
           {isFiringState && (
               <div className="absolute -top-16 w-32 h-32 bg-yellow-300 rounded-full blur-xl opacity-60 mix-blend-screen"></div>
           )}
           {isFiringState && (
               <div className="absolute -top-12 w-20 h-20 bg-white rounded-full blur-md opacity-90"></div>
           )}

           {/* Gun Body */}
           <div className="relative mt-8">
               {/* Spinning Barrels */}
               <div 
                 ref={gunBarrelRef}
                 className="w-24 h-24 bg-zinc-900 rounded-full border-4 border-zinc-700 relative flex items-center justify-center shadow-2xl"
               >
                   {/* Center Hub */}
                   <div className="absolute w-6 h-6 bg-zinc-500 rounded-full z-10"></div>
                   
                   {/* Barrels */}
                   <div className="absolute w-4 h-4 bg-zinc-400 rounded-full shadow-inner top-2"></div>
                   <div className="absolute w-4 h-4 bg-zinc-400 rounded-full shadow-inner bottom-2"></div>
                   <div className="absolute w-4 h-4 bg-zinc-400 rounded-full shadow-inner left-2"></div>
                   <div className="absolute w-4 h-4 bg-zinc-400 rounded-full shadow-inner right-2"></div>
                   <div className="absolute w-4 h-4 bg-zinc-400 rounded-full shadow-inner top-4 left-4"></div>
                   <div className="absolute w-4 h-4 bg-zinc-400 rounded-full shadow-inner bottom-4 right-4"></div>
               </div>

               {/* Support Structure */}
               <div className="w-32 h-32 bg-gradient-to-b from-zinc-800 to-zinc-900 mx-auto -mt-12 rounded-t-xl border-x-4 border-black"></div>
           </div>
      </div>

      <div className="absolute bottom-4 left-4 text-white font-mono text-sm opacity-80 pointer-events-none bg-black/50 p-2 rounded z-10">
        <span className="text-yellow-400 font-bold">SPACE</span> to Fire (Hold) | Walk into <span className="text-yellow-500 font-bold">GOLD PORTAL</span>
      </div>
    </div>
  );
};

export default GameCanvas;