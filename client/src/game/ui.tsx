import { atlasDataURL, atlasRows, tilePosition, COLS } from "./textures";
import { itemTile, BLOCK_MAP, isInventoryCube } from "./blocks";

export function ItemIcon({ id, size = 36 }: { id: string; size?: number }) {
  if (!id) return <div style={{ width: size, height: size }} />;
  const tile = itemTile(id);
  const { x, y } = tilePosition(tile);
  const rows = atlasRows();
  const px = COLS <= 1 ? 0 : (x / (COLS - 1)) * 100;
  const py = rows <= 1 ? 0 : (y / (rows - 1)) * 100;
  return (
    <div
      className="vc-icon"
      aria-hidden
      style={{
        width: size,
        height: size,
        backgroundImage: `url(${atlasDataURL()})`,
        backgroundSize: `${COLS * 100}% ${rows * 100}%`,
        backgroundPosition: `${px}% ${py}%`,
      }}
    />
  );
}

export function Hearts({ health }: { health: number }) {
  return (
    <div className="flex gap-[2px]" role="img" aria-label={`Health ${health} of 20`}>
      {Array.from({ length: 10 }, (_, i) => {
        const v = health - i * 2;
        const fill = v >= 2 ? "#e03333" : v === 1 ? "url(#halfHeart)" : "#3a3f46";
        return (
          <svg key={i} width="20" height="18" viewBox="0 0 20 18">
            <path d="M10 16.5 L2.8 9.6 C0.6 7.4 0.6 4 2.9 2.2 C5 0.6 8.2 1.2 10 3.6 C11.8 1.2 15 0.6 17.1 2.2 C19.4 4 19.4 7.4 17.2 9.6 Z" fill={fill} stroke="#141a21" strokeWidth="1.4" />
            {v === 1 && <path d="M10 16.5 L2.8 9.6 C0.6 7.4 0.6 4 2.9 2.2 C5 0.6 8.2 1.2 10 3.6 Z" fill="#e03333" />}
          </svg>
        );
      })}
    </div>
  );
}

export function HungerBar({ hunger }: { hunger: number }) {
  return (
    <div className="flex gap-[2px]" role="img" aria-label={`Food ${hunger} of 20`}>
      {Array.from({ length: 10 }, (_, i) => {
        const v = hunger - i * 2;
        const full = v >= 2, half = v === 1;
        return (
          <svg key={i} width="18" height="18" viewBox="0 0 18 18">
            <g transform="rotate(35 9 9)">
              <rect x="7.4" y="6" width="3.4" height="8" rx="1.4" fill={full || half ? "#c98a4a" : "#3a3f46"} stroke="#141a21" strokeWidth="1" />
              <circle cx="6.4" cy="5" r="2.9" fill={full ? "#d84a4a" : half ? "#a03a3a" : "#3a3f46"} stroke="#141a21" strokeWidth="1" />
              <circle cx="11.6" cy="5" r="2.9" fill={full ? "#d84a4a" : "#3a3f46"} stroke="#141a21" strokeWidth="1" />
            </g>
          </svg>
        );
      })}
    </div>
  );
}

export function InventoryIcon({ id, size = 40 }: { id: string; size?: number }) {
  if (!id || !BLOCK_MAP.has(id) || !isInventoryCube(id)) return <ItemIcon id={id} size={size} />;

  const block = BLOCK_MAP.get(id)!;
  const face = (tile: string) => {
    const { x, y } = tilePosition(tile);
    const rows = atlasRows();
    const px = COLS <= 1 ? 0 : (x / (COLS - 1)) * 100;
    const py = rows <= 1 ? 0 : (y / (rows - 1)) * 100;
    return {
      backgroundImage: `url(${atlasDataURL()})`,
      backgroundSize: `${COLS * 100}% ${rows * 100}%`,
      backgroundPosition: `${px}% ${py}%`,
      imageRendering: "pixelated" as const,
    };
  };

  const top = block.tiles[0];
  const side = block.tiles[1];
  return (
    <div aria-hidden className="relative" style={{ width: size, height: size, imageRendering: "pixelated", filter: "drop-shadow(2px 3px 1px rgba(0,0,0,0.32))" }}>
      <div className="absolute" style={{ left: size * 0.06, top: 0, width: size * 0.88, height: size * 0.48, clipPath: "polygon(50% 0, 100% 38%, 50% 100%, 0 38%)", filter: "brightness(1.10)", border: "1px solid rgba(0,0,0,0.18)", ...face(top) }} />
      <div className="absolute" style={{ left: size * 0.06, top: size * 0.18, width: size * 0.44, height: size * 0.69, clipPath: "polygon(0 22%, 100% 0, 100% 78%, 0 100%)", filter: "brightness(0.68)", border: "1px solid rgba(0,0,0,0.22)", ...face(side) }} />
      <div className="absolute" style={{ left: size * 0.50, top: size * 0.18, width: size * 0.44, height: size * 0.69, clipPath: "polygon(0 0, 100% 22%, 100% 100%, 0 78%)", filter: "brightness(0.88)", border: "1px solid rgba(0,0,0,0.22)", ...face(side) }} />
    </div>
  );
}
