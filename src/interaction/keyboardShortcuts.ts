export interface KeyboardShortcutOptions {
    togglePlay: () => void;
    deleteSelected: () => void;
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
        const usesCommandKey = event.ctrlKey || event.metaKey;
        const key = event.key.toLowerCase();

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