// Player skins / cosmetics. A skin is a colour scheme for the blocky
// character: it drives the first-person arm you see while playing and the
// avatar preview in the lobby picker. Free skins are always available;
// the rest unlock with coins earned from playing. No skin changes gameplay.

export interface SkinDef {
  id: string;
  name: string;
  skin: string; // skin tone (head / hands)
  hair: string;
  shirt: string;
  pants: string;
  cost: number; // coins to unlock; 0 = free
}

export const SKINS: SkinDef[] = [
  { id: "classic", name: "Classic", skin: "#e8b88a", hair: "#8a5a2b", shirt: "#3d8fe8", pants: "#2e4a7a", cost: 0 },
  { id: "sunny", name: "Sunny", skin: "#c98a5a", hair: "#2b2b2b", shirt: "#f2c230", pants: "#7a4a21", cost: 0 },
  { id: "forest", name: "Forest", skin: "#8a5a3a", hair: "#1d2733", shirt: "#37b95f", pants: "#2c5c2e", cost: 0 },
  { id: "berry", name: "Berry", skin: "#e8b88a", hair: "#7a2b4a", shirt: "#b04ae8", pants: "#4a2b66", cost: 100 },
  { id: "crimson", name: "Crimson", skin: "#d8a078", hair: "#3a2b1b", shirt: "#d84a4a", pants: "#333a44", cost: 150 },
  { id: "shadow", name: "Shadow", skin: "#d8cfc0", hair: "#14181f", shirt: "#2b3440", pants: "#14181f", cost: 200 },
  { id: "golden", name: "Golden", skin: "#e8b88a", hair: "#f5d13d", shirt: "#f5d13d", pants: "#8a6d1f", cost: 300 },
  { id: "rainbow", name: "Rainbow", skin: "#c98a5a", hair: "#e86fd0", shirt: "#e86fd0", pants: "#3d8fe8", cost: 500 },
  { id: "alex", name: "Alex", skin: "#d7aa82", hair: "#5a3820", shirt: "#e85d50", pants: "#4a90b8", cost: 0 },
  { id: "alex-2", name: "Alex 2", skin: "#d7aa82", hair: "#5a3820", shirt: "#e85d50", pants: "#4a90b8", cost: 0 },
  { id: "sam", name: "Sam", skin: "#8d5a3c", hair: "#24201d", shirt: "#e0a72f", pants: "#4d6680", cost: 0 },
  { id: "jamie", name: "Jamie", skin: "#c98a5a", hair: "#7c4b2c", shirt: "#58a7dc", pants: "#356b82", cost: 0 },
  { id: "riley", name: "Riley", skin: "#e8b88a", hair: "#2f2a25", shirt: "#7b58c7", pants: "#3f3f68", cost: 0 },
  { id: "casey", name: "Casey", skin: "#a66b48", hair: "#181818", shirt: "#4dbf83", pants: "#2f5f50", cost: 0 },
  { id: "jordan", name: "Jordan", skin: "#d9a078", hair: "#503727", shirt: "#ef8f45", pants: "#5e5a73", cost: 0 },
  { id: "taylor", name: "Taylor", skin: "#f0c9a5", hair: "#c98a55", shirt: "#f0b0bd", pants: "#5c6da0", cost: 0 },
  { id: "morgan", name: "Morgan", skin: "#c98a5a", hair: "#6b4028", shirt: "#4fc1c7", pants: "#3f6a75", cost: 0 },
  { id: "robin", name: "Robin", skin: "#9a6547", hair: "#1d1d22", shirt: "#d9d34f", pants: "#59604a", cost: 0 },
  { id: "charlie", name: "Charlie", skin: "#e0ad7d", hair: "#8c5d38", shirt: "#ef6f73", pants: "#6b5272", cost: 0 },
  { id: "quinn", name: "Quinn", skin: "#7c4f38", hair: "#151515", shirt: "#60aee8", pants: "#35465d", cost: 0 },
  { id: "avery", name: "Avery", skin: "#d7a179", hair: "#b17a4b", shirt: "#f1cf64", pants: "#65734a", cost: 0 },
  { id: "rowan", name: "Rowan", skin: "#a96f50", hair: "#2e251f", shirt: "#55b49a", pants: "#3a554c", cost: 0 },
  { id: "sky", name: "Sky", skin: "#e6b98f", hair: "#3d78b8", shirt: "#69bdf7", pants: "#3e668f", cost: 0 },
  { id: "chidi", name: "Chidi", skin: "#7c4f38", hair: "#171717", shirt: "#58a86c", pants: "#35465d", cost: 0 },
  { id: "kai", name: "Kai", skin: "#d5a36f", hair: "#171717", shirt: "#e95f45", pants: "#39434f", cost: 0 },
  { id: "remy", name: "Remy", skin: "#9d6848", hair: "#26201d", shirt: "#9a75d6", pants: "#55446e", cost: 0 },
  { id: "max", name: "Max", skin: "#c58a61", hair: "#6a442c", shirt: "#5a83d8", pants: "#354a70", cost: 0 },
  { id: "leo", name: "Leo", skin: "#b97850", hair: "#3a2a20", shirt: "#f19a38", pants: "#4f5d73", cost: 0 },
  { id: "zara", name: "Zara", skin: "#8d5a3c", hair: "#241711", shirt: "#d84f84", pants: "#6b3c58", cost: 0 },
  { id: "emma", name: "Emma", skin: "#e6b98f", hair: "#9a6540", shirt: "#73b9e8", pants: "#4d6680", cost: 0 },
  { id: "nia", name: "Nia", skin: "#704733", hair: "#17130f", shirt: "#f0b84c", pants: "#5d4b31", cost: 0 },
  { id: "omar", name: "Omar", skin: "#9c6848", hair: "#1a1715", shirt: "#5cae78", pants: "#3e5749", cost: 0 },
  { id: "priya", name: "Priya", skin: "#bd8058", hair: "#241712", shirt: "#a66bd8", pants: "#604676", cost: 0 },
  { id: "theo", name: "Theo", skin: "#d5a27a", hair: "#4b3425", shirt: "#58a9d8", pants: "#465c72", cost: 0 },
  { id: "mei", name: "Mei", skin: "#d6a47d", hair: "#171717", shirt: "#ef6f85", pants: "#65445a", cost: 0 },
  { id: "diego", name: "Diego", skin: "#b9794f", hair: "#2b211b", shirt: "#55a86c", pants: "#415746", cost: 0 },
  { id: "ava", name: "Ava", skin: "#d89f73", hair: "#8a5a2b", shirt: "#df718d", pants: "#6a4a5c", cost: 0 },
  { id: "kofi", name: "Kofi", skin: "#6f4732", hair: "#121212", shirt: "#e0b044", pants: "#67502f", cost: 0 },
  { id: "dream", name: "Dream", skin: "#d8b39a", hair: "#6a4a32", shirt: "#52a85a", pants: "#3f4f35", cost: 0 },
  { id: "miles-morales", name: "Miles Morales", skin: "#8d5a3c", hair: "#171717", shirt: "#e02a3f", pants: "#232631", cost: 0 },
  { id: "symmetrical-dream", name: "Symmetrical Dream", skin: "#d8b39a", hair: "#e4d7c4", shirt: "#6fb2df", pants: "#39475a", cost: 0 },
];

export function skinById(id: string): SkinDef {
  return SKINS.find((s) => s.id === id) ?? SKINS[0]!;
}
