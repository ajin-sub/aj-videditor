export interface UndoRedoOptions<T> {
    getState: () => T;
    restoreState: (state: T) => Promise<void>;
    areEqual: (left: T, right: T) => boolean;
    onAvailabilityChange: (canUndo: boolean, canRedo: boolean, isBusy: boolean) => void;
    limit?: number;
}

export interface UndoRedoHistory {
    commit(): void;
    beginTransaction(): void;
    commitTransaction(): void;
    reset(): void;
    undo(): Promise<void>;
    redo(): Promise<void>;
}

export function createUndoRedoHistory<T>(options: UndoRedoOptions<T>): UndoRedoHistory {
    const undoStack: T[] = [];
    const redoStack: T[] = [];
    const clone = (state: T): T => JSON.parse(JSON.stringify(state)) as T;
    let baseline = clone(options.getState());
    let isRestoring = false;
    let transactionDepth = 0;

    const notify = (): void => {
        options.onAvailabilityChange(
            undoStack.length > 0,
            redoStack.length > 0,
            isRestoring || transactionDepth > 0
        );
    };

    const commitCurrent = (): void => {
        if (isRestoring || transactionDepth > 0) return;
        const current = clone(options.getState());
        if (options.areEqual(current, baseline)) {
            baseline = current;
            notify();
            return;
        }

        undoStack.push(baseline);
        const limit = options.limit ?? 50;
        if (undoStack.length > limit) undoStack.shift();
        baseline = current;
        redoStack.length = 0;
        notify();
    };

    const restore = async (target: T, rollback: T, onFailure: () => void): Promise<void> => {
        isRestoring = true;
        notify();
        try {
            await options.restoreState(clone(target));
            baseline = clone(options.getState());
        } catch (error) {
            onFailure();
            try {
                await options.restoreState(clone(rollback));
            } catch (rollbackError) {
                console.error('Undo/redo recovery failed:', rollbackError);
            }
            baseline = clone(options.getState());
            throw error;
        } finally {
            isRestoring = false;
            notify();
        }
    };

    return {
        commit(): void {
            commitCurrent();
        },

        beginTransaction(): void {
            if (isRestoring) return;
            if (transactionDepth === 0) commitCurrent();
            transactionDepth++;
            notify();
        },

        commitTransaction(): void {
            if (isRestoring || transactionDepth === 0) return;
            transactionDepth--;
            if (transactionDepth === 0) commitCurrent();
            else notify();
        },

        reset(): void {
            transactionDepth = 0;
            undoStack.length = 0;
            redoStack.length = 0;
            baseline = clone(options.getState());
            notify();
        },

        async undo(): Promise<void> {
            if (isRestoring || transactionDepth > 0) return;
            commitCurrent();
            const previous = undoStack.pop();
            if (!previous) return;
            const current = clone(options.getState());
            redoStack.push(current);
            await restore(previous, current, () => {
                undoStack.push(previous);
                redoStack.pop();
            });
        },

        async redo(): Promise<void> {
            if (isRestoring || transactionDepth > 0) return;
            commitCurrent();
            const next = redoStack.pop();
            if (!next) return;
            const current = clone(options.getState());
            undoStack.push(current);
            await restore(next, current, () => {
                redoStack.push(next);
                undoStack.pop();
            });
        },
    };
}
