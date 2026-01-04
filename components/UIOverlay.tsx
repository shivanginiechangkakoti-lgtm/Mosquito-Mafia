import React from 'react';
import { GameStatus } from '../types';

interface UIOverlayProps {
  gameStatus: GameStatus;
  score: number;
  timeLeft: number;
  isMuted: boolean;
  onStart: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
}

export const UIOverlay: React.FC<UIOverlayProps> = ({ 
  gameStatus, 
  score, 
  timeLeft, 
  isMuted, 
  onStart, 
  onRestart, 
  onToggleMute 
}) => {
  return (
    <div className="fixed inset-0 pointer-events-none z-20">
      
      {/* HUD - Always visible during play */}
      <div className="absolute top-4 left-4 right-4 flex justify-between items-start">
        <div className="flex space-x-2">
          <div className="bg-green-900/80 backdrop-blur border border-green-500/30 px-4 py-2 rounded-xl text-center min-w-[80px]">
            <div className="text-[10px] text-green-400 font-mono uppercase font-bold">Kills</div>
            <div className="text-2xl font-black text-white">{score}</div>
          </div>
          <div className="bg-green-900/80 backdrop-blur border border-red-500/30 px-4 py-2 rounded-xl text-center min-w-[80px]">
            <div className="text-[10px] text-red-400 font-mono uppercase font-bold">Time</div>
            <div className={`text-2xl font-black ${timeLeft < 10 ? 'text-red-500 animate-pulse' : 'text-white'}`}>
              {timeLeft}s
            </div>
          </div>
        </div>

        <button 
          onClick={onToggleMute} 
          className="pointer-events-auto bg-green-900/80 backdrop-blur border border-green-500/30 p-3 rounded-xl hover:bg-green-800 transition-colors"
        >
          {isMuted ? (
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                <line x1="23" y1="9" x2="17" y2="15"></line>
                <line x1="17" y1="9" x2="23" y2="15"></line>
            </svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#4ade80" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
            </svg>
          )}
        </button>
      </div>

      {/* Loading Screen */}
      {gameStatus === GameStatus.LOADING && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/80 backdrop-blur-sm pointer-events-auto">
          <div className="bg-black/80 border border-green-500/30 p-10 rounded-3xl max-w-[90%] w-full text-center relative overflow-hidden">
            <div className="scanline"></div>
            <h1 className="text-4xl md:text-5xl font-black text-green-400 tracking-tighter mb-4 italic">MOSQUITO MAFIA</h1>
            <div className="py-10">
              <div className="text-green-500 text-sm font-mono animate-pulse uppercase tracking-widest">Waking Exterminator...</div>
              <div className="w-full bg-green-900 h-1 mt-4 rounded-full overflow-hidden">
                <div className="bg-green-400 h-full w-[60%] animate-[pulse_2s_infinite]"></div>
              </div>
            </div>
            <p className="text-green-600 text-xs font-mono">Allow camera access to continue</p>
          </div>
        </div>
      )}

      {/* Start Screen (Ready) */}
      {gameStatus === GameStatus.READY && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm pointer-events-auto transition-opacity duration-500">
           <div className="bg-green-900/90 border border-green-500/50 p-10 rounded-3xl max-w-[90%] w-full text-center relative shadow-[0_0_50px_rgba(34,197,94,0.2)]">
            <h1 className="text-5xl font-black text-green-400 tracking-tighter mb-4 italic">SYSTEM READY</h1>
            <p className="text-green-200 mb-8 font-mono text-sm">Pinch your index and thumb to shoot.</p>
            <button 
              onClick={onStart}
              className="w-full py-5 bg-green-600 hover:bg-green-500 text-black font-black rounded-2xl transition-all transform hover:scale-105 uppercase tracking-widest text-lg shadow-lg shadow-green-500/50"
            >
              Start Hunt
            </button>
          </div>
        </div>
      )}

      {/* Game Over Screen */}
      {gameStatus === GameStatus.GAME_OVER && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/80 backdrop-blur pointer-events-auto">
          <div className="bg-red-900/20 border border-red-500/50 p-10 rounded-3xl text-center max-w-[90%] w-full md:w-auto relative overflow-hidden">
            <div className="absolute inset-0 bg-red-500/5 animate-pulse"></div>
            <h2 className="text-4xl font-black text-red-500 mb-2 italic relative z-10">HUNT OVER</h2>
            <div className="text-7xl font-black text-white my-6 relative z-10">{score}</div>
            <div className="text-red-400 font-mono text-sm mb-8 uppercase tracking-widest relative z-10">Mosquitoes Neutralized</div>
            <button 
              onClick={onRestart}
              className="relative z-10 px-12 py-5 bg-red-600 hover:bg-red-500 text-white font-black rounded-2xl transition-all transform hover:scale-105 uppercase tracking-widest shadow-lg shadow-red-600/40"
            >
              Re-Deploy
            </button>
          </div>
        </div>
      )}
    </div>
  );
};