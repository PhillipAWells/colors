import { ColorError } from '@pawells/colors';

/** The HCT solver was given a non-finite value. */
export const solveError = (name: 'hue' | 'chroma' | 'tone'): ColorError => new ColorError('solve', `${name} is not finite`);

export const viewingError = (message: string): ColorError => new ColorError('invalid-viewing-conditions', message);

export function requireFinite(value: number, name: 'hue' | 'chroma' | 'tone'): void {
	if (!Number.isFinite(value)) throw solveError(name);
}
