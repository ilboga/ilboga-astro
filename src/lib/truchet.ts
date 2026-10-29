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
