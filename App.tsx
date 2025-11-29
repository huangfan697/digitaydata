import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Stars, ContactShadows } from '@react-three/drei';
import { Send, Mic, Play, Loader2, Volume2 } from 'lucide-react';

import { Avatar3D } from './components/Avatar3D';
import { audioManager } from './services/audioManager';
import { ChatMessage, MessageType, WSMessage } from './types';

// Backend WS endpoint (Spring WebFlux): /ws/voice
const WS_URL = 'ws://localhost:8899/ws/voice';

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [audioInitialized, setAudioInitialized] = useState(false);
  const [isTalking, setIsTalking] = useState(false);
  
  const ws = useRef<WebSocket | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Initialize Audio Context on user interaction
  const handleStartInteraction = async () => {
    await audioManager.init();
    setAudioInitialized(true);
  };

  // WebSocket Connection
  useEffect(() => {
    // Prevent double connection in React Strict Mode
    if (ws.current) return;

    const connect = () => {
      // NOTE: In a real app, use the actual URL. 
      // This demo assumes the backend is running or will retry.
      const socket = new WebSocket(WS_URL);

      socket.onopen = () => {
        setIsConnected(true);
        console.log('Connected to Digital Human Backend');
      };

      socket.onclose = () => {
        setIsConnected(false);
        ws.current = null;
        // Simple retry logic
        setTimeout(connect, 3000);
      };

      socket.onmessage = async (event) => {
        try {
          const data: WSMessage = JSON.parse(event.data);
          
          if (data.type === MessageType.TEXT) {
            // Map 'asr' (Automatic Speech Recognition) to 'user' role for UI
            const uiRole = data.role === 'asr' ? 'user' : 'llm';
            
            setMessages(prev => {
              // Avoid duplicate 'user' messages if we added them optimistically
              // Ideally check IDs, here we just append
              return [...prev, {
                id: Date.now().toString(),
                role: uiRole,
                text: data.text
              }];
            });
          } 
          else if (data.type === MessageType.AUDIO) {
            // Queue audio for playback; auto init audio context if not yet initialized
            if (!audioInitialized) {
              await audioManager.init();
              setAudioInitialized(true);
            }
            await audioManager.queueAudio(data.audio);
            setIsTalking(true);
          } 
          else if (data.type === MessageType.EVENT) {
            if (data.event === 'tts_complete') {
              setIsTalking(false);
            }
          }
        } catch (e) {
          console.error("Failed to parse WS message", e);
        }
      };

      ws.current = socket;
    };

    connect();

    return () => {
      if (ws.current) {
        ws.current.close();
        ws.current = null;
      }
    };
  }, [audioInitialized]);

  // Auto-scroll chat
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (!input.trim() || !ws.current) return;

    // Add user message to UI immediately (Optimistic UI)
    const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', text: input };
    setMessages(prev => [...prev, userMsg]);

    // Send plain text (backend will treat as text input)
    ws.current.send(input); 
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSend();
  };

  return (
    <div className="relative w-full h-screen bg-slate-900 text-slate-100 overflow-hidden font-sans">
      
      {/* 3D Scene Layer */}
      <div className="absolute inset-0 z-0">
        <Canvas camera={{ position: [0, 0, 3.5], fov: 30 }}> 
          <color attach="background" args={['#1e293b']} />
          <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />
          
          {/* Soft Beauty Lighting - Adjusted intensities to compensate for missing Environment */}
          <ambientLight intensity={1.1} />
          <directionalLight position={[2, 2, 5]} intensity={1.0} castShadow />
          <directionalLight position={[-2, 2, 5]} intensity={0.6} color="#E1BEE7" /> {/* Purple fill */}
          <pointLight position={[0, -1, 3]} intensity={0.5} color="#FFCDD2" /> {/* Warm bounce */}
          
          <Avatar3D />
          
          <ContactShadows resolution={1024} scale={10} blur={2} opacity={0.5} far={10} color="#000000" />
          
          <OrbitControls 
            target={[0, -0.3, 0]} 
            enableZoom={false} 
            maxPolarAngle={Math.PI / 1.8} 
            minPolarAngle={Math.PI / 2.5} 
          />
        </Canvas>
      </div>

      {/* Start Overlay (Audio Context Policy) */}
      {!audioInitialized && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm">
          <div className="text-center p-8 bg-slate-800 rounded-2xl shadow-2xl border border-slate-700 max-w-md">
            <h1 className="text-3xl font-bold text-pink-500 mb-4">Digital Assistant</h1>
            <p className="text-slate-300 mb-8">
              Hello! I'm ready to chat.<br/>Please enable audio to hear my voice.
            </p>
            <button 
              onClick={handleStartInteraction}
              className="flex items-center justify-center gap-2 mx-auto px-8 py-4 bg-pink-600 hover:bg-pink-500 text-white font-bold rounded-full transition-all transform hover:scale-105"
            >
              <Volume2 className="w-6 h-6" />
              Wake Up Avatar
            </button>
          </div>
        </div>
      )}

      {/* Connection Status Indicator */}
      <div className="absolute top-4 left-4 z-10 flex items-center gap-2 px-3 py-1.5 bg-slate-800/80 backdrop-blur rounded-full border border-slate-700">
        <div className={`w-2.5 h-2.5 rounded-full ${isConnected ? 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)]' : 'bg-red-500'}`} />
        <span className="text-xs font-medium text-slate-300">
          {isConnected ? 'ONLINE' : 'OFFLINE'}
        </span>
      </div>

      {/* Chat Interface Layer */}
      <div className="absolute top-0 right-0 h-full w-full md:w-[400px] bg-gradient-to-l from-slate-900 via-slate-900/90 to-transparent z-10 flex flex-col pointer-events-none">
        
        {/* Chat Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 pt-20 pointer-events-auto space-y-4" ref={scrollRef}>
          {messages.length === 0 && (
            <div className="text-center text-slate-500 mt-20 text-sm">
              <p>Virtual Avatar System v1.0</p>
              <p>Type a message to start...</p>
            </div>
          )}
          
          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div 
                className={`max-w-[85%] px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-lg ${
                  msg.role === 'user' 
                    ? 'bg-pink-600 text-white rounded-br-none' 
                    : 'bg-slate-800/90 border border-slate-700 text-slate-200 rounded-bl-none backdrop-blur-md'
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))}
          
          {isTalking && (
            <div className="flex justify-start">
              <div className="flex gap-1 items-center px-4 py-2 bg-slate-800/50 rounded-full">
                <div className="w-1.5 h-1.5 bg-pink-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-1.5 h-1.5 bg-pink-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-1.5 h-1.5 bg-pink-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="p-4 pointer-events-auto bg-slate-900/50 backdrop-blur-md">
          <div className="relative flex items-center gap-2">
            <input
              type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Say something..."
            className="w-full bg-slate-800 border border-slate-700 text-white placeholder-slate-500 rounded-full py-3 pl-5 pr-12 focus:outline-none focus:ring-2 focus:ring-pink-500/50 focus:border-pink-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <button 
            onClick={handleSend}
            disabled={!input.trim() || !isConnected}
              className="absolute right-1.5 p-2 bg-pink-600 hover:bg-pink-500 text-white rounded-full transition-colors disabled:opacity-0 disabled:scale-75 transform duration-200"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <div className="text-center mt-2">
             <p className="text-[10px] text-slate-600 uppercase tracking-widest">
               AI Interface // {audioInitialized ? 'Voice Active' : 'Muted'}
             </p>
          </div>
        </div>

      </div>
    </div>
  );
}
