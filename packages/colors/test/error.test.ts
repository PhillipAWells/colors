import { describe, expect, it } from 'vitest';
import { ColorError } from '../src/error.js';

describe('ColorError', () => {
	it('carries its code', () => {
		const error = new ColorError('unknown-space', 'unknown colour space');
		expect(error).toBeInstanceOf(Error);
		expect(error.name).toBe('ColorError');
		expect(error.code).toBe('unknown-space');
		expect(error.kind).toBeUndefined();
		expect(error.offset).toBeUndefined();
	});

	it('carries the parse kind and offset', () => {
		const error = new ColorError('parse', 'invalid number at 3', { kind: 'invalid-number', offset: 3 });
		expect(error.kind).toBe('invalid-number');
		expect(error.offset).toBe(3);
	});
});
