/** Why a `ColorError` was thrown. */
export type ColorErrorCode =
	| 'unknown-space'
	| 'unsupported-space'
	| 'component-count'
	| 'unknown-option'
	| 'empty-gradient'
	| 'invalid-position'
	| 'parse'
	| 'invalid-hex'
	| 'out-of-range'
	| 'invalid-viewing-conditions'
	| 'solve';

/** Why a CSS colour did not parse. */
export type ParseErrorKind =
	| 'empty'
	| 'unexpected-end'
	| 'unexpected-character'
	| 'invalid-hex'
	| 'unknown-name'
	| 'unknown-function'
	| 'unknown-color-space'
	| 'invalid-number'
	| 'invalid-unit'
	| 'invalid-component'
	| 'expected-separator'
	| 'unsupported'
	| 'unterminated-comment'
	| 'trailing-input';

/** The error thrown by this library. Messages never contain the caller's input. */
export class ColorError extends Error {
	readonly code: ColorErrorCode;
	/** Set when `code` is `'parse'`. */
	readonly kind: ParseErrorKind | undefined;
	/** Set when `code` is `'parse'`: the index in the input of the first offending character. */
	readonly offset: number | undefined;

	constructor(code: ColorErrorCode, message: string, parse?: { readonly kind: ParseErrorKind; readonly offset: number }) {
		super(message);
		this.name = 'ColorError';
		this.code = code;
		this.kind = parse?.kind;
		this.offset = parse?.offset;
	}
}
