export interface KeyboardShortcutOptions {
    togglePlay: () => void;
    deleteSelected: () => void;
    copySelected: () => boolean;
    pasteSelected: () => boolean;
    splitSelected: () => boolean;
    undo: () => void;
    redo: () => void;
    isSettingsOpen: () => boolean;
    closeSettings: () => void;
}

export function setupKeyboardShortcuts(options: KeyboardShortcutOptions): void {
    document.addEventListener('keydown', (event) => {
        const target = event.target as HTMLElement;
        const isTextEditing = target instanceof HTMLTextAreaElement ||
            (target instanceof HTMLInputElement &&
                ['text', 'search', 'url', 'email', 'password', 'tel'].includes(target.type)) ||
            target.isContentEditable;
        const isFormControl = target instanceof HTMLInputElement ||
            target instanceof HTMLTextAreaElement ||
            target instanceof HTMLSelectElement ||
            target.isContentEditable;
        const usesCommandKey = event.ctrlKey || event.metaKey;
        const key = event.key.toLowerCase();

        if (usesCommandKey && !event.altKey && !isFormControl) {
            if (key === 'c' && options.copySelected()) {
                event.preventDefault();
                return;
            }
            if (key === 'v' && options.pasteSelected()) {
                event.preventDefault();
                return;
            }
            if (key === 'b' && options.splitSelected()) {
                event.preventDefault();
                return;
            }
        }

        if (usesCommandKey && !event.altKey && !isTextEditing && key === 'z') {
            event.preventDefault();
            if (event.shiftKey) {
                options.redo();
            } else {
                options.undo();
            }
            return;
        }
        if (usesCommandKey && !event.altKey && !isTextEditing && key === 'y') {
            event.preventDefault();
            options.redo();
            return;
        }

        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return;

        if (event.key === ' ') {
            event.preventDefault();
            options.togglePlay();
            return;
        }
        if (event.key === 'Backspace' || event.key === 'Delete') {
            event.preventDefault();
            options.deleteSelected();
            return;
        }
        if (event.key === 'Escape' && options.isSettingsOpen()) {
            options.closeSettings();
        }
    });
}