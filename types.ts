import * as THREE from 'three';

export enum GameStatus {
  LOADING = 'LOADING',
  READY = 'READY',
  PLAYING = 'PLAYING',
  GAME_OVER = 'GAME_OVER'
}

export interface HandState {
  id: number;
  active: boolean;
  trigger: boolean;
  isPinched: boolean;
  lastDist: number;
  x: number;
  y: number;
  snap: THREE.Group | null;
}

// Global types for MediaPipe libraries loaded via CDN
declare global {
  interface Window {
    Hands: any;
    Camera: any;
    THREE: typeof import('three');
    webkitAudioContext: typeof AudioContext;
  }
}