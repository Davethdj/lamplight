// Placeholder art for the growth tree's ten stages, one component each, so each can be swapped
// for real art on its own. Every stage draws in the same 240 x 240 frame with its base at the
// middle of the ground line, so stages line up when one gives way to the next.
import type { ComponentType } from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { gradients, treeColors } from '../theme.ts';

export const ART_SIZE = 240;
const BASE_X = 120;
const GROUND_Y = 212;

type Blob = readonly [x: number, y: number, r: number];

/** The trunk and leaf gradients every stage shares. */
function Paints() {
  return (
    <Defs>
      <LinearGradient id="trunk" x1="0" y1="1" x2="0" y2="0">
        <Stop offset="0" stopColor={gradients.trunk[0]} />
        <Stop offset="1" stopColor={gradients.trunk[1]} />
      </LinearGradient>
      <RadialGradient id="leaf" cx="35%" cy="28%" r="80%">
        <Stop offset="0" stopColor={gradients.leaves[0]} />
        <Stop offset="0.5" stopColor={gradients.leaves[1]} />
        <Stop offset="1" stopColor={gradients.leaves[2]} />
      </RadialGradient>
      <LinearGradient id="spring" x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0" stopColor={gradients.stream[0]} stopOpacity="0.2" />
        <Stop offset="0.5" stopColor={gradients.stream[1]} stopOpacity="0.85" />
        <Stop offset="1" stopColor={gradients.stream[2]} stopOpacity="0.2" />
      </LinearGradient>
    </Defs>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <Svg width={ART_SIZE} height={ART_SIZE} viewBox={`0 0 ${ART_SIZE} ${ART_SIZE}`}>
      <Paints />
      <Ellipse cx={BASE_X} cy={GROUND_Y + 2} rx={44} ry={6} fill={treeColors.ground} />
      {children}
    </Svg>
  );
}

function Trunk({ d, width }: { d: string; width: number }) {
  return <Path d={d} stroke="url(#trunk)" strokeWidth={width} strokeLinecap="round" fill="none" />;
}

/** A single leaf, its stem at (x, y), turned `angle` degrees from upright. */
function Leaf({ x, y, angle, size }: { x: number; y: number; angle: number; size: number }) {
  const s = size;
  return (
    <Path
      d={`M0 0 C ${s * 0.6} ${-s * 0.2} ${s * 0.7} ${-s * 0.9} 0 ${-s * 1.25} C ${-s * 0.7} ${-s * 0.9} ${-s * 0.6} ${-s * 0.2} 0 0 Z`}
      fill="url(#leaf)"
      transform={`translate(${x} ${y}) rotate(${angle})`}
    />
  );
}

/** A crown of round leaf clusters, with a deeper shade under each for depth. */
function Crown({ blobs }: { blobs: readonly Blob[] }) {
  return (
    <G>
      {blobs.map(([x, y, r], i) => <Circle key={`s${i}`} cx={x + 2} cy={y + 4} r={r} fill={gradients.leaves[2]} opacity={0.55} />)}
      {blobs.map(([x, y, r], i) => <Circle key={`b${i}`} cx={x} cy={y} r={r} fill="url(#leaf)" />)}
    </G>
  );
}

function Blossoms({ at }: { at: readonly (readonly [number, number])[] }) {
  return (
    <G>
      {at.map(([x, y], i) => (
        <G key={i}>
          <Circle cx={x} cy={y} r={4.5} fill={i % 2 ? treeColors.blossomPink : treeColors.blossom} />
          <Circle cx={x} cy={y} r={1.6} fill={treeColors.blossomPink} />
        </G>
      ))}
    </G>
  );
}

function Fruit({ at }: { at: readonly (readonly [number, number])[] }) {
  return (
    <G>
      {at.map(([x, y], i) => (
        <G key={i}>
          <Circle cx={x} cy={y} r={5.5} fill={treeColors.fruit} />
          <Circle cx={x - 1.8} cy={y - 1.8} r={1.6} fill={treeColors.blossom} opacity={0.6} />
        </G>
      ))}
    </G>
  );
}

const CANOPY: readonly Blob[] = [
  [120, 86, 36], [86, 104, 28], [154, 104, 28], [100, 70, 24], [140, 68, 24],
  [68, 124, 18], [172, 124, 18], [120, 116, 26], [120, 58, 20],
];
const CANOPY_TRUNK = 'M120 212 C117 180 123 150 120 112 M120 160 C108 148 98 140 90 128 M121 150 C134 140 144 132 152 122';

