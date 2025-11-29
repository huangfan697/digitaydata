import React, { useRef, useState, useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Group, Mesh, MathUtils, Euler } from 'three';
import { audioManager } from '../services/audioManager';

// --- Anime Girl Color Palette ---
const COLORS = {
  SKIN: "#FFF1E6",      // Porcelain skin
  HAIR: "#FFB7C5",      // Sakura Pink
  HAIR_DARK: "#F48FB1", // Darker pink for depth
  EYE_WHITE: "#FFFFFF",
  EYE_IRIS: "#29B6F6",  // Sky Blue
  EYE_PUPIL: "#01579B",
  SHIRT: "#FFFFFF",
  UNIFORM_DARK: "#303F9F", // Indigo/Navy
  RIBBON: "#FF4081",    // Hot Pink
  SKIRT: "#303F9F",
  SOCKS: "#263238",
  SHOES: "#5D4037"
};

/**
 * Procedural Hair Strand (Curved Cone/Cylinder)
 */
const HairStrand = ({ 
  position, 
  rotation, 
  scale = [1, 1, 1], 
  color = COLORS.HAIR 
}: { 
  position: [number, number, number], 
  rotation: [number, number, number], 
  scale?: [number, number, number],
  color?: string
}) => {
  return (
    <mesh position={position} rotation={rotation} scale={scale}>
      <coneGeometry args={[0.1, 0.8, 16]} />
      <meshStandardMaterial color={color} roughness={0.3} metalness={0.1} />
    </mesh>
  );
};

/**
 * Twin Tail Group
 */
const TwinTail = ({ side = 'left' }: { side: 'left' | 'right' }) => {
  const groupRef = useRef<Group>(null);
  const m = side === 'left' ? -1 : 1;

  useFrame((state) => {
    if (groupRef.current) {
      // Physics-like sway
      const t = state.clock.getElapsedTime();
      groupRef.current.rotation.z = (Math.sin(t * 2) * 0.05) + (side === 'left' ? 0.2 : -0.2);
    }
  });

  return (
    <group ref={groupRef} position={[0.6 * m, 0.3, -0.2]}>
      {/* Hair Tie */}
      <mesh position={[0, 0, 0]}>
        <torusGeometry args={[0.08, 0.03, 8, 16]} />
        <meshStandardMaterial color={COLORS.RIBBON} />
      </mesh>
      
      {/* Main Tail Volume */}
      <group position={[0.1 * m, -0.6, 0]} rotation={[0, 0, -0.2 * m]}>
         <mesh position={[0, 0, 0]} scale={[1, 1, 0.8]}>
            <capsuleGeometry args={[0.2, 1.2, 4, 16]} />
            <meshStandardMaterial color={COLORS.HAIR} />
         </mesh>
         
         {/* Loose Strands at bottom */}
         <mesh position={[0, -0.6, 0.1]} rotation={[3, 0, 0]}>
             <coneGeometry args={[0.15, 0.4, 16]} />
             <meshStandardMaterial color={COLORS.HAIR} />
         </mesh>
      </group>
    </group>
  );
};

