export function bytesToBinaryText(bytes) {
	return Array.from(bytes, (byte) => byte.toString(2).padStart(8, '0')).join(' ');
}

export function parseBinaryText(text) {
	const bits = (text.match(/[01]/g) || []).join('');
	const byteCount = Math.floor(bits.length / 8);
	const result = new Uint8Array(byteCount);

	for (let i = 0; i < byteCount; i += 1) {
		const chunk = bits.slice(i * 8, i * 8 + 8);
		result[i] = Number.parseInt(chunk, 2);
	}

	return result;
}

export function binaryCharIndexToByteIndex(text, charIndex) {
	if (charIndex < 0 || charIndex >= text.length) return null;
	const char = text[charIndex];
	if (char !== '0' && char !== '1') return null;

	let bitPos = 0;
	for (let i = 0; i <= charIndex; i += 1) {
		const c = text[i];
		if (c === '0' || c === '1') bitPos += 1;
	}

	return Math.floor((bitPos - 1) / 8);
}

export function bytesToHexText(bytes) {
	return Array.from(bytes, (byte) => byte.toString(16).toUpperCase().padStart(2, '0')).join(' ');
}

export function parseHexText(text) {
	const hexDigits = (text.match(/[0-9a-fA-F]/g) || []).join('');
	const byteCount = Math.floor(hexDigits.length / 2);
	const result = new Uint8Array(byteCount);

	for (let i = 0; i < byteCount; i += 1) {
		const chunk = hexDigits.slice(i * 2, i * 2 + 2);
		result[i] = Number.parseInt(chunk, 16);
	}

	return result;
}

function countMatchingCharsBeforeIndex(text, endIndex, matcher) {
	let count = 0;
	for (let i = 0; i < endIndex; i += 1) {
		if (matcher.test(text[i])) count += 1;
	}
	return count;
}

function formatGroupedChars(chars, groupSize) {
	let grouped = '';
	for (let i = 0; i < chars.length; i += 1) {
		grouped += chars[i];
		if ((i + 1) % groupSize === 0) grouped += ' ';
	}
	return grouped;
}

function caretFromMeaningfulCount(meaningfulCount, groupSize) {
	return meaningfulCount + Math.floor(meaningfulCount / groupSize);
}

export function formatBinaryInput(rawText, caretIndex) {
	const bitMatcher = /[01]/;
	const bits = (rawText.match(/[01]/g) || []).join('');
	const bitsBeforeCaret = countMatchingCharsBeforeIndex(rawText, caretIndex, bitMatcher);
	const formattedText = formatGroupedChars(bits, 8);
	const nextCaret = Math.min(caretFromMeaningfulCount(bitsBeforeCaret, 8), formattedText.length);

	return { formattedText, nextCaret };
}

export function formatHexInput(rawText, caretIndex) {
	const hexMatcher = /[0-9a-fA-F]/;
	const hex = (rawText.match(/[0-9a-fA-F]/g) || []).join('').toUpperCase();
	const hexBeforeCaret = countMatchingCharsBeforeIndex(rawText, caretIndex, hexMatcher);
	const formattedText = formatGroupedChars(hex, 2);
	const nextCaret = Math.min(caretFromMeaningfulCount(hexBeforeCaret, 2), formattedText.length);

	return { formattedText, nextCaret };
}

export function hexCharIndexToByteIndex(text, charIndex) {
	if (charIndex < 0 || charIndex >= text.length) return null;
	const char = text[charIndex];
	if (!/[0-9a-fA-F]/.test(char)) return null;

	let nibblePos = 0;
	for (let i = 0; i <= charIndex; i += 1) {
		if (/[0-9a-fA-F]/.test(text[i])) nibblePos += 1;
	}

	return Math.floor((nibblePos - 1) / 2);
}

export function bytesToTextAndMap(bytes, encoding = 'utf-8') {
	const toDisplayChar = (char) => {
		if (char === '\n') return '\n';
		if (char === '\t') return '⇥';

		const code = char.codePointAt(0);
		if (code === undefined) return '\uFFFD';

		// Normalize control chars to visible fixed-width glyphs.
		if ((code >= 0x00 && code <= 0x1f) || code === 0x7f) return '·';
		return char;
	};

	const normalizedEncoding = encoding.toLowerCase();

	if (normalizedEncoding === 'ascii' || normalizedEncoding === 'iso-8859-1') {
		let text = '';
		const map = [];

		for (let i = 0; i < bytes.length; i += 1) {
			const byte = bytes[i];
			const rawChar =
				normalizedEncoding === 'ascii'
					? byte <= 0x7f
						? String.fromCharCode(byte)
						: '\uFFFD'
					: String.fromCharCode(byte);
			const char = toDisplayChar(rawChar);

			const charStart = text.length;
			text += char;
			const charEnd = text.length;

			map.push({
				byteStart: i,
				byteLength: 1,
				charStart,
				charEnd
			});
		}

		return { text, map };
	}

	const decoder = new TextDecoder('utf-8', { fatal: false });
	let text = '';
	const map = [];
	let i = 0;

	while (i < bytes.length) {
		const firstByte = bytes[i];
		let length = 1;

		if ((firstByte & 0x80) === 0) length = 1;
		else if ((firstByte & 0xe0) === 0xc0) length = 2;
		else if ((firstByte & 0xf0) === 0xe0) length = 3;
		else if ((firstByte & 0xf8) === 0xf0) length = 4;

		const actualLength = Math.min(length, bytes.length - i);
		const slice = bytes.subarray(i, i + actualLength);
		const decoded = decoder.decode(slice);
		const char = toDisplayChar(decoded || '\uFFFD');
		const charStart = text.length;
		text += char;
		const charEnd = text.length;

		map.push({
			byteStart: i,
			byteLength: actualLength,
			charStart,
			charEnd
		});

		i += actualLength;
	}

	return { text, map };
}

