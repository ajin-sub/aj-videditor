import type { Clip } from '../types/clip';

export interface TimelineDragOptions {
    container: HTMLDivElement;
    timelineHeight: number;
    timelineHeaderHeight: number;
    fps: () => number;
    maxTimelineFrames: number;
    layerCount: () => number;
    getPixelsPerSecond: (containerWidth: number) => number;
    getClip: (id: string) => Clip | undefined;
    isResizing: () => boolean;
    preventOverlap: () => boolean;
    isOverlapping: (clip: Clip, ignoreId?: string | string[]) => boolean;
    getSelectedClips: () => Clip[];
    setSelected: (id: string) => void;
    setPropertyValues: (clip: Clip) => void;
    onDragStart: () => void;
    onRender: () => void;
    onDragEnd: () => void;
    stopPlayback: () => void;
}

export interface TimelineDragInteraction {
    start(event: MouseEvent, clipId: string): void;
    isDragging(): boolean;
    getDraggingClipId(): string | null;
}

export function createTimelineDrag(options: TimelineDragOptions): TimelineDragInteraction {
    let dragging = false;
    let draggingClipId: string | null = null;
    let startMouseX = 0;
    let movingClips: Clip[] = [];
    let originalPositions: Array<{ clip: Clip; startFrame: number; layerId: number }> = [];

    const onDragMove = (event: MouseEvent): void => {
        if (!dragging || !draggingClipId) return;
        const clip = options.getClip(draggingClipId);
        const activePosition = originalPositions.find(position => position.clip.id === draggingClipId);
        if (!clip || !activePosition || originalPositions.length === 0) return;

        const rect = options.container.getBoundingClientRect();
        const pixelsPerSecond = options.getPixelsPerSecond(options.container.clientWidth - 4);
        const deltaX = (event.clientX - startMouseX) / pixelsPerSecond;
        const minFrameDelta = Math.max(...originalPositions.map(position => -position.startFrame));
        const maxFrameDelta = Math.min(...originalPositions.map(position =>
            options.maxTimelineFrames - position.startFrame - position.clip.duration
        ));
        let frameDelta = Math.max(minFrameDelta, Math.min(
            maxFrameDelta,
            Math.round(deltaX * options.fps())
        ));
        const trackY = event.clientY - rect.top - options.timelineHeaderHeight;
        const layerIndex = Math.floor(trackY / options.timelineHeight);
        const requestedLayerDelta = layerIndex + 1 - activePosition.layerId;
        const minLayerDelta = Math.max(...originalPositions.map(position => 1 - position.layerId));
        const maxLayerDelta = Math.min(...originalPositions.map(position => options.layerCount() - position.layerId));
        let layerDelta = Math.max(minLayerDelta, Math.min(maxLayerDelta, requestedLayerDelta));
        const ignoredIds = movingClips.map(movingClip => movingClip.id);

        const hasGroupOverlap = (testFrameDelta: number, testLayerDelta: number): boolean =>
            originalPositions.some(position => options.isOverlapping({
                ...position.clip,
                startFrame: position.startFrame + testFrameDelta,
                layerId: position.layerId + testLayerDelta,
            }, ignoredIds));

        if (options.preventOverlap()) {
            const direction = Math.sign(frameDelta);
            let found = false;
            for (let attempt = 0; attempt <= 100; attempt++) {
                if (!hasGroupOverlap(frameDelta, layerDelta)) {
                    found = true;
                    break;
                }
                if (frameDelta === 0) break;
                frameDelta -= direction;
            }
            if (!found && layerDelta !== 0) {
                layerDelta = 0;
                for (let attempt = 0; attempt <= 100; attempt++) {
                    if (!hasGroupOverlap(frameDelta, layerDelta)) {
                        found = true;
                        break;
                    }
                    if (frameDelta === 0) break;
                    frameDelta -= direction;
                }
            }
            if (!found) return;
        }

        for (const position of originalPositions) {
            position.clip.startFrame = position.startFrame + frameDelta;
            position.clip.layerId = position.layerId + layerDelta;
        }
        options.onRender();
        options.setPropertyValues(clip);
    };

    const onDragEnd = (): void => {
        if (!dragging) return;
        dragging = false;
        draggingClipId = null;
        movingClips = [];
        originalPositions = [];
        document.removeEventListener('mousemove', onDragMove);
        document.removeEventListener('mouseup', onDragEnd);
        document.removeEventListener('mouseleave', onDragEnd);
        document.body.style.cursor = '';
        options.onDragEnd();
    };

    const start = (event: MouseEvent, clipId: string): void => {
        if (dragging || options.isResizing()) return;
        const clip = options.getClip(clipId);
        if (!clip) return;
        options.stopPlayback();
        options.onDragStart();
        dragging = true;
        draggingClipId = clipId;
        const selectedClips = options.getSelectedClips();
        movingClips = selectedClips.some(selected => selected.id === clipId) ? selectedClips : [clip];
        originalPositions = movingClips.map(movingClip => ({
            clip: movingClip,
            startFrame: movingClip.startFrame,
            layerId: movingClip.layerId,
        }));
        startMouseX = event.clientX;
        options.setSelected(clipId);
        document.addEventListener('mousemove', onDragMove);
        document.addEventListener('mouseup', onDragEnd);
        document.addEventListener('mouseleave', onDragEnd);
        document.body.style.cursor = 'grabbing';
        options.onRender();
    };

    return {
        start,
        isDragging: () => dragging,
        getDraggingClipId: () => draggingClipId,
    };
}