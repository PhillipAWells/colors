import { describe, expect, it } from 'vitest';
import { checkSpaceFile } from './support/vectors.js';

describe('RGB standards', () => {
	it('matches the shared vectors', () => {
		expect(checkSpaceFile('spaces_rgb_standards.json')).toBeGreaterThan(200);
	});
});
