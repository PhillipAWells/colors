import type { Vec3 } from './types.js';

export type IlluminantName = 'D50' | 'D55' | 'D65' | 'D75' | 'A' | 'B' | 'C' | 'E' | 'F2' | 'F7' | 'F11' | 'ACES';

export type Observer = 2 | 10;

const white = (x: number, z: number): Vec3 => Object.freeze<Vec3>([x, 1, z]);
const fromXy = (x: number, y: number): Vec3 => white(x / y, (1 - x - y) / y);

const ACES = fromXy(0.32168, 0.33767);

/** Reference whites (`Y = 1`) for the CIE 1931 2-degree and CIE 1964 10-degree observers. */
export const WHITE_POINTS: Readonly<Record<Observer, Readonly<Record<IlluminantName, Vec3>>>> = Object.freeze({
	2: Object.freeze({
		D50: fromXy(0.3457, 0.3585),
		D55: white(0.95682, 0.92149),
		D65: fromXy(0.3127, 0.329),
		D75: white(0.94972, 1.22638),
		A: white(1.0985, 0.35585),
		B: white(0.99093, 0.85313),
		C: white(0.98074, 1.18232),
		E: white(1, 1),
		F2: white(0.99187, 0.67395),
		F7: white(0.95044, 1.08755),
		F11: white(1.00966, 0.6437),
		ACES,
	}),
	10: Object.freeze({
		D50: white(0.9672, 0.81427),
		D55: white(0.95799, 0.90926),
		D65: white(0.94811, 1.07304),
		D75: white(0.94416, 1.20641),
		A: white(1.11144, 0.352),
		B: white(0.99178, 0.84349),
		C: white(0.97285, 1.16145),
		E: white(1, 1),
		F2: white(1.0328, 0.69026),
		F7: white(0.9578, 1.07621),
		F11: white(1.03866, 0.65627),
		ACES,
	}),
});

/** The white of the XYZ hub. */
export const D65: Vec3 = WHITE_POINTS[2].D65;
export const D50: Vec3 = WHITE_POINTS[2].D50;
