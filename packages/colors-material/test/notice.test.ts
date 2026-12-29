import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const PACKAGE = new URL('../', import.meta.url);

describe('NOTICE', () => {
	it('states for every source file whether it is derived', () => {
		const notice = readFileSync(new URL('NOTICE', PACKAGE), 'utf8');
		const statement = notice.slice(notice.indexOf('What is derived from that work'), notice.indexOf('\nChanges'));
		// A derived file heads its own list entry; the original ones share the closing sentence.
		const derived = [...statement.matchAll(/^ {2}- (.+?):/gm)].flatMap((m) => (m[1] as string).split(', '));
		const original = /^(src\/.+) are original to this package/m.exec(statement)?.[1]?.split(/, | and /) ?? [];
		const sources = readdirSync(new URL('src/', PACKAGE), { recursive: true, encoding: 'utf8' })
			.filter((file) => file.endsWith('.ts'))
			.map((file) => `src/${file.replaceAll('\\', '/')}`);

		expect([...derived, ...original].sort()).toEqual(sources.sort());
	});
});
