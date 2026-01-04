import React, { useState, useEffect, useCallback, useRef } from 'react';
import GameCanvas from './components/GameCanvas';
import { UIOverlay } from './components/UIOverlay';
import { GameStatus } from './types';
import { GAME_DURATION } from './constants';
import { audioService } from './services/audioService';

const App: React.FC = () => {
  const [gameStatus, setGameStatus] = useState<GameStatus>(GameStatus.LOADING);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION);
  const [isMuted, setIsMuted] = useState(false);
  const [toasts, setToasts] = useState<{id: number, text: string, x: number, y: number}[]>([]);
  
  const timerRef = useRef<number | null>(null);

  const handleGameReady = useCallback(() => {
    setGameStatus(GameStatus.READY);
  }, []);

  const startGame = () => {
    audioService.resumeContext();
    audioService.startAmbientBuzz();
    setScore(0);
    setTimeLeft(GAME_DURATION);
    setGameStatus(GameStatus.PLAYING);

    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          endGame();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const endGame = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    audioService.stopAmbientBuzz();
    setGameStatus(GameStatus.GAME_OVER);
  };

  const restartGame = () => {
    startGame();
  };

  const toggleMute = () => {
    const newVal = !isMuted;
    setIsMuted(newVal);
    audioService.setMute(newVal);
  };

  const handleShowToast = (text: string, x: number, y: number) => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, text, x, y }]);
    setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== id));
    }, 1000);
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-black select-none">
      
      {/* 3D Game Layer */}
      <GameCanvas 
        gameStatus={gameStatus} 
        onScoreUpdate={setScore}
        onGameReady={handleGameReady}
        onShowToast={handleShowToast}
      />

      {/* Toasts Layer (rendered in App to sit between 3D and UI) */}
      <div className="fixed inset-0 pointer-events-none z-10 overflow-hidden">
        {toasts.map(toast => (
             <div 
             key={toast.id}
             className="absolute text-5xl font-black italic animate-bounce uppercase tracking-tighter text-green-400 drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)]"
             style={{ 
                 left: `${(toast.x + 1) / 2 * 100}%`, 
                 top: `${(-toast.y + 1) / 2 * 100}%` 
             }}
           >
             {toast.text}
           </div>
        ))}
      </div>

      {/* HUD & Menus */}
      <UIOverlay 
        gameStatus={gameStatus}
        score={score}
        timeLeft={timeLeft}
        isMuted={isMuted}
        onStart={startGame}
        onRestart={restartGame}
        onToggleMute={toggleMute}
      />
    </div>
  );
};

export default App;