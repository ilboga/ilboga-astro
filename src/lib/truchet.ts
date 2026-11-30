// Geometry of the "Quarter Arc Truchet" tile from Book of Shapes
// (bookofshapes.com/patterns/concentric_arc_truchet_2): concentric rings centred on one corner of
// a square cell. A pattern is a grid of these cells, each turned by a multiple of 90°.

export const CELL = 200;
// Rings sit at CELL / RINGS, 2 * CELL / RINGS ... CELL. The exported SVG also has a fifth, innermost
// element (a small quarter disc on the corner): it is left out, it only made dots where tiles meet.
const RINGS = 4;
// Ring thickness over ring pitch, as measured on the exported SVG (5.02 / 48.745).
const ARC_RATIO = 0.103;

const round = (n: number) => +n.toFixed(3);

/** One path per ring, centred on (0, 0) and filling the top-left quarter of a CELL x CELL square. */
export function ringPaths(): string[] {
	// Rings are centred on their radius, not stacked from 0. Two tiles that meet on an edge or a corner
	// then each draw half of the same line: it is one line, not two lines side by side (which is what
	// the exported SVG does, and shows as a step where tiles meet).
	// The last ring is centred on CELL: its outer half falls outside the cell, the symbol must not clip it.
	const pitch = CELL / RINGS;
	const half = (pitch * ARC_RATIO) / 2;

	return Array.from({ length: RINGS }, (_, i) => {
		const radius = (i + 1) * pitch;
		const inner = round(radius - half);
		const outer = round(radius + half);
		return `M ${outer} 0 A ${outer} ${outer} 0 0 1 0 ${outer} L 0 ${inner} A ${inner} ${inner} 0 0 0 ${inner} 0 Z`;
	});
}

/** One width of the viewport: how many tiles wide the shape's top row is, and how many tiles fit beside
 *  the text below the top area (the 2 of the column, or more where the viewport leaves room). */
export interface Stop {
	top: number;
	side: number;
}

/** A fixed pseudo-random number in [0, 1) for a tile: the same tile always gets the same one. */
function chance(c: number, r: number, seed: number): number {
	let x = (Math.imul(c, 73856093) ^ Math.imul(r, 19349663) ^ Math.imul(seed, 83492791)) >>> 0;
	x = (x ^ (x >>> 13)) >>> 0;
	x = Math.imul(x, 0x5bd1e995) >>> 0;
	// XOR gives a signed 32-bit integer: back to unsigned, or the chance could be negative.
	x = (x ^ (x >>> 15)) >>> 0;
	return (x % 100000) / 100000;
}

/**
 * Which tiles a dissolving shape shows, for each stop: one bitmask per tile (row-major, columns from the
 * left), bit k set when the tile is shown at stop k. The CSS picks the bit with `--bp`.
 * The shape is anchored to the top-right corner. Its width tapers from `top` on the first row to the 2 tiles
 * of the column, over the top area and, where the viewport leaves room (`side` > 2), the rows below it too,
 * so the fade is long. Around that width the edge is frayed over `spread` tiles: a tile well inside is
 * always shown, one well outside never, in between it is shown with a chance that falls with the distance.
 * The top row, the two right columns and the inside are solid; an empty cell between two tiles of its row is
 * filled, and a tile that sticks out of the edge alone (nothing above or below it) or is left with no neighbour
 * is dropped.
 */
export function dissolveMasks(cols: number, rows: number, topRows: number, stops: Stop[], spread = 3, seed = 11): number[] {
	const masks: number[] = Array.from({ length: cols * rows }, () => 0);
	stops.forEach(({ top, side }, k) => {
		// vis[r][c], with c counted from the right edge.
		const vis = Array.from({ length: rows }, () => Array.from({ length: cols }, () => false));
		const taper = topRows + (side > 2 ? rows - topRows : 0);
		for (let r = 0; r < rows; r++) {
			const width = r < taper ? Math.max(2, top - ((top - 2) * r) / Math.max(1, taper - 1)) : 2;
			const cap = r < topRows ? top : side;
			for (let c = 0; c < cols; c++) {
				if (c >= cap) continue;
				if (c < 2 || r === 0) {
					vis[r][c] = true;
					continue;
				}
				const p = Math.min(1, Math.max(0, (width - c) / spread + 0.5));
				vis[r][c] = p > chance(c, r, seed);
			}
		}
		const shown = (r: number, c: number) => r >= 0 && r < rows && c >= 0 && c < cols && vis[r][c];
		// No hole: an empty cell between two tiles of its row is filled.
		for (let r = 1; r < rows; r++) {
			for (let c = 2; c < cols - 1; c++) {
				if (!vis[r][c] && shown(r, c - 1) && shown(r, c + 1)) vis[r][c] = true;
			}
		}
		// No spur: a tile at the outer end of its row, with nothing above or below it, sticks out of the edge
		// on its own. Dropping one can leave another one bare, so repeat until none is left.
		for (let changed = true; changed; ) {
			changed = false;
			for (let r = 1; r < rows; r++) {
				for (let c = 2; c < cols; c++) {
					if (vis[r][c] && !shown(r, c + 1) && !shown(r - 1, c) && !shown(r + 1, c)) {
						vis[r][c] = false;
						changed = true;
					}
				}
			}
		}
		for (let r = 0; r < rows; r++) {
			for (let c = 2; c < cols; c++) {
				if (vis[r][c] && !shown(r - 1, c) && !shown(r + 1, c) && !shown(r, c - 1) && !shown(r, c + 1)) vis[r][c] = false;
			}
		}
		for (let r = 0; r < rows; r++) {
			for (let c = 0; c < cols; c++) {
				if (vis[r][c]) masks[r * cols + (cols - 1 - c)] |= 1 << k;
			}
		}
	});
	return masks;
}