export function parseText(text, encoding = 'utf-8') {
	const normalizedEncoding = encoding.toLowerCase();

	if (normalizedEncoding === 'utf-8') {
		return new TextEncoder().encode(text);
	}

	if (normalizedEncoding === 'iso-8859-1') {
		return Uint8Array.from(
			Array.from(text, (char) => {
				const codePoint = char.codePointAt(0) ?? 0x3f;
				return codePoint <= 0xff ? codePoint : 0x3f;
			})
		);
	}

	if (normalizedEncoding === 'ascii') {
		return Uint8Array.from(
			Array.from(text, (char) => {
				const codePoint = char.codePointAt(0) ?? 0x3f;
				return codePoint <= 0x7f ? codePoint : 0x3f;
			})
		);
	}

	return new TextEncoder().encode(text);
}

export function bytesToUtf8TextAndMap(bytes) {
	return bytesToTextAndMap(bytes, 'utf-8');
}

export function parseUtf8Text(text) {
	return parseText(text, 'utf-8');
}

export function textCharIndexToByteRange(map, charIndex) {
	for (const token of map) {
		if (charIndex >= token.charStart && charIndex < token.charEnd) {
			return { start: token.byteStart, length: token.byteLength };
		}
	}

	return null;
}

export function buildHighlightSetFromByteRange(text, charIndexToByteIndex, byteRange) {
	const indices = new Set();
	if (!byteRange) return indices;

	const rangeStart = byteRange.start;
	const rangeEnd = byteRange.start + byteRange.length;

	for (let i = 0; i < text.length; i += 1) {
		const byteIndex = charIndexToByteIndex(text, i);
		if (byteIndex === null) continue;
		if (byteIndex >= rangeStart && byteIndex < rangeEnd) indices.add(i);
	}

	return indices;
}

export function buildTextHighlightSetFromByteRange(text, map, byteRange) {
	const indices = new Set();
	if (!byteRange) return indices;

	const rangeStart = byteRange.start;
	const rangeEnd = byteRange.start + byteRange.length;

	for (const token of map) {
		const tokenStart = token.byteStart;
		const tokenEnd = token.byteStart + token.byteLength;
		const overlaps = tokenStart < rangeEnd && tokenEnd > rangeStart;
		if (!overlaps) continue;

		for (let i = token.charStart; i < token.charEnd; i += 1) {
			indices.add(i);
		}
	}

	return indices;
}

export function textToSegments(text, highlightedIndices) {
	if (!text) return [];

	const segments = [];
	let start = 0;
	let prevHighlighted = highlightedIndices.has(0);

	for (let i = 1; i <= text.length; i += 1) {
		const currentHighlighted = i < text.length ? highlightedIndices.has(i) : !prevHighlighted;
		if (i === text.length || currentHighlighted !== prevHighlighted) {
			segments.push({
				text: text.slice(start, i),
				highlighted: prevHighlighted
			});
			start = i;
			prevHighlighted = currentHighlighted;
		}
	}

	return segments;
}

export function buildRangeSegments(text, start, endExclusive) {
	if (!text) return [];
	if (start === null || endExclusive === null) {
		return [{ text, highlighted: false }];
	}

	const safeStart = Math.max(0, Math.min(start, text.length));
	const safeEnd = Math.max(safeStart, Math.min(endExclusive, text.length));

	const segments = [];
	if (safeStart > 0) {
		segments.push({ text: text.slice(0, safeStart), highlighted: false });
	}

	if (safeEnd > safeStart) {
		segments.push({ text: text.slice(safeStart, safeEnd), highlighted: true });
	}

	if (safeEnd < text.length) {
		segments.push({ text: text.slice(safeEnd), highlighted: false });
	}

	return segments;
}

