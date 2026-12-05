export interface ProjectPanelElements {
    modal: HTMLDivElement;
    nameInput: HTMLInputElement;
    confirmButton: HTMLButtonElement;
    cancelButton: HTMLButtonElement;
    saveButton: HTMLButtonElement;
    loadButton: HTMLButtonElement;
    loadInput: HTMLInputElement;
}

export interface ProjectPanelCallbacks {
    getProjectName: () => string;
    setProjectName: (name: string) => void;
    saveProject: (name: string) => void;
    loadProject: (file: File) => void;
}

function getDefaultProjectName(): string {
    return `project-${new Date().toISOString().slice(0, 10)}`;
}

export function setupProjectPanel(
    elements: ProjectPanelElements,
    callbacks: ProjectPanelCallbacks
): void {
    let closeTimer: number | undefined;

    const close = (): void => {
        if (!elements.modal.classList.contains('active')) return;
        elements.modal.classList.remove('active');
        elements.modal.classList.add('closing');
        if (closeTimer !== undefined) window.clearTimeout(closeTimer);
        closeTimer = window.setTimeout(() => {
            elements.modal.classList.remove('closing');
            closeTimer = undefined;
        }, 260);
    };

    const open = (): void => {
        if (closeTimer !== undefined) {
            window.clearTimeout(closeTimer);
            closeTimer = undefined;
        }
        elements.modal.classList.remove('closing');
        const currentName = callbacks.getProjectName();
        elements.nameInput.value = currentName !== '無題' ? currentName : getDefaultProjectName();
        elements.nameInput.select();
        elements.modal.classList.add('active');
    };

    let saving = false;
    const confirmSave = (): void => {
        if (saving) return;
        let name = elements.nameInput.value.trim() || getDefaultProjectName();
        name = name.replace(/[\\/:*?"<>|]/g, '');
        if (!name) name = getDefaultProjectName();
        callbacks.setProjectName(name);
        saving = true;
        elements.confirmButton.classList.add('saving');
        window.setTimeout(() => {
            elements.confirmButton.classList.remove('saving');
            close();
            callbacks.saveProject(name);
            saving = false;
        }, 260);
    };

    elements.saveButton.addEventListener('click', open);
    elements.confirmButton.addEventListener('click', confirmSave);
    elements.cancelButton.addEventListener('click', close);
    elements.modal.addEventListener('click', (event) => {
        if (event.target === elements.modal) close();
    });
    elements.nameInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            confirmSave();
        } else if (event.key === 'Escape') {
            close();
        }
    });

    elements.loadButton.addEventListener('click', () => elements.loadInput.click());
    elements.loadInput.addEventListener('change', () => {
        const file = elements.loadInput.files?.[0];
        if (file) callbacks.loadProject(file);
        elements.loadInput.value = '';
    });
}