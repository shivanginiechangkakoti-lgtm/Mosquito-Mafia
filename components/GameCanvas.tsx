import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { MAX_ENEMIES, AIM_ASSIST_RADIUS, MP_VERSION, DETECTION_FPS, LASER_COLOR, ENEMY_BODY_COLOR, ENEMY_WING_COLOR } from '../constants';
import { HandState, GameStatus } from '../types';
import { audioService } from '../services/audioService';

interface GameCanvasProps {
  gameStatus: GameStatus;
  onScoreUpdate: (score: number) => void;
  onGameReady: () => void;
  onShowToast: (text: string, x: number, y: number) => void;
}

const GameCanvas: React.FC<GameCanvasProps> = ({ gameStatus, onScoreUpdate, onGameReady, onShowToast }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const crosshairRefs = useRef<(HTMLDivElement | null)[]>([]);
  
  // Game State Refs (Mutable to avoid re-renders)
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const enemiesRef = useRef<THREE.Group[]>([]);
  const lasersRef = useRef<THREE.Line[]>([]);
  const handsStateRef = useRef<HandState[]>([
    { id: 0, active: false, trigger: false, isPinched: false, lastDist: 0, snap: null, x: 0, y: 0 },
    { id: 1, active: false, trigger: false, isPinched: false, lastDist: 0, snap: null, x: 0, y: 0 }
  ]);
  const scoreRef = useRef(0);
  const isGameRunningRef = useRef(false);
  const lastDetectionTimeRef = useRef(0);
  const cameraUtilRef = useRef<any>(null);

  // --- THREE.JS HELPERS ---
  const createLaser = () => {
    const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,0), new THREE.Vector3(0,0,-1)]);
    const material = new THREE.LineBasicMaterial({ color: LASER_COLOR, transparent: true, opacity: 0.4 });
    const line = new THREE.Line(geometry, material);
    line.visible = false;
    if (sceneRef.current) sceneRef.current.add(line);
    return line;
  };

  const createMosquito = () => {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshPhongMaterial({ color: ENEMY_BODY_COLOR });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), bodyMat);
    body.scale.set(1, 0.7, 1.5);
    group.add(body);
    
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), bodyMat);
    head.position.z = -0.25;
    group.add(head);

    const wingMat = new THREE.MeshPhongMaterial({ color: ENEMY_WING_COLOR, transparent: true, opacity: 0.3, side: THREE.DoubleSide });
    const wingL = new THREE.Mesh(new THREE.CircleGeometry(0.25, 8), wingMat);
    wingL.scale.set(0.5, 1.5, 1);
    wingL.position.set(0.15, 0.1, 0);
    wingL.rotation.set(Math.PI/2, 0, -Math.PI/4);
    group.add(wingL);
    
    const wingR = wingL.clone();
    wingR.position.x = -0.15;
    wingR.rotation.z = Math.PI/4;
    group.add(wingR);

    group.userData.wings = [wingL, wingR];
    return group;
  };

  const spawnEnemy = () => {
    if (!sceneRef.current) return;
    const mosquito = createMosquito();
    const angle = Math.random() * Math.PI * 2;
    const dist = 10 + Math.random() * 5;
    mosquito.position.set(Math.cos(angle) * dist, Math.sin(angle) * dist, -12 - Math.random() * 8);
    
    const targetPos = new THREE.Vector3((Math.random()-0.5)*6, (Math.random()-0.5)*6, 0);
    mosquito.userData.velocity = targetPos.clone().sub(mosquito.position).normalize().multiplyScalar(0.03 + Math.random() * 0.04);
    mosquito.userData.buzzOffset = Math.random() * 100;
    
    sceneRef.current.add(mosquito);
    enemiesRef.current.push(mosquito);
  };

  // --- GAME LOGIC ---
  const shoot = (handIndex: number) => {
    const state = handsStateRef.current[handIndex];
    audioService.playShootSound();
    
    if (state.snap && sceneRef.current) {
      const target = state.snap;
      audioService.playSquashSound();
      
      // Update Score
      scoreRef.current += 1;
      onScoreUpdate(scoreRef.current);
      onShowToast("SQUASHED!", state.x, state.y);
      
      // Remove Enemy
      sceneRef.current.remove(target);
      const idx = enemiesRef.current.indexOf(target);
      if (idx > -1) {
        enemiesRef.current.splice(idx, 1);
        spawnEnemy();
      }
    }
  };

  const updateHandVisuals = (index: number, landmarks: any[]) => {
    if (!cameraRef.current || index >= lasersRef.current.length) return;

    const state = handsStateRef.current[index];
    const laser = lasersRef.current[index];
    const crosshair = crosshairRefs.current[index];
    
    const indexBase = landmarks[5];
    const indexTip = landmarks[8];
    
    // Project 2D landmarks to 3D ray
    const baseVec = new THREE.Vector3((1 - indexBase.x) * 2 - 1, (1 - indexBase.y) * 2 - 1, 0.5).unproject(cameraRef.current);
    const tipVec = new THREE.Vector3((1 - indexTip.x) * 2 - 1, (1 - indexTip.y) * 2 - 1, 0.5).unproject(cameraRef.current);
    const dir = tipVec.clone().sub(baseVec).normalize();
    
    // Update Laser
    laser.position.copy(tipVec);
    laser.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
    laser.scale.z = 100;
    laser.visible = true;

    // Find Target (Aim Assist)
    let targetEnemy: THREE.Group | null = null;
    let bestDist = AIM_ASSIST_RADIUS;

    enemiesRef.current.forEach(enemy => {
      if (!cameraRef.current) return;
      const screenPos = enemy.position.clone().project(cameraRef.current);
      // Distance in normalized screen space
      const d = Math.sqrt(Math.pow(screenPos.x - state.x, 2) + Math.pow(screenPos.y - state.y, 2));
      if (d < bestDist) {
        bestDist = d;
        targetEnemy = enemy;
      }
    });

    state.snap = targetEnemy;

    // Update Crosshair DOM Element
    if (crosshair) {
      crosshair.style.display = 'block';
      if (targetEnemy && cameraRef.current) {
         const snapPos = targetEnemy.position.clone().project(cameraRef.current);
         crosshair.style.left = `${(snapPos.x + 1) / 2 * 100}%`;
         crosshair.style.top = `${(-snapPos.y + 1) / 2 * 100}%`;
         crosshair.style.borderColor = '#ef4444'; // Red-500
         crosshair.style.width = '70px';
         crosshair.style.height = '70px';
      } else {
         crosshair.style.left = `${(state.x + 1) / 2 * 100}%`;
         crosshair.style.top = `${(-state.y + 1) / 2 * 100}%`;
         crosshair.style.borderColor = '#22c55e'; // Green-500
         crosshair.style.width = '50px';
         crosshair.style.height = '50px';
      }
    }
  };

  const onHandsResults = (results: any) => {
    if (!isGameRunningRef.current) return;

    // Reset hands state
    handsStateRef.current.forEach((h, i) => {
      h.active = false;
      if (lasersRef.current[i]) lasersRef.current[i].visible = false;
      if (crosshairRefs.current[i]) crosshairRefs.current[i]!.style.display = 'none';
    });

    if (!results.multiHandLandmarks) return;

    results.multiHandLandmarks.forEach((landmarks: any[], index: number) => {
      if (index >= 2) return;
      
      const state = handsStateRef.current[index];
      const indexTip = landmarks[8];
      const thumbTip = landmarks[4];

      state.active = true;
      // Mirror X for screen space - Use Index Tip for aiming
      state.x = (1 - indexTip.x) * 2 - 1;
      state.y = (1 - indexTip.y) * 2 - 1;

      // Detect Pinch Trigger using Tip-to-Tip distance
      // Distance between Thumb Tip (4) and Index Tip (8)
      const dist = Math.sqrt(Math.pow(thumbTip.x - indexTip.x, 2) + Math.pow(thumbTip.y - indexTip.y, 2));
      
      // State-based trigger logic
      const PINCH_THRESHOLD = 0.05;
      const RELEASE_THRESHOLD = 0.1;

      if (dist < PINCH_THRESHOLD) {
        if (!state.isPinched) {
          // Just pinched
          state.isPinched = true;
          shoot(index);
        }
      } else if (dist > RELEASE_THRESHOLD) {
        // Just released
        state.isPinched = false;
      }

      state.lastDist = dist;

      updateHandVisuals(index, landmarks);
    });
  };

  // --- INITIALIZATION ---
  useEffect(() => {
    if (!mountRef.current || !videoRef.current) return;

    // 1. Setup Three.js
    const width = window.innerWidth;
    const height = window.innerHeight;
    
    const scene = new THREE.Scene();
    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const light = new THREE.PointLight(0xffffff, 1, 100);
    light.position.set(0, 10, 10);
    scene.add(light);

    const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
    
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mountRef.current.appendChild(renderer.domElement);

    sceneRef.current = scene;
    cameraRef.current = camera;
    rendererRef.current = renderer;

    lasersRef.current = [createLaser(), createLaser()];

    // 2. Setup MediaPipe
    const hands = new window.Hands({ locateFile: (file: string) => `https://unpkg.com/@mediapipe/hands@${MP_VERSION}/${file}` });
    hands.setOptions({ maxNumHands: 2, modelComplexity: 0, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    hands.onResults(onHandsResults);

    // 3. Setup Camera
    if (videoRef.current) {
        const cam = new window.Camera(videoRef.current, {
            onFrame: async () => {
                const now = performance.now();
                if (now - lastDetectionTimeRef.current > (1000 / DETECTION_FPS)) {
                    try { 
                        await hands.send({image: videoRef.current}); 
                        lastDetectionTimeRef.current = now; 
                    } catch (e) {
                        console.error(e);
                    }
                }
            },
            width: width > 640 ? 1280 : 640,
            height: width > 640 ? 720 : 480
        });
        cameraUtilRef.current = cam;
        cam.start()
           .then(() => onGameReady())
           .catch((err: any) => console.error("Camera failed", err));
    }

    // 4. Animation Loop
    let animationFrameId: number;
    const animate = (time: number) => {
      animationFrameId = requestAnimationFrame(animate);
      
      // Animate Enemies
      if (sceneRef.current && isGameRunningRef.current) {
        const t = time * 0.001;
        enemiesRef.current.forEach((enemy, index) => {
            enemy.position.add(enemy.userData.velocity);
            // Erratic movement
            enemy.position.x += Math.sin(t * 10 + enemy.userData.buzzOffset) * 0.015;
            enemy.position.y += Math.cos(t * 8 + enemy.userData.buzzOffset) * 0.015;
            
            // Wing flapping
            const f = Math.sin(t * 60) * 0.6;
            enemy.userData.wings[0].rotation.z = -Math.PI/4 + f;
            enemy.userData.wings[1].rotation.z = Math.PI/4 - f;
            
            enemy.lookAt(0, 0, 10);
            
            // Cleanup if too close to camera
            if (enemy.position.z > 2) {
                sceneRef.current?.remove(enemy);
                enemiesRef.current.splice(index, 1);
                spawnEnemy();
            }
        });
      }

      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }
    };
    animate(0);

    // Resize Handler
    const handleResize = () => {
        if (!cameraRef.current || !rendererRef.current) return;
        cameraRef.current.aspect = window.innerWidth / window.innerHeight;
        cameraRef.current.updateProjectionMatrix();
        rendererRef.current.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(animationFrameId);
        if (mountRef.current && rendererRef.current) {
            mountRef.current.removeChild(rendererRef.current.domElement);
        }
        if (cameraUtilRef.current) {
            // Note: Camera util doesn't have a clean 'stop' that releases stream in older versions easily,
            // but we can try to prevent further callbacks.
        }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run once on mount

  // Watch for Game Status Changes
  useEffect(() => {
    if (gameStatus === GameStatus.PLAYING) {
        // Start/Reset Game
        scoreRef.current = 0;
        isGameRunningRef.current = true;
        
        // Reset Enemies
        if (sceneRef.current) {
            enemiesRef.current.forEach(e => sceneRef.current?.remove(e));
            enemiesRef.current = [];
            for(let i=0; i<MAX_ENEMIES; i++) spawnEnemy();
        }
    } else {
        isGameRunningRef.current = false;
        // Hide lasers when not playing
        lasersRef.current.forEach(l => l.visible = false);
    }
  }, [gameStatus]);

  return (
    <>
      <video ref={videoRef} className="fixed inset-0 w-full h-full object-cover z-0" playsInline autoPlay muted />
      <div ref={mountRef} className="fixed inset-0 z-10 pointer-events-none" />
      
      {/* Crosshairs */}
      <div 
        ref={el => { crosshairRefs.current[0] = el; }}
        className="fixed border-[3px] rounded-full hidden pointer-events-none transition-all duration-100 ease-linear z-20"
        style={{ transform: 'translate(-50%, -50%)' }}
      >
        <div className="absolute top-1/2 -left-[10px] -right-[10px] h-[2px] bg-current" />
        <div className="absolute left-1/2 -top-[10px] -bottom-[10px] w-[2px] bg-current" />
      </div>
      <div 
        ref={el => { crosshairRefs.current[1] = el; }}
        className="fixed border-[3px] rounded-full hidden pointer-events-none transition-all duration-100 ease-linear z-20"
        style={{ transform: 'translate(-50%, -50%)' }}
      >
        <div className="absolute top-1/2 -left-[10px] -right-[10px] h-[2px] bg-current" />
        <div className="absolute left-1/2 -top-[10px] -bottom-[10px] w-[2px] bg-current" />
      </div>
    </>
  );
};

export default GameCanvas;