export function findCharRangeForByteRange(map, byteRange) {
	if (!byteRange || !Array.isArray(map) || map.length === 0) return null;

	const rangeStart = byteRange.start;
	const rangeEnd = byteRange.start + byteRange.length;
	if (rangeStart < 0 || rangeEnd <= rangeStart) return null;

	let low = 0;
	let high = map.length - 1;
	let first = -1;

	while (low <= high) {
		const mid = (low + high) >> 1;
		const token = map[mid];
		const tokenEnd = token.byteStart + token.byteLength;

		if (tokenEnd > rangeStart) {
			first = mid;
			high = mid - 1;
		} else {
			low = mid + 1;
		}
	}

	if (first === -1) return null;

	let charStart = null;
	let charEnd = null;

	for (let i = first; i < map.length; i += 1) {
		const token = map[i];
		const tokenStart = token.byteStart;
		const tokenEnd = token.byteStart + token.byteLength;

		if (tokenStart >= rangeEnd) break;
		if (tokenEnd <= rangeStart) continue;

		if (charStart === null) charStart = token.charStart;
		charEnd = token.charEnd;
	}

	if (charStart === null || charEnd === null) return null;
	return { start: charStart, endExclusive: charEnd };
}

export function getFirstHighlightedIndex(highlightedIndices) {
	if (!highlightedIndices || highlightedIndices.size === 0) return null;

	let first = null;
	for (const index of highlightedIndices) {
		if (first === null || index < first) first = index;
	}

	return first;
}

// The overlay <pre> mirrors the textarea exactly (same text, font, size, padding and
// wrapping), so its real browser layout is used to map between characters and screen
// positions. Re-implementing line wrapping in JS drifts on large inputs.

function getTextNodes(container) {
	const nodes = [];
	const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
	let node;
	let offset = 0;
	while ((node = walker.nextNode())) {
		nodes.push({ node, start: offset });
		offset += node.length;
	}
	return { nodes, length: offset };
}

function getCharRect(textNodes, range, charIndex) {
	const { nodes } = textNodes;
	let low = 0;
	let high = nodes.length - 1;
	while (low < high) {
		const mid = (low + high + 1) >> 1;
		if (nodes[mid].start <= charIndex) low = mid;
		else high = mid - 1;
	}

	const entry = nodes[low];
	if (!entry) return null;
	const localIndex = charIndex - entry.start;
	if (localIndex < 0 || localIndex >= entry.node.length) return null;

	range.setStart(entry.node, localIndex);
	range.setEnd(entry.node, localIndex + 1);
	const rects = range.getClientRects();
	// A wrapped character may yield several rects; the last one is where it is drawn.
	const rect = rects.length > 0 ? rects[rects.length - 1] : range.getBoundingClientRect();
	if (!rect || rect.height === 0) return null;
	return rect;
}

export function getCharIndexFromMouse(event, overlayElement) {
	if (!overlayElement) return null;

	const textNodes = getTextNodes(overlayElement);
	if (textNodes.length === 0) return null;

	const x = event.clientX;
	const y = event.clientY;
	const range = document.createRange();
	const lineHeight = Number.parseFloat(getComputedStyle(overlayElement).lineHeight) || 0;

	// Characters are laid out in reading order, so (row, column) is monotonic in the index.
	let low = 0;
	let high = textNodes.length - 1;
	while (low <= high) {
		const mid = (low + high) >> 1;
		const rect = getCharRect(textNodes, range, mid);
		if (!rect) return null;

		// Glyph boxes are shorter than the line box; use the full line height so the
		// gap between two rows still belongs to a row.
		const halfLine = Math.max(lineHeight, rect.height) / 2;
		const center = rect.top + rect.height / 2;
		if (y < center - halfLine) high = mid - 1;
		else if (y >= center + halfLine) low = mid + 1;
		else if (x < rect.left) high = mid - 1;
		else if (x >= rect.right) low = mid + 1;
		else return mid;
	}

	return null;
}

export function ensureCharVisible(
	scrollElement,
	overlayElement,
	charIndex,
	{ behavior = 'smooth', marginRows = 1 } = {}
) {
	if (!scrollElement || !overlayElement || charIndex === null || charIndex < 0) return;

	const textNodes = getTextNodes(overlayElement);
	if (charIndex >= textNodes.length) return;

	const rect = getCharRect(textNodes, document.createRange(), charIndex);
	if (!rect) return;

	const overlayRect = overlayElement.getBoundingClientRect();
	const styles = getComputedStyle(scrollElement);
	const paddingTop = Number.parseFloat(styles.paddingTop) || 0;
	const paddingBottom = Number.parseFloat(styles.paddingBottom) || 0;

	// Position of the character inside the scrollable content.
	const top = rect.top - overlayRect.top - overlayElement.clientTop + overlayElement.scrollTop;
	const bottom = top + rect.height;
	const margin = marginRows * rect.height;

	const viewTop = scrollElement.scrollTop + paddingTop;
	const viewBottom = scrollElement.scrollTop + scrollElement.clientHeight - paddingBottom;

	let nextScrollTop = null;
	if (top - margin < viewTop) {
		nextScrollTop = Math.max(0, top - margin - paddingTop);
	} else if (bottom + margin > viewBottom) {
		nextScrollTop = Math.max(0, bottom + margin - (scrollElement.clientHeight - paddingBottom));
	}

	if (nextScrollTop !== null) {
		scrollElement.scrollTo({ top: nextScrollTop, behavior });
	}
}