const Eye = ({ side = 'left', blink = false }: { side: 'left' | 'right', blink: boolean }) => {
  if (blink) {
    // Closed Eye ( > < style)
    return (
      <group scale={[1, 1, 1]}>
         <mesh rotation={[0, 0, side === 'left' ? -0.2 : 0.2]}>
             <capsuleGeometry args={[0.02, 0.18, 4, 8]} />
             <meshStandardMaterial color="#5D4037" />
         </mesh>
         <mesh rotation={[0, 0, side === 'left' ? 1.2 : -1.2]} position={[0, 0.02, 0]}>
             <capsuleGeometry args={[0.02, 0.18, 4, 8]} />
             <meshStandardMaterial color="#5D4037" />
         </mesh>
      </group>
    );
  }

  // Open Eye
  return (
    <group>
      {/* Sclera */}
      <mesh scale={[1, 1.2, 1]}>
        <circleGeometry args={[0.13, 32]} />
        <meshBasicMaterial color={COLORS.EYE_WHITE} />
      </mesh>
      {/* Iris */}
      <group position={[0, 0, 0.01]}>
        <mesh scale={[0.8, 0.9, 1]}>
           <circleGeometry args={[0.1, 32]} />
           <meshBasicMaterial color={COLORS.EYE_IRIS} />
        </mesh>
        {/* Gradient/Shadow in eye (simulated with half circle) */}
        <mesh position={[0, 0.04, 0.001]} scale={[0.8, 0.5, 1]}>
           <circleGeometry args={[0.1, 32]} />
           <meshBasicMaterial color="#0277BD" />
        </mesh>
      </group>
      {/* Pupil */}
      <mesh position={[0, -0.01, 0.02]} scale={[0.8, 0.9, 1]}>
        <circleGeometry args={[0.04, 32]} />
        <meshBasicMaterial color={COLORS.EYE_PUPIL} />
      </mesh>
      {/* Highlights */}
      <mesh position={[-0.05, 0.05, 0.03]}>
        <circleGeometry args={[0.025, 16]} />
        <meshBasicMaterial color="white" />
      </mesh>
      <mesh position={[0.04, -0.04, 0.03]}>
        <circleGeometry args={[0.015, 16]} />
        <meshBasicMaterial color="white" opacity={0.7} transparent />
      </mesh>
      
      {/* Eyelashes */}
      <mesh position={[side === 'left' ? -0.12 : 0.12, 0.08, 0.01]} rotation={[0, 0, side === 'left' ? 0.5 : -0.5]}>
         <planeGeometry args={[0.08, 0.02]} />
         <meshBasicMaterial color="#3E2723" />
      </mesh>
    </group>
  );
};

const Mouth = () => {
  const meshRef = useRef<Group>(null);

  useFrame(() => {
    const energy = audioManager.getEnergy();
    if (meshRef.current) {
      // Map energy to mouth opening
      // Energy is roughly 0..1
      const openAmount = MathUtils.lerp(0.1, 0.6, energy * 1.5);
      
      // Scale the inner black part
      meshRef.current.scale.y = MathUtils.lerp(meshRef.current.scale.y, openAmount, 0.4);
    }
  });

  return (
    <group>
       {/* Lips/Mouth Outline */}
       <mesh position={[0, 0, 0]} scale={[1.2, 0.2, 1]}>
          <planeGeometry args={[0.15, 0.15]} />
          <meshBasicMaterial color="#E57373" transparent opacity={0.5} />
       </mesh>
       
       {/* Inner Mouth (Scales) */}
       <group ref={meshRef}>
         <mesh position={[0, 0, 0.01]}>
           <circleGeometry args={[0.06, 32]} />
           <meshBasicMaterial color="#880E4F" />
         </mesh>
         {/* Tongue */}
         <mesh position={[0, -0.03, 0.02]}>
            <circleGeometry args={[0.03, 32]} />
            <meshBasicMaterial color="#F48FB1" />
         </mesh>
       </group>
    </group>
  );
};

