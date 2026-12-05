import type { Clip } from '../types/clip';
import { getCanvasDisplayRect } from '../utils/canvasCoordinates';

export interface PreviewInteractionOptions {
    canvas: HTMLCanvasElement;
    getCurrentFrame: () => number;
    getSelectedClip: () => Clip | null;
    isLayerHidden: (layerId: number) => boolean;
    getDragCoordinateInversion: () => { x: boolean; y: boolean };
    onDragStart: () => void;
    getClipPosition?: (clientX: number, clientY: number, clip: Clip) => { x: number; y: number } | null;
    onMove: (clip: Clip, x: number, y: number, deltaX: number, deltaY: number) => void;
    onDragEnd: (clip: Clip | null) => void;
    onRender: () => void;
}

export function getCanvasCoords(
    canvas: HTMLCanvasElement,
    event: MouseEvent
): { x: number; y: number } {
    const displayRect = getCanvasDisplayRect(canvas);
    const scale = canvas.width / displayRect.width;
    return {
        x: (event.clientX - displayRect.left) * scale,
        y: (event.clientY - displayRect.top) * scale,
    };
}

export function setupPreviewDrag(options: PreviewInteractionOptions): void {
    let isPointerDown = false;
    let pointerDownClip: Clip | null = null;
    let pointerStartX = 0;
    let pointerStartY = 0;
    let useCanvasCoordinates = false;
    let invertDragX = false;
    let invertDragY = false;
    let clipStartX = 0;
    let clipStartY = 0;
    let cameraOrbitBaseHorizontal = 0;
    let cameraOrbitBaseVertical = 0;
    let cameraOrbitStartX = 0;
    let cameraOrbitStartY = 0;

    const onPointerDown = (event: MouseEvent) => {
        if (event.button !== 0) return;

        const frame = options.getCurrentFrame();

        const clip = options.getSelectedClip();
        if (!clip || !isPreviewDraggable(clip) || options.isLayerHidden(clip.layerId)) return;
        if (frame < clip.startFrame || frame >= clip.startFrame + clip.duration) return;

        const position = getCanvasCoords(options.canvas, event);
        options.onDragStart();
        isPointerDown = true;
        pointerDownClip = clip;
        const clipPosition = options.getClipPosition?.(event.clientX, event.clientY, clip);
        useCanvasCoordinates = clip.type !== 'cameraOrbit' && !clipPosition;
        const dragCoordinateInversion = options.getDragCoordinateInversion();
        invertDragX = dragCoordinateInversion.x;
        invertDragY = dragCoordinateInversion.y;
        const dragStartPosition = clipPosition ?? position;
        pointerStartX = clip.type === 'cameraOrbit' ? event.clientX : dragStartPosition.x;
        pointerStartY = clip.type === 'cameraOrbit' ? event.clientY : dragStartPosition.y;
        clipStartX = clip.x;
        clipStartY = clip.y;
        // cameraOrbit は開始時角度を基準にして絶対差分で更新し、累積加算を防ぐ。
        if (clip.type === 'cameraOrbit') {
            cameraOrbitBaseHorizontal = clip.cameraHorizontalAngle ?? 0;
            cameraOrbitBaseVertical = clip.cameraVerticalAngle ?? 0;
            cameraOrbitStartX = event.clientX;
            cameraOrbitStartY = event.clientY;
        }
        options.canvas.style.cursor = 'grabbing';
        document.addEventListener('mousemove', onPointerMove);
        document.addEventListener('mouseup', onPointerUp);
    };

    const onPointerMove = (event: MouseEvent) => {
        if (!isPointerDown || !pointerDownClip) return;
        const clipPosition = pointerDownClip.type === 'cameraOrbit'
            ? { x: event.clientX, y: event.clientY }
            : options.getClipPosition?.(event.clientX, event.clientY, pointerDownClip);
        if (!useCanvasCoordinates && options.getClipPosition && !clipPosition) {
            useCanvasCoordinates = true;
            const fallbackPosition = getCanvasCoords(options.canvas, event);
            pointerStartX = fallbackPosition.x;
            pointerStartY = fallbackPosition.y;
            clipStartX = pointerDownClip.x;
            clipStartY = pointerDownClip.y;
            return;
        }
        const position = useCanvasCoordinates || !clipPosition ? getCanvasCoords(options.canvas, event) : clipPosition;
        if (Math.abs(position.x - pointerStartX) < 0.5 && Math.abs(position.y - pointerStartY) < 0.5) return;

        if (pointerDownClip.type === 'cameraOrbit') {
            // cameraOrbit の絶対差分計算で感度を 2 倍にし、垂直角の方向を上向き増加に反転する。
            const horizontalAngle = Math.max(-1440, Math.min(1440,
                cameraOrbitBaseHorizontal - (event.clientX - cameraOrbitStartX) * 0.5));
            const verticalAngle = Math.max(-1440, Math.min(1440,
                cameraOrbitBaseVertical - (event.clientY - cameraOrbitStartY) * 0.5));
            options.onMove(pointerDownClip, clipStartX, clipStartY, horizontalAngle, verticalAngle);
            options.onRender();
            return;
        }

        const deltaX = (position.x - pointerStartX) * (invertDragX ? -1 : 1);
        const deltaY = (position.y - pointerStartY) * (invertDragY ? -1 : 1);
        const newX = Math.max(-8000, Math.min(8000, Math.round(clipStartX + deltaX)));
        const newY = Math.max(-8000, Math.min(8000, Math.round(clipStartY + deltaY)));
        options.onMove(pointerDownClip, newX, newY, deltaX, deltaY);
        options.onRender();
    };

    const onPointerUp = () => {
        options.onDragEnd(pointerDownClip);
        isPointerDown = false;
        pointerDownClip = null;
        options.canvas.style.cursor = 'default';
        document.removeEventListener('mousemove', onPointerMove);
        document.removeEventListener('mouseup', onPointerUp);
    };

    options.canvas.addEventListener('mousedown', onPointerDown);
}

function isPreviewDraggable(clip: Clip): boolean {
    return clip.type === 'text' || clip.type === 'shape' || clip.type === 'image' ||
        clip.type === 'cameraPosition' || clip.type === 'cameraOrbit' ||
        (clip.type === 'media' &&
            (clip.mediaType?.startsWith('image/') || clip.mediaType?.startsWith('video/')));
}