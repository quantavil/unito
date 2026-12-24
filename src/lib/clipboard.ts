import { showToast } from './stores/toast';

/**
 * Safely copies text to the clipboard, falling back to a textarea element
 * if the modern navigator.clipboard API is unavailable (e.g. in insecure HTTP contexts).
 */
export async function copyText(text: string): Promise<boolean> {
	if (navigator.clipboard?.writeText) {
		try {
			await navigator.clipboard.writeText(text);
			return true;
		} catch {
			// fall through to the textarea fallback if the promise rejects
		}
	}

	// Fallback implementation for insecure contexts / older browsers
	const textArea = document.createElement('textarea');
	textArea.value = text;
	// Prevent scrolling to bottom in some browsers
	textArea.style.top = '0';
	textArea.style.left = '0';
	textArea.style.position = 'fixed';
	textArea.style.opacity = '0';
	document.body.appendChild(textArea);
	textArea.focus();
	textArea.select();
	let successful: boolean;
	try {
		successful = document.execCommand('copy');
	} catch {
		successful = false;
	}
	document.body.removeChild(textArea);
	return successful;
}

/** Copy and show the standard success/failure toast. */
export async function copyWithToast(text: string): Promise<boolean> {
	const success = await copyText(text);
	showToast(success ? 'Copied to clipboard' : 'Failed to copy to clipboard');
	return success;
}