export function Seed() {
  return (
    <Frame>
      <Ellipse cx={BASE_X} cy={GROUND_Y - 4} rx={11} ry={7.5} fill="url(#trunk)" />
      <Ellipse cx={BASE_X - 3} cy={GROUND_Y - 7} rx={3.5} ry={2} fill={treeColors.blossom} opacity={0.35} />
    </Frame>
  );
}

export function Sprout() {
  return (
    <Frame>
      <Ellipse cx={BASE_X} cy={GROUND_Y - 2} rx={9} ry={5.5} fill="url(#trunk)" />
      <Trunk d="M120 208 C120 198 121 190 120 182" width={3} />
      <Leaf x={120} y={185} angle={-55} size={13} />
      <Leaf x={120} y={185} angle={55} size={13} />
    </Frame>
  );
}

export function Seedling() {
  return (
    <Frame>
      <Trunk d="M120 212 C118 196 122 180 120 160" width={3.5} />
      <Leaf x={120} y={198} angle={-62} size={14} />
      <Leaf x={120} y={186} angle={58} size={16} />
      <Leaf x={120} y={173} angle={-48} size={17} />
      <Leaf x={120} y={163} angle={24} size={16} />
    </Frame>
  );
}

export function Sapling() {
  return (
    <Frame>
      <Trunk d="M120 212 C119 190 121 168 120 146 M120 176 C127 169 133 165 138 158" width={5} />
      <Crown blobs={[[120, 138, 20], [104, 150, 13], [136, 148, 14], [140, 156, 9]]} />
    </Frame>
  );
}

export function YoungTree() {
  return (
    <Frame>
      <Trunk d="M120 212 C118 186 122 160 120 128 M120 168 C111 160 104 154 98 146 M121 160 C130 152 137 146 142 138" width={7} />
      <Crown blobs={[[120, 116, 26], [98, 132, 18], [142, 132, 18], [108, 104, 16], [133, 102, 16]]} />
    </Frame>
  );
}

export function LeafyTree() {
  return (
    <Frame>
      <Trunk d="M120 212 C118 184 122 154 120 118 M120 164 C109 154 100 146 92 134 M121 154 C132 144 141 136 148 124" width={9} />
      <Crown blobs={[[120, 100, 30], [92, 116, 22], [148, 116, 22], [104, 86, 20], [138, 84, 20], [80, 130, 14], [160, 130, 14]]} />
    </Frame>
  );
}

export function FullCanopy() {
  return (
    <Frame>
      <Trunk d={CANOPY_TRUNK} width={11} />
      <Crown blobs={CANOPY} />
    </Frame>
  );
}

export function Blossoming() {
  return (
    <Frame>
      <Trunk d={CANOPY_TRUNK} width={11} />
      <Crown blobs={CANOPY} />
      <Blossoms at={[[104, 74], [132, 62], [148, 92], [92, 100], [120, 92], [70, 122], [168, 118], [112, 116], [140, 112], [120, 52], [84, 86], [158, 76]]} />
    </Frame>
  );
}

export function BearingFruit() {
  return (
    <Frame>
      <Trunk d={CANOPY_TRUNK} width={11} />
      <Crown blobs={CANOPY} />
      <Fruit at={[[98, 96], [128, 78], [150, 106], [112, 120], [76, 126], [166, 126], [138, 60], [104, 66]]} />
    </Frame>
  );
}

export function BySpring() {
  return (
    <Frame>
      {/* The spring at its base, then roots reaching toward it. */}
      <Path d="M44 214 C70 206 96 220 120 214 C146 208 170 220 198 212 C190 224 150 228 120 226 C88 228 54 224 44 214 Z" fill="url(#spring)" />
      <Trunk d="M120 212 C111 214 100 218 88 218 M120 212 C129 214 141 218 154 219 M120 210 C116 216 110 222 104 224 M120 210 C125 216 131 221 138 224" width={5} />
      <Trunk d="M120 212 C116 176 124 144 120 104 M120 160 C107 148 96 138 86 124 M121 148 C134 136 146 126 156 112" width={13} />
      <Crown blobs={[[120, 78, 40], [80, 98, 32], [160, 98, 32], [96, 58, 26], [144, 56, 26], [58, 122, 22], [182, 122, 22], [120, 112, 30], [120, 42, 22]]} />
      <Fruit at={[[96, 94], [132, 72], [156, 104], [112, 120], [70, 122], [174, 124]]} />
      <Blossoms at={[[108, 62], [146, 86], [84, 110], [124, 100], [62, 106], [180, 106]]} />
    </Frame>
  );
}

/** The art for each stage, in the order of TREE_STAGES. */
export const STAGE_ART: readonly ComponentType[] = [Seed, Sprout, Seedling, Sapling, YoungTree, LeafyTree, FullCanopy, Blossoming, BearingFruit, BySpring];
