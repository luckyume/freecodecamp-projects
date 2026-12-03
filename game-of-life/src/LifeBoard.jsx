import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { lineBetween } from './life.js';

const COLORS = {
  background: '#0e1528',
  grid: '#172140',
  newborn: '#c3ffe8', // born this generation
  young: '#45dbb0', // alive for 2-4 generations
  old: '#1c9c8a', // alive for 5+ generations
};

const AGE_BANDS = [
  [COLORS.newborn, 1, 1],
  [COLORS.young, 2, 4],
  [COLORS.old, 5, 255],
];

/** Canvas view of the world. Click or drag to draw; the first cell decides draw vs. erase. */
export default function LifeBoard({ world, onPaint }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const strokeRef = useRef(null); // { alive, x, y } while a pointer is down
  const [cellSize, setCellSize] = useState(0);
  const { cols, rows } = world;

  // Fit the board to the available width and most of the viewport height.
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const measure = () => {
      const maxHeight = Math.max(240, window.innerHeight * 0.72);
      const size = Math.floor(Math.min(wrap.clientWidth / cols, maxHeight / rows));
      setCellSize(Math.max(2, size));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrap);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [cols, rows]);

  useEffect(() => {
    if (cellSize > 0) drawWorld(canvasRef.current, world, cellSize);
  }, [world, cellSize]);

  const cellAt = (event) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * cols);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * rows);
    return x >= 0 && y >= 0 && x < cols && y < rows ? { x, y } : null;
  };

  const handlePointerDown = (event) => {
    if (event.button !== 0) return;
    const cell = cellAt(event);
    if (!cell) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const alive = world.cells[cell.y * cols + cell.x] === 0;
    strokeRef.current = { alive, ...cell };
    onPaint([[cell.x, cell.y]], alive);
  };

  const handlePointerMove = (event) => {
    const stroke = strokeRef.current;
    if (!stroke) return;
    const cell = cellAt(event);
    if (!cell || (cell.x === stroke.x && cell.y === stroke.y)) return;
    onPaint(lineBetween(stroke.x, stroke.y, cell.x, cell.y), stroke.alive);
    stroke.x = cell.x;
    stroke.y = cell.y;
  };

  const endStroke = () => {
    strokeRef.current = null;
  };

  return (
    <div className="board" ref={wrapRef}>
      <canvas
        ref={canvasRef}
        className="board__canvas"
        role="img"
        aria-label={`Game board, ${cols} by ${rows} cells. Click or drag to toggle cells.`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endStroke}
        onPointerCancel={endStroke}
        onLostPointerCapture={endStroke}
      />
    </div>
  );
}

function drawWorld(canvas, world, cell) {
  const { cols, rows, cells } = world;
  const width = cols * cell;
  const height = rows * cell;
  const ratio = window.devicePixelRatio || 1;
  const pixelWidth = Math.round(width * ratio);
  const pixelHeight = Math.round(height * ratio);

  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
  }

  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, width, height);

  // Thin grid lines once cells are big enough to show them.
  const gap = cell >= 6 ? 1 : 0;
  if (gap) {
    ctx.fillStyle = COLORS.grid;
    for (let x = 1; x <= cols; x += 1) ctx.fillRect(x * cell - gap, 0, gap, height);
    for (let y = 1; y <= rows; y += 1) ctx.fillRect(0, y * cell - gap, width, gap);
  }

  const size = cell - gap;
  for (const [color, minAge, maxAge] of AGE_BANDS) {
    ctx.fillStyle = color;
    for (let i = 0; i < cells.length; i += 1) {
      const age = cells[i];
      if (age >= minAge && age <= maxAge) {
        ctx.fillRect((i % cols) * cell, Math.floor(i / cols) * cell, size, size);
      }
    }
  }
}
