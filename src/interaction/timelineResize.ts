import type { Clip } from '../types/clip';

export type ResizeEdge = 'left' | 'right';

export function getResizeEdgeAtPosition(
    mouseX: number,
    renderedWidth: number,
    edgeWidth = 8
): ResizeEdge | null {
    if (renderedWidth < 0 || mouseX < 0 || mouseX > renderedWidth) return null;
    if (renderedWidth === 0) return 'right';

    const distanceFromLeft = mouseX;
    const distanceFromRight = renderedWidth - mouseX;
    const nearLeft = distanceFromLeft <= edgeWidth;
    const nearRight = distanceFromRight <= edgeWidth;

    if (nearLeft && nearRight) {
        return distanceFromLeft <= distanceFromRight ? 'left' : 'right';
    }
    if (nearLeft) return 'left';
    if (nearRight) return 'right';
    return null;
}

export interface TimelineResizeOptions {
    container: HTMLDivElement;
    paddingLeft: number;
    fps: () => number;
    maxTimelineFrames: number;
    getPixelsPerSecond: (containerWidth: number) => number;
    getClip: (id: string) => Clip | undefined;
    isDraggingClip: () => boolean;
    preventOverlap: () => boolean;
    isOverlapping: (clip: Clip, ignoreId?: string) => boolean;
    resolveOverlap: (clip: Clip, ignoreId?: string) => void;
    setSelected: (id: string) => void;
    setPropertyValues: (clip: Clip) => void;
    onResizeStart: () => void;
    onRender: () => void;
    onResizeEnd: () => void;
    stopPlayback: () => void;
}

export interface TimelineResizeInteraction {
    start(event: MouseEvent, clipId: string, edge: ResizeEdge): void;
    isResizing(): boolean;
}

export function createTimelineResize(options: TimelineResizeOptions): TimelineResizeInteraction {
    let resizing = false;
    let resizeClipId: string | null = null;
    let resizeEdge: ResizeEdge | null = null;
    let pointerOffsetFrames = 0;

    const onResizeMove = (event: MouseEvent): void => {
        if (!resizing || !resizeClipId || !resizeEdge) return;
        const clip = options.getClip(resizeClipId);
        if (!clip) return;

        const rect = options.container.getBoundingClientRect();
        const pixelsPerSecond = options.getPixelsPerSecond(options.container.clientWidth - 4);
        const mouseX = event.clientX - rect.left - options.paddingLeft + options.container.scrollLeft;
        const mouseFrame = Math.round((mouseX / pixelsPerSecond) * options.fps() - pointerOffsetFrames);
        const oldStart = clip.startFrame;
        const oldDuration = clip.duration;
        const endFrame = oldStart + oldDuration;

        if (resizeEdge === 'left') {
            const newStart = Math.max(0, Math.min(mouseFrame, endFrame));
            clip.startFrame = newStart;
            clip.duration = endFrame - newStart;

            if (options.preventOverlap() && options.isOverlapping(clip, clip.id)) {
                const direction = newStart > oldStart ? 1 : -1;
                let testStart = newStart;
                let found = false;
                for (let attempt = 0; attempt < 100; attempt++) {
                    testStart += direction * -1;
                    if (testStart < 0 || testStart > endFrame) break;
                    clip.startFrame = testStart;
                    clip.duration = endFrame - testStart;
                    if (!options.isOverlapping(clip, clip.id)) {
                        found = true;
                        break;
                    }
                }
                if (!found) {
                    clip.startFrame = oldStart;
                    clip.duration = oldDuration;
                }
            }
        } else {
            const maxDuration = options.maxTimelineFrames - clip.startFrame;
            const newEnd = Math.max(clip.startFrame, Math.min(options.maxTimelineFrames, mouseFrame));
            const newDuration = newEnd - clip.startFrame;
            clip.duration = newDuration;

            if (options.preventOverlap() && options.isOverlapping(clip, clip.id)) {
                const direction = newDuration > oldDuration ? 1 : -1;
                let testDuration = newDuration;
                let found = false;
                for (let attempt = 0; attempt < 100; attempt++) {
                    testDuration += direction * -1;
                    if (testDuration < 0 || testDuration > maxDuration) break;
                    clip.duration = testDuration;
                    if (!options.isOverlapping(clip, clip.id)) {
                        found = true;
                        break;
                    }
                }
                if (!found) clip.duration = oldDuration;
            }
        }

        options.setPropertyValues(clip);
        options.onRender();
    };

    const onResizeEnd = (): void => {
        if (!resizing) return;
        resizing = false;
        resizeClipId = null;
        resizeEdge = null;
        pointerOffsetFrames = 0;
        document.removeEventListener('mousemove', onResizeMove);
        document.removeEventListener('mouseup', onResizeEnd);
        document.removeEventListener('mouseleave', onResizeEnd);
        document.body.style.cursor = '';
        options.onResizeEnd();
    };

    const start = (event: MouseEvent, clipId: string, edge: ResizeEdge): void => {
        if (options.isDraggingClip() || resizing) return;
        const clip = options.getClip(clipId);
        if (!clip) return;
        options.stopPlayback();
        options.onResizeStart();
        resizing = true;
        resizeClipId = clipId;
        resizeEdge = edge;
        const rect = options.container.getBoundingClientRect();
        const pixelsPerSecond = options.getPixelsPerSecond(options.container.clientWidth - 4);
        const mouseX = event.clientX - rect.left - options.paddingLeft + options.container.scrollLeft;
        const pointerFrame = (mouseX / pixelsPerSecond) * options.fps();
        const edgeFrame = edge === 'left' ? clip.startFrame : clip.startFrame + clip.duration;
        pointerOffsetFrames = pointerFrame - edgeFrame;
        options.setSelected(clipId);
        document.addEventListener('mousemove', onResizeMove);
        document.addEventListener('mouseup', onResizeEnd);
        document.addEventListener('mouseleave', onResizeEnd);
        document.body.style.cursor = 'ew-resize';
        options.onRender();
    };

    return { start, isResizing: () => resizing };
}