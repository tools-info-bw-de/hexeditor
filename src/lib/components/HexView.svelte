<script>
	import {
		buildRangeSegments,
		bytesToHexText,
		ensureCharVisible,
		formatHexInput,
		getCharIndexFromMouse,
		hexCharIndexToByteIndex,
		parseHexText
	} from '$lib/byte-editor';

	let { bytes, hoveredByteRange, setHover, updateBytes, textAreaHeight = 0 } = $props();

	let text = $state('');
	let isFocused = $state(false);
	let editorEl = $state();
	let overlayEl = $state();
	// The view under the mouse must not auto-scroll, or the hovered character moves away.
	let isPointerInside = false;
	let lastPointer = null;

	$effect(() => {
		if (!isFocused) {
			text = bytesToHexText(bytes);
		}
	});

	let highlightRange = $derived(
		hoveredByteRange && hoveredByteRange.length > 0
			? {
					start: hoveredByteRange.start * 3,
					endExclusive: (hoveredByteRange.start + hoveredByteRange.length - 1) * 3 + 2
				}
			: null
	);
	let segments = $derived(
		buildRangeSegments(text, highlightRange?.start ?? null, highlightRange?.endExclusive ?? null)
	);

	$effect(() => {
		if (!highlightRange || !editorEl || isPointerInside) return;

		ensureCharVisible(editorEl, overlayEl, highlightRange.start);
		syncScroll();
	});

	function handleInput(event) {
		const target = event.currentTarget;
		const caretIndex = target.selectionStart ?? target.value.length;
		const { formattedText, nextCaret } = formatHexInput(target.value, caretIndex);

		text = formattedText;
		updateBytes(parseHexText(formattedText));

		target.value = formattedText;
		target.setSelectionRange(nextCaret, nextCaret);
	}

	function handleMouseMove(event) {
		isPointerInside = true;
		lastPointer = { clientX: event.clientX, clientY: event.clientY };
		syncScroll();
		const charIndex = getCharIndexFromMouse(event, overlayEl);
		if (charIndex === null) {
			setHover(null, 0);
			return;
		}

		const byteIndex = hexCharIndexToByteIndex(text, charIndex);
		if (byteIndex === null) {
			setHover(null, 0);
			return;
		}

		if (hoveredByteRange?.start === byteIndex && hoveredByteRange?.length === 1) return;

		setHover(byteIndex, 1);
	}

	function clearHover() {
		isPointerInside = false;
		if (!hoveredByteRange) return;
		setHover(null, 0);
	}

	function handleScroll() {
		syncScroll();
		// Scrolling moves the text under a resting mouse without a mousemove event.
		if (isPointerInside && lastPointer) handleMouseMove(lastPointer);
	}

	function syncScroll() {
		if (!editorEl || !overlayEl) return;
		overlayEl.scrollLeft = editorEl.scrollLeft;
		overlayEl.scrollTop = editorEl.scrollTop;
	}

	function handleFocus() {
		isFocused = true;
	}

	function handleBlur() {
		isFocused = false;
		text = bytesToHexText(bytes);
	}
</script>

<section class="panel">
	<h2>Hex</h2>
	<div class="editor-wrap">
		<pre
			class="overlay"
			bind:this={overlayEl}
			aria-hidden="true">{#each segments as segment, index (index)}<span
					class:highlighted={segment.highlighted}>{segment.text}</span
				>{/each}</pre>
		<textarea
			id="hex-editor"
			class="form-control"
			bind:this={editorEl}
			bind:value={text}
			style={textAreaHeight > 0 ? `height: ${textAreaHeight}px;` : undefined}
			oninput={handleInput}
			onfocus={handleFocus}
			onblur={handleBlur}
			onmousemove={handleMouseMove}
			onmouseleave={clearHover}
			onscroll={handleScroll}
			spellcheck="false"
			wrap="soft"
			aria-label="Hex editor"></textarea>
	</div>
</section>

<style>
	.overlay {
		background: #ffcece !important;
	}

	:global(html[data-bs-theme='dark']) .overlay {
		background: #7d3434 !important;
	}

	textarea:focus {
		background: transparent;
	}

	.panel {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	h2 {
		margin: 0;
		font-size: 1.4rem;
		font-weight: 700;
		text-align: center;
	}

	.editor-wrap {
		position: relative;
		/* min-height: 400px; */
	}

	.overlay,
	textarea {
		box-sizing: border-box;
		font-family: 'Fira Code', 'JetBrains Mono', monospace;
		font-variant-ligatures: none;
		font-feature-settings:
			'liga' 0,
			'calt' 0;
		letter-spacing: 0;
		tab-size: 1;
		text-rendering: geometricPrecision;
		font-size: 0.95rem;
		line-height: 1.5;
		padding: 0.75rem;
		border: 1px solid #c6d0dd;
		border-radius: 0.65rem;
		white-space: pre-wrap;
		word-break: normal;
		overflow-wrap: normal;
		overflow-x: hidden;
		overflow-y: auto;
		scrollbar-gutter: stable;
		min-width: 230px;
		max-width: 250px;
	}

	@media (max-width: 750px) {
		.overlay,
		textarea {
			min-width: 100%;
			max-width: 100%;
			min-height: 250px !important;
			max-height: 250px;
		}
	}

	.overlay {
		position: absolute;
		inset: 0;
		margin: 0;
		pointer-events: none;
		/* Only scrolled via syncScroll; wheel events must not move it on its own. */
		overflow: hidden;
		overflow-anchor: none;
		background: #f5f8fc;
		color: transparent;
	}

	textarea {
		position: relative;
		z-index: 1;
		width: 100%;
		height: 18rem;
		min-height: 400px;
		background: transparent;
		color: #1d2a3a;
		caret-color: #1d2a3a;
		resize: none;
	}

	/* box-shadow instead of border/padding so the overlay layout stays identical to the textarea */
	.highlighted {
		background: #ffc107;
		color: #000;
		border-radius: 2px;
		box-shadow: 0 0 0 2px #e8590c;
		box-decoration-break: clone;
		-webkit-box-decoration-break: clone;
	}

	:global(html[data-bs-theme='dark']) .highlighted {
		background: #d9480f;
		color: #fff;
		box-shadow: 0 0 0 2px #ffd43b;
	}
</style>