export const Avatar3D = () => {
  const groupRef = useRef<Group>(null);
  const [blink, setBlink] = useState(false);

  // Blink logic
  useEffect(() => {
    const triggerBlink = () => {
      setBlink(true);
      setTimeout(() => setBlink(false), 150); // Close duration
      
      // Random next blink 2s - 6s
      const nextBlink = Math.random() * 4000 + 2000;
      setTimeout(triggerBlink, nextBlink);
    };
    
    const timer = setTimeout(triggerBlink, 3000);
    return () => clearTimeout(timer);
  }, []);

  // Idle Animation (Breathing)
  useFrame((state) => {
    if (groupRef.current) {
      const t = state.clock.getElapsedTime();
      // Bobbing
      groupRef.current.position.y = -0.8 + Math.sin(t * 1) * 0.02;
      // Slight rotation
      groupRef.current.rotation.y = Math.sin(t * 0.5) * 0.03;
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.8, 0]}>
      
      {/* ================= HEAD ================= */}
      <group position={[0, 0.4, 0]} scale={[1, 1, 1]}>
        
        {/* Face Base */}
        <mesh position={[0, 0, 0]}>
          <sphereGeometry args={[0.52, 32, 32]} />
          <meshStandardMaterial color={COLORS.SKIN} roughness={0.4} />
        </mesh>
        
        {/* Chin Taper */}
        <mesh position={[0, -0.35, 0.15]} rotation={[3, 0, 0]} scale={[0.85, 1, 0.8]}>
          <coneGeometry args={[0.35, 0.4, 32]} />
          <meshStandardMaterial color={COLORS.SKIN} roughness={0.4} />
        </mesh>

        {/* Blush */}
        <mesh position={[0.25, -0.05, 0.45]} rotation={[0, -0.2, 0]}>
           <circleGeometry args={[0.08, 16]} />
           <meshBasicMaterial color="#FFCDD2" transparent opacity={0.4} />
        </mesh>
        <mesh position={[-0.25, -0.05, 0.45]} rotation={[0, 0.2, 0]}>
           <circleGeometry args={[0.08, 16]} />
           <meshBasicMaterial color="#FFCDD2" transparent opacity={0.4} />
        </mesh>

        {/* Eyes */}
        <group position={[0.22, 0.05, 0.46]} rotation={[0, -0.2, 0]}>
          <Eye side="right" blink={blink} />
        </group>
        <group position={[-0.22, 0.05, 0.46]} rotation={[0, 0.2, 0]}>
          <Eye side="left" blink={blink} />
        </group>

        {/* Eyebrows */}
        <mesh position={[0.22, 0.22, 0.45]} rotation={[0, 0, -0.1]}>
           <capsuleGeometry args={[0.015, 0.15, 4, 8]} />
           <meshBasicMaterial color={COLORS.HAIR_DARK} />
        </mesh>
        <mesh position={[-0.22, 0.22, 0.45]} rotation={[0, 0, 0.1]}>
           <capsuleGeometry args={[0.015, 0.15, 4, 8]} />
           <meshBasicMaterial color={COLORS.HAIR_DARK} />
        </mesh>

        {/* Nose */}
        <mesh position={[0, -0.08, 0.52]}>
          <sphereGeometry args={[0.015, 8, 8]} />
          <meshBasicMaterial color="#E0C0A0" transparent opacity={0.6} />
        </mesh>

        {/* Mouth */}
        <group position={[0, -0.22, 0.48]} rotation={[0.1, 0, 0]}>
           <Mouth />
        </group>

        {/* ================= HAIR ================= */}
        
        {/* Back Head Volume */}
        <mesh position={[0, 0.1, -0.1]} scale={[1.05, 1.05, 1.1]}>
           <sphereGeometry args={[0.53, 32, 32]} />
           <meshStandardMaterial color={COLORS.HAIR} />
        </mesh>

        {/* Bangs (Front) */}
        <group position={[0, 0.35, 0.45]}>
           {/* Center */}
           <mesh rotation={[0, 0, 0]} position={[0, -0.1, 0]}>
              <coneGeometry args={[0.15, 0.5, 16]} />
              <meshStandardMaterial color={COLORS.HAIR} />
           </mesh>
           {/* Left */}
           <mesh rotation={[0, 0, 0.4]} position={[-0.15, -0.05, -0.05]}>
              <coneGeometry args={[0.12, 0.5, 16]} />
              <meshStandardMaterial color={COLORS.HAIR} />
           </mesh>
            <mesh rotation={[0, 0, 0.8]} position={[-0.35, 0.05, -0.1]}>
              <coneGeometry args={[0.12, 0.5, 16]} />
              <meshStandardMaterial color={COLORS.HAIR} />
           </mesh>
           {/* Right */}
           <mesh rotation={[0, 0, -0.4]} position={[0.15, -0.05, -0.05]}>
              <coneGeometry args={[0.12, 0.5, 16]} />
              <meshStandardMaterial color={COLORS.HAIR} />
           </mesh>
           <mesh rotation={[0, 0, -0.8]} position={[0.35, 0.05, -0.1]}>
              <coneGeometry args={[0.12, 0.5, 16]} />
              <meshStandardMaterial color={COLORS.HAIR} />
           </mesh>
        </group>
        
        {/* Side Locks (Framing Face) */}
        <mesh position={[-0.45, -0.2, 0.2]} rotation={[0, 0, 0.1]}>
           <capsuleGeometry args={[0.08, 0.8]} />
           <meshStandardMaterial color={COLORS.HAIR} />
        </mesh>
        <mesh position={[0.45, -0.2, 0.2]} rotation={[0, 0, -0.1]}>
           <capsuleGeometry args={[0.08, 0.8]} />
           <meshStandardMaterial color={COLORS.HAIR} />
        </mesh>

        {/* Twin Tails */}
        <TwinTail side="left" />
        <TwinTail side="right" />

      </group>

      {/* ================= BODY ================= */}
      <group position={[0, -0.6, 0]}>
         
         {/* Neck */}
         <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.08, 0.1, 0.3]} />
            <meshStandardMaterial color={COLORS.SKIN} />
         </mesh>

         {/* Sailor Collar (Back) */}
         <mesh position={[0, 0.15, -0.15]} rotation={[0.2, 0, 0]}>
            <boxGeometry args={[0.5, 0.05, 0.3]} />
            <meshStandardMaterial color={COLORS.UNIFORM_DARK} />
         </mesh>

         {/* Torso / Shirt */}
         <mesh position={[0, -0.2, 0]}>
            <cylinderGeometry args={[0.2, 0.25, 0.8]} />
            <meshStandardMaterial color={COLORS.SHIRT} />
         </mesh>

         {/* Sailor Collar (Front Flap) */}
         <mesh position={[0, 0.1, 0.21]} rotation={[Math.PI, 0, 0]}>
             <coneGeometry args={[0.2, 0.4, 3]} />
             <meshStandardMaterial color={COLORS.UNIFORM_DARK} />
         </mesh>

         {/* Big Ribbon */}
         <group position={[0, -0.1, 0.25]} scale={[1.5, 1.5, 1.5]}>
            <mesh rotation={[1.57, 0, 0]}>
               <cylinderGeometry args={[0.04, 0.04, 0.05]} />
               <meshStandardMaterial color={COLORS.RIBBON} />
            </mesh>
            <mesh position={[-0.12, 0, 0]} rotation={[0, 0, -0.5]}>
               <coneGeometry args={[0.08, 0.25, 4, 1]} />
               <meshStandardMaterial color={COLORS.RIBBON} />
            </mesh>
            <mesh position={[0.12, 0, 0]} rotation={[0, 0, 0.5]}>
               <coneGeometry args={[0.08, 0.25, 4, 1]} />
               <meshStandardMaterial color={COLORS.RIBBON} />
            </mesh>
         </group>

         {/* Skirt */}
         <group position={[0, -0.7, 0]}>
            {/* Main Skirt Cone */}
            <mesh>
               <cylinderGeometry args={[0.26, 0.5, 0.5, 16]} />
               <meshStandardMaterial color={COLORS.SKIRT} />
            </mesh>
            {/* Pleats (simulated with thin boxes around) */}
            {[...Array(8)].map((_, i) => (
               <mesh key={i} rotation={[0, (i / 8) * Math.PI * 2, 0]} position={[0, 0, 0]}>
                  <mesh position={[0.3, -0.1, 0]} rotation={[0, 0, -0.3]}>
                     <boxGeometry args={[0.1, 0.55, 0.02]} />
                     <meshStandardMaterial color={COLORS.UNIFORM_DARK} />
                  </mesh>
               </mesh>
            ))}
         </group>

         {/* Arms */}
         {/* Left Arm */}
         <group position={[-0.32, 0.1, 0]} rotation={[0, 0, 0.3]}>
            <mesh position={[0, -0.25, 0]}>
               <cylinderGeometry args={[0.07, 0.06, 0.55]} />
               <meshStandardMaterial color={COLORS.SHIRT} />
            </mesh>
            <mesh position={[0, -0.55, 0]}>
               <sphereGeometry args={[0.07]} />
               <meshStandardMaterial color={COLORS.SKIN} />
            </mesh>
         </group>

         {/* Right Arm */}
         <group position={[0.32, 0.1, 0]} rotation={[0, 0, -0.3]}>
            <mesh position={[0, -0.25, 0]}>
               <cylinderGeometry args={[0.07, 0.06, 0.55]} />
               <meshStandardMaterial color={COLORS.SHIRT} />
            </mesh>
            <mesh position={[0, -0.55, 0]}>
               <sphereGeometry args={[0.07]} />
               <meshStandardMaterial color={COLORS.SKIN} />
            </mesh>
         </group>

      </group>
    </group>
  );
};