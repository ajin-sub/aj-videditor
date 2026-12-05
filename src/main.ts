// ============================================================
// 初期微動継続時間 - エントリーポイント
// ============================================================

import type { Clip, ClipType, ShapeType } from './types/clip';
import {
    updateSliderRange,
    updateSliderRangePositive,
} from './ui/numberInput';
import { THEMES } from './config/themes';
import { setLiquidGlassTheme } from './ui/liquidGlassTheme';
import {
    applyOverlapPrevention as applyTimelineOverlapPrevention,
    findAvailableLayer as findTimelineAvailableLayer,
    getClipsAtFrame as getTimelineClipsAtFrame,
    isOverlapping as isTimelineOverlapping,
    resolveOverlap as resolveTimelineOverlap,
    updateTimelineDuration as calculateTimelineDuration,
} from './domain/timeline';
import { createClip } from './domain/clipFactory';
import { ThreePreviewRenderer } from './render/threePreviewRenderer';
import { renderTimeline } from './render/timelineRenderer';
import { createPlaybackController } from './interaction/playback';
import { createUndoRedoHistory } from './interaction/undoRedo';
import { createTimelineSeek } from './interaction/timelineSeek';
import { createTimelineResize, getResizeEdgeAtPosition } from './interaction/timelineResize';
import { createTimelineDrag } from './interaction/timelineDrag';
import { downloadProjectFile, readProjectFile } from './project/projectStorage';
import { setupLayoutResize } from './interaction/layoutResize';
import { setupSettingsPanel } from './ui/settingsPanel';
import { setupProjectPanel } from './ui/projectPanel';
import { setupCanvasResize } from './interaction/canvasResize';
import { setupKeyboardShortcuts as setupKeyboardShortcutEvents } from './interaction/keyboardShortcuts';
import { exposeDebugApi } from './debug/debugApi';
import { setupTimelineEvents } from './interaction/timelineEvents';
import { initializeEditor } from './interaction/editorInitialization';
import { createTimelineZoom } from './interaction/timelineZoom';
import {
    formatTime as formatTimelineTime,
    getPixelsPerSecond as calculatePixelsPerSecond,
    getTotalTimelineWidth as calculateTotalTimelineWidth,
    getVisibleDuration as calculateVisibleDuration,
} from './utils/timelineMetrics';
import {
    AUDIO_VOLUME,
    AUDIO_VOLUME_PERCENT_SCALE,
    BASE_PIXELS_PERSEC,
    CONFIG,
    DEFAULT_CLIP_DURATION,
    DEFAULT_FONT,
    DEFAULT_LAYER_COUNT,
    getClipColor,
    MAX_LAYERS,
    MAX_TIMELINE_FRAMES,
    SLIDER_STAGES,
    STORAGE_KEY,
    TIMELINE_HEADER_HEIGHT,
    TIMELINE_HEIGHT,
    TIMELINE_PADDING_LEFT,
    TIMELINE_PADDING_RIGHT,
} from './config/editorConfig';
import {
    setupPropertyNumberInputs,
    setupPropertySliderDrags,
    setPropertyInputsEnabled,
    syncPropertyPanel,
    updateSelectedClip,
} from './ui/propertyPanel';
import { setupNumberInput } from './ui/numberInput';
import { setupPreviewDrag as setupPreviewDragInteraction } from './interaction/previewInteraction';
import { createAudioEngine } from './interaction/audioEngine';
import {
    loadSettings as loadStoredSettings,
    saveSettings as saveStoredSettings,
} from './persistence/settingsStorage';
import { createMediaId, deleteMedia, getMedia, saveMedia } from './persistence/mediaStorage';

// -------- configを参照する変数 --------
let TIMELINE_DURATION = 1;
let TIMELINE_DURATION_SEC = TIMELINE_DURATION / CONFIG.fps

// -------- DOM要素 --------
const canvas = document.getElementById('canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const sceneCanvas = document.getElementById('sceneCanvas') as HTMLCanvasElement;
const sceneRenderer = new ThreePreviewRenderer({
    canvas: sceneCanvas,
    width: CONFIG.resolution.width,
    height: CONFIG.resolution.height,
    backgroundColor: CONFIG.bgColor,
});

// X,Y,Z,Rotation等
const xSlider = document.getElementById('xPos') as HTMLInputElement;
const ySlider = document.getElementById('yPos') as HTMLInputElement;
const zSlider = document.getElementById('zPos') as HTMLInputElement;
const rotationSlider = document.getElementById('rotationSlider') as HTMLInputElement;
const rotationXSlider = document.getElementById('rotationXSlider') as HTMLInputElement;
const rotationYSlider = document.getElementById('rotationYSlider') as HTMLInputElement;
const startInput = document.getElementById('startInput') as HTMLInputElement;
const durationInput = document.getElementById('durationInput') as HTMLInputElement;
// 数値入力欄
const xNumber = document.getElementById('xNumber') as HTMLInputElement;
const yNumber = document.getElementById('yNumber') as HTMLInputElement;
const zNumber = document.getElementById('zNumber') as HTMLInputElement;
const rotationNumber = document.getElementById('rotationNumber') as HTMLInputElement;

// テキスト
const typeDisplay = document.getElementById('typeDisplay') as HTMLSpanElement;
const textProperties = document.getElementById('textProperties') as HTMLDivElement;
// fontSize,colorPicker等
const textInput = document.getElementById('textInput') as HTMLTextAreaElement;
const fontSelect = document.getElementById('fontSelect') as HTMLSelectElement;
const fontSizeSlider = document.getElementById('fontSize') as HTMLInputElement;
const colorPicker = document.getElementById('colorPicker') as HTMLInputElement;
// 数値入力欄
const fontSizeNumber = document.getElementById('fontSizeNumber') as HTMLInputElement;

// shape
const shapeProperties = document.getElementById('shapeProperties') as HTMLDivElement;
// type,Width,Height
const shapeTypeSelect = document.getElementById('shapeTypeSelect') as HTMLSelectElement;
const circleSyncInput = document.getElementById('circleSyncInput') as HTMLInputElement;
const videoSyncInput = document.getElementById('videoSyncInput') as HTMLInputElement;
const videoScaleSlider = document.getElementById('videoScaleSlider') as HTMLInputElement;
const videoScaleNumber = document.getElementById('videoScaleNumber') as HTMLInputElement;
const fillColorPicker = document.getElementById('fillColorPicker') as HTMLInputElement;
const strokeColorPicker = document.getElementById('strokeColorPicker') as HTMLInputElement;
const strokeWidthSlider = document.getElementById('strokeWidthSlider') as HTMLInputElement;
const shapeWidthSlider = document.getElementById('shapeWidthSlider') as HTMLInputElement;
const shapeHeightSlider = document.getElementById('shapeHeightSlider') as HTMLInputElement;
// 数値入力欄
const strokeWidthNumber = document.getElementById('strokeWidthNumber') as HTMLInputElement;
const shapeWidthNumber = document.getElementById('shapeWidthNumber') as HTMLInputElement;
const shapeHeightNumber = document.getElementById('shapeHeightNumber') as HTMLInputElement;
const audioVolumeSlider = document.getElementById('audioVolumeSlider') as HTMLInputElement;
const audioVolumeNumber = document.getElementById('audioVolumeNumber') as HTMLInputElement;

// カメラ用DOM
const cameraProperties = document.getElementById('cameraProperties') as HTMLDivElement;
const cameraDisabledGroup = document.getElementById('cameraDisabledGroup') as HTMLDivElement;
const cameraDisabledInput = document.getElementById('cameraDisabledInput') as HTMLInputElement;
const positionProperties = document.getElementById('positionProperties') as HTMLDivElement;
const rotationProperties = document.getElementById('rotationProperties') as HTMLDivElement;
const orbitCameraProperties = document.getElementById('orbitCameraProperties') as HTMLDivElement;
const fovCameraProperties = document.getElementById('fovCameraProperties') as HTMLDivElement;
const cameraFovInput = document.getElementById('cameraFovInput') as HTMLInputElement;
const cameraFovSlider = document.getElementById('cameraFovSlider') as HTMLInputElement;
const cameraVerticalAngleSlider = document.getElementById('cameraVerticalAngleSlider') as HTMLInputElement;
const cameraHorizontalAngleSlider = document.getElementById('cameraHorizontalAngleSlider') as HTMLInputElement;
const cameraOrbitDistanceSlider = document.getElementById('cameraOrbitDistanceSlider') as HTMLInputElement;
const cameraVerticalAngleNumber = document.getElementById('cameraVerticalAngleNumber') as HTMLInputElement;
const cameraHorizontalAngleNumber = document.getElementById('cameraHorizontalAngleNumber') as HTMLInputElement;
const cameraOrbitDistanceNumber = document.getElementById('cameraOrbitDistanceNumber') as HTMLInputElement;
const cameraMenu = document.getElementById('cameraMenu') as HTMLDetailsElement;
const rotationXNumber = document.getElementById('rotationXNumber') as HTMLInputElement;
const rotationYNumber = document.getElementById('rotationYNumber') as HTMLInputElement;

// 再生開始
const playBtn = document.getElementById('playBtn') as HTMLButtonElement;
const undoBtn = document.getElementById('undoBtn') as HTMLButtonElement;
const redoBtn = document.getElementById('redoBtn') as HTMLButtonElement;
const currentTimeDisplay = document.getElementById('currentTime') as HTMLSpanElement;
const totalTimeDisplay = document.getElementById('totalTime') as HTMLSpanElement;

// 削除
const deleteBtn = document.getElementById('deleteBtn') as HTMLButtonElement;
const timelineContainer = document.getElementById('timelineContainer') as HTMLDivElement;

// 設定
const settingsToggle = document.getElementById('settingsToggle') as HTMLButtonElement;
const settingsOverlay = document.getElementById('settingsOverlay') as HTMLDivElement;
const settingsClose = document.getElementById('settingsClose') as HTMLButtonElement;
const settingsCloseBtn = document.getElementById('settingsCloseBtn') as HTMLButtonElement;
const themeSelect = document.getElementById('themeSelect') as HTMLSelectElement;
const overlapToggle = document.getElementById('overlapToggle') as HTMLInputElement;
const layerCountInput = document.getElementById('layerCountInput') as HTMLInputElement;
const applyLayerCountBtn = document.getElementById('applyLayerCountBtn') as HTMLButtonElement;
const bgColorPicker = document.getElementById('bgColorPicker') as HTMLInputElement;
const resolutionSelect = document.getElementById('resolutionSelect') as HTMLSelectElement;
const fpsSelect = document.getElementById('fpsSelect') as HTMLSelectElement;
// タブ
const settingsTabs = document.getElementById('settingsTabs') as HTMLDivElement;
const tabProject = document.getElementById('tabProject') as HTMLDivElement;
const tabEditor = document.getElementById('tabEditor') as HTMLDivElement;

// ズーム関連
let zoomInBtn: HTMLButtonElement;
let zoomOutBtn: HTMLButtonElement;
let zoomLevelDisplay: HTMLSpanElement;

// リサイズ用DOM
const resizeHandleHorizontal = document.getElementById('resizeHandleHorizontal') as HTMLDivElement;
const resizeHandleVertical = document.getElementById('resizeHandleVertical') as HTMLDivElement;
const canvasWrapper = document.getElementById('canvasWrapper') as HTMLDivElement;
const propertiesPanel = document.getElementById('propertiesPanel') as HTMLDivElement;
const bottomSection = document.getElementById('bottomSection') as HTMLDivElement;

// -------- 状態 --------
let clips: Clip[] = [];
let selectedId: string | null = null;
let selectedIds = new Set<string>();
let newlyAddedClipIds = new Set<string>();
let deletingSelected = false;
let clipClipboard: Clip[] = [];
let clipboardPrimaryIndex = 0;
let isClipOperationInProgress = false;
let idCounter = 0;
let currentFrame = 0;
let currentLayerCount = CONFIG.layerCount;
let hiddenLayers: Set<number> = new Set();

interface EditorHistoryState {
    clips: Clip[];
    selectedId: string | null;
    currentLayerCount: number;
    hiddenLayers: number[];
    bgColor: string;
    resolution: { width: number; height: number };
    fps: number;
}

let currentProjectName = '無題';

// ズーム関連
let timelineZoom = 1.0;
const MIN_ZOOM = 0.0625;
const MAX_ZOOM = 16.0;

// ドラッグ中フラグ
let isDraggingX = false;
let isDraggingY = false;
let isDraggingZ = false;
let isDraggingRotation = false;
let isDraggingCameraFov = false;
let isDraggingCameraOrbitDistance = false;
let isDraggingStroke = false;
let isDraggingWidth = false;
let isDraggingHeight = false;
let isDraggingFontSize = false;
let isDraggingAudioVolume = false;
let isDraggingVideoScale = false;


// リサイズ用状態
const MIN_PANEL_WIDTH = 240;
const MIN_TIMELINE_HEIGHT = 80;
let playbackStartTime = 0;
let playbackStartFrame = 0;
let playbackRafId: number | null = null;

const audioEngine = createAudioEngine({
    getFps: () => CONFIG.fps,
    getClips: () => clips,
    getMediaById: async (mediaId) => (await getMedia(mediaId))?.blob,
    isLayerMuted: (layerId) => hiddenLayers.has(layerId),
});
sceneRenderer.setVideoAudioHandler((clip, element) => audioEngine.connectMediaElement(clip, element));

function startPlaybackLoop(): void {
    if (playbackRafId !== null) return;
    const loop = (): void => {
        if (!playbackController.isPlaying) {
            playbackRafId = null;
            return;
        }
        const elapsed = audioEngine.getCurrentTime() - playbackStartTime;
        const expectedFrame = playbackStartFrame + Math.floor(elapsed * CONFIG.fps);
        if (expectedFrame !== currentFrame) {
            currentFrame = Math.min(expectedFrame, TIMELINE_DURATION);
            drawTimeline();
            drawPreview();
            if (currentFrame >= TIMELINE_DURATION) {
                stopPlayback();
                return;
            }
        }
        playbackRafId = requestAnimationFrame(loop);
    };
    playbackRafId = requestAnimationFrame(loop);
}

function stopPlaybackLoop(): void {
    if (playbackRafId !== null) {
        cancelAnimationFrame(playbackRafId);
        playbackRafId = null;
    }
}

const playbackController = createPlaybackController({
    getCurrentFrame: () => currentFrame,
    setCurrentFrame: (frame) => { currentFrame = frame; },
    getTimelineDuration: () => TIMELINE_DURATION,
    onPlayingStateChange: (playing) => {
        playBtn.textContent = playing ? 'Ⅱ' : '▶';
        playBtn.classList.toggle('playing', playing);
        if (playing) {
            playbackStartFrame = currentFrame;
            audioEngine.play(currentFrame);
            playbackStartTime = audioEngine.getCurrentTime();
            startPlaybackLoop();
        } else {
            stopPlaybackLoop();
            audioEngine.stop();
        }
        drawPreview();
    },
    onFrameChange: () => undefined,
});

const editorHistory = createUndoRedoHistory<EditorHistoryState>({
    getState: getEditorHistoryState,
    restoreState: restoreEditorHistoryState,
    areEqual: areHistoryStatesEqual,
    limit: 50,
    onAvailabilityChange: (canUndo, canRedo, isBusy) => {
        undoBtn.disabled = isBusy || !canUndo;
        redoBtn.disabled = isBusy || !canRedo;
    },
});

const timelineSeek = createTimelineSeek({
    container: timelineContainer,
    paddingLeft: TIMELINE_PADDING_LEFT,
    fps: () => CONFIG.fps,
    timelineDurationSeconds: () => TIMELINE_DURATION_SEC,
    pixelsPerSecond: (containerWidth) => getPixelsPerSecond(containerWidth),
    getCurrentFrame: () => currentFrame,
    setCurrentFrame: (frame) => { currentFrame = frame; },
    stopPlayback,
    onRender: () => {
        audioEngine.seek(currentFrame, playbackController.isPlaying);
        drawTimeline();
        drawPreview();
    },
});

let timelineDrag: ReturnType<typeof createTimelineDrag>;

const timelineResize = createTimelineResize({
    container: timelineContainer,
    paddingLeft: TIMELINE_PADDING_LEFT,
    fps: () => CONFIG.fps,
    maxTimelineFrames: MAX_TIMELINE_FRAMES,
    getPixelsPerSecond,
    getClip: (id) => clips.find(clip => clip.id === id),
    isDraggingClip: () => timelineDrag?.isDragging() ?? false,
    preventOverlap: () => CONFIG.preventOverlap,
    isOverlapping,
    resolveOverlap,
    setSelected: focusSelectedClip,
    setPropertyValues: (clip) => updatePropertyUI(clip),
    onResizeStart: () => editorHistory.beginTransaction(),
    onRender: () => {
        drawTimeline();
        drawPreview();
    },
    onResizeEnd: () => {
        updateTimelineDuration();
        syncUI();
        editorHistory.commitTransaction();
    },
    stopPlayback,
});

timelineDrag = createTimelineDrag({
    container: timelineContainer,
    timelineHeight: TIMELINE_HEIGHT,
    timelineHeaderHeight: TIMELINE_HEADER_HEIGHT,
    fps: () => CONFIG.fps,
    maxTimelineFrames: MAX_TIMELINE_FRAMES,
    layerCount: () => currentLayerCount,
    getPixelsPerSecond,
    getClip: (id) => clips.find(clip => clip.id === id),
    isResizing: () => timelineResize.isResizing(),
    preventOverlap: () => CONFIG.preventOverlap,
    isOverlapping,
    getSelectedClips: () => clips.filter(clip => selectedIds.has(clip.id)),
    setSelected: focusSelectedClip,
    setPropertyValues: updatePropertyUI,
    onDragStart: () => editorHistory.beginTransaction(),
    onRender: () => {
        drawTimeline();
        drawPreview();
    },
    onDragEnd: () => {
        updateTimelineDuration();
        syncUI();
        editorHistory.commitTransaction();
    },
    stopPlayback,
});

const timelineZoomController = createTimelineZoom({
    container: timelineContainer,
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    basePixelsPerSecond: BASE_PIXELS_PERSEC,
    paddingLeft: TIMELINE_PADDING_LEFT,
    fps: () => CONFIG.fps,
    getCurrentFrame: () => currentFrame,
    getZoom: () => timelineZoom,
    setZoom: (zoom) => { timelineZoom = zoom; },
    onDisplayUpdate: (percent) => {
        if (zoomLevelDisplay) zoomLevelDisplay.textContent = `${percent}%`;
    },
    onRender: drawTimeline,
});

// -------- ユーティリティ --------
function generateId(): string {
    return `clip-${++idCounter}`;
}

function generateUniqueId(): string {
    let id = generateId();
    while (clips.some(clip => clip.id === id)) id = generateId();
    return id;
}

function getSelected(): Clip | null {
    return clips.find(c => c.id === selectedId) || null;
}

function selectOnly(id: string | null): void {
    selectedId = id;
    selectedIds = id ? new Set([id]) : new Set();
}

function focusSelectedClip(id: string): void {
    if (!selectedIds.has(id)) selectOnly(id);
    else selectedId = id;
}

function toggleSelectedClip(id: string): void {
    if (selectedIds.has(id)) {
        selectedIds.delete(id);
        if (selectedId === id) selectedId = Array.from(selectedIds).pop() ?? null;
    } else {
        selectedIds.add(id);
        selectedId = id;
    }
}

function getClipsAtFrame(frame: number): Clip[] {
    return getTimelineClipsAtFrame(clips, frame);
}

// タイムラインの長さをクリップに合わせて自動調整
function updateTimelineDuration(): void {
    TIMELINE_DURATION = calculateTimelineDuration(clips, MAX_TIMELINE_FRAMES);
    TIMELINE_DURATION_SEC = TIMELINE_DURATION / CONFIG.fps;
}

// -------- レイヤー数変更 --------
function setLayerCount(newCount: number): void {
    newCount = Math.max(1, Math.min(MAX_LAYERS, newCount));
    if (newCount === currentLayerCount) return;

    editorHistory.commit();
    if (newCount < currentLayerCount) {
        for (const clip of clips) {
            if (clip.layerId > newCount) {
                clip.layerId = newCount;
            }
        }
    }

    currentLayerCount = newCount;
    CONFIG.layerCount = newCount;
    layerCountInput.value = String(newCount);
    drawTimeline();
    drawPreview();
    editorHistory.commit();

}

// -------- テーマ適用 --------

// 設定をlocalStorageに保存
function saveSettings(): void {
    saveStoredSettings(STORAGE_KEY, {
        theme: CONFIG.theme,
        preventOverlap: CONFIG.preventOverlap,
    });
}

// localStorageから設定を読み込む
function loadSettings() {
    return loadStoredSettings(STORAGE_KEY);
}

function applyTheme(themeName: string): void {
    const theme = THEMES[themeName];
    if (!theme) return;
    const root = document.documentElement;
    root.style.setProperty('--bg-primary', theme.bg);
    root.style.setProperty('--bg-secondary', theme.secondary);
    root.style.setProperty('--bg-card', theme.card);
    root.style.setProperty('--text-primary', theme.text);
    root.style.setProperty('--text-secondary', theme.textSecondary);
    root.style.setProperty('--border-color', theme.border);
    root.dataset.theme = themeName;
    for (const [property, value] of [
        ['--text-muted', theme.textMuted],
        ['--bg-glass', theme.glassSurface],
        ['--liquid-glass-surface', theme.glassSurface],
        ['--liquid-glass-border', theme.glassBorder],
        ['--liquid-glass-shadow', theme.glassShadow],
    ]) {
        if (value) root.style.setProperty(property, value);
        else root.style.removeProperty(property);
    }
    const isLightTheme = themeName.startsWith('white') || themeName === 'liquidglass-light';
    root.style.setProperty('--timeline-ruler-color', isLightTheme ? '#000000' : '#ffffff');
    root.style.setProperty('--transport-background', isLightTheme ? '#ffffff' : '#000000');
    root.style.setProperty('--accent', theme.accent);
    CONFIG.theme = themeName;
    themeSelect.value = themeName;
    void setLiquidGlassTheme(themeName.startsWith('liquidglass-'), themeName === 'liquidglass-dark')
        .catch(error => console.error(`Failed to initialize LiquidGlass theme "${themeName}":`, error));

    //  テーマ変更時に保存
    saveSettings();
}

// -------- プレビュー描画 --------
function drawPreview(): void {
    sceneRenderer.resize(CONFIG.resolution.width, CONFIG.resolution.height);
    sceneRenderer.render(clips, currentFrame, selectedId, CONFIG.bgColor, hiddenLayers, CONFIG.fps, playbackController.isPlaying);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function getEditorHistoryState(): EditorHistoryState {
    const snapshotClips = JSON.parse(JSON.stringify(clips)) as Clip[];
    for (const clip of snapshotClips) clip.src = '';
    return {
        clips: snapshotClips,
        selectedId,
        currentLayerCount,
        hiddenLayers: Array.from(hiddenLayers).sort((a, b) => a - b),
        bgColor: CONFIG.bgColor,
        resolution: { ...CONFIG.resolution },
        fps: CONFIG.fps,
    };
}

function areHistoryStatesEqual(left: EditorHistoryState, right: EditorHistoryState): boolean {
    const toDocumentState = (state: EditorHistoryState) => ({
        clips: state.clips,
        currentLayerCount: state.currentLayerCount,
        hiddenLayers: state.hiddenLayers,
        bgColor: state.bgColor,
        resolution: state.resolution,
        fps: state.fps,
    });
    return JSON.stringify(toDocumentState(left)) === JSON.stringify(toDocumentState(right));
}

async function restoreEditorHistoryState(state: EditorHistoryState): Promise<void> {
    stopPlayback();
    const restoredClips = JSON.parse(JSON.stringify(state.clips)) as Clip[];
    for (const clip of restoredClips) clip.src = '';
    await restoreMediaSources(restoredClips, state.fps);

    for (const clip of clips) {
        if (clip.src?.startsWith('blob:')) URL.revokeObjectURL(clip.src);
        sceneRenderer.removeClip(clip.id);
        if (clip.type === 'audio' ||
            (clip.type === 'media' && clip.mediaType?.startsWith('video/'))) {
            audioEngine.remove(clip.id);
        }
    }

    clips = restoredClips;
    selectedId = state.selectedId && clips.some(clip => clip.id === state.selectedId)
        ? state.selectedId
        : clips[0]?.id ?? null;
    selectedIds = selectedId ? new Set([selectedId]) : new Set();
    currentLayerCount = state.currentLayerCount;
    hiddenLayers = new Set(state.hiddenLayers);
    CONFIG.layerCount = currentLayerCount;
    CONFIG.bgColor = state.bgColor;
    CONFIG.resolution = { ...state.resolution };
    CONFIG.fps = state.fps;
    bgColorPicker.value = CONFIG.bgColor;
    canvas.width = CONFIG.resolution.width;
    canvas.height = CONFIG.resolution.height;
    resolutionSelect.value = `${CONFIG.resolution.width}x${CONFIG.resolution.height}`;
    fpsSelect.value = String(CONFIG.fps);
    layerCountInput.value = String(currentLayerCount);

    await Promise.all(
        clips
            .filter(clip => clip.type === 'audio')
            .map(clip => audioEngine.prepare(clip).catch(error => {
                console.error(`Failed to prepare audio clip ${clip.id}:`, error);
            }))
    );
    audioEngine.seek(currentFrame, false);
    updateTimelineDuration();
    syncUI();
}

// -------- プレビュードラッグ --------
function getClipAtPosition(clientX: number, clientY: number): Clip | null {
    const clipId = sceneRenderer.pick(clientX, clientY);
    return clips.find(clip => clip.id === clipId) || null;
}

function angleRequiresCoordinateInversion(angle: number): boolean {
    const normalizedAngle = ((angle % 360) + 360) % 360;
    return normalizedAngle >= 90 && normalizedAngle <= 270;
}

function getDragCoordinateInversion(): { x: boolean; y: boolean } {
    const activeCameras = clips
        .filter(clip => {
            if (clip.type !== 'cameraPosition' && clip.type !== 'cameraOrbit') return false;
            if (hiddenLayers.has(clip.layerId)) return false;
            return currentFrame >= clip.startFrame && currentFrame < clip.startFrame + clip.duration;
        })
        .sort((a, b) => a.layerId - b.layerId);
    const positionCameras = activeCameras.filter(clip => clip.type === 'cameraPosition');
    const orbitCameras = activeCameras.filter(clip => clip.type === 'cameraOrbit');
    const positionLayer = positionCameras[positionCameras.length - 1]?.layerId ?? -1;
    const orbitLayer = orbitCameras[orbitCameras.length - 1]?.layerId ?? -1;

    if (positionLayer >= orbitLayer) {
        const rotationX = positionCameras.reduce((sum, clip) => sum + (clip.rotationX || 0), 0);
        const rotationY = positionCameras.reduce((sum, clip) => sum + (clip.rotationY || 0), 0);
        return {
            x: angleRequiresCoordinateInversion(rotationY),
            y: angleRequiresCoordinateInversion(rotationX),
        };
    }

    const verticalAngle = orbitCameras.reduce((sum, clip) => sum + (clip.cameraVerticalAngle || 0), 0);
    const horizontalAngle = orbitCameras.reduce((sum, clip) => sum + (clip.cameraHorizontalAngle || 0), 0);
    return {
        x: angleRequiresCoordinateInversion(horizontalAngle),
        y: angleRequiresCoordinateInversion(verticalAngle),
    };
}

function setupPreviewDrag(): void {
    setupPreviewDragInteraction({
        canvas,
        getCurrentFrame: () => currentFrame,
        getSelectedClip: getSelected,
        isLayerHidden: (layerId) => hiddenLayers.has(layerId),
        getDragCoordinateInversion,
        onDragStart: () => editorHistory.beginTransaction(),
        getClipPosition: (clientX, clientY, clip) => sceneRenderer.pointerToClipPosition(clientX, clientY, clip),
        onMove: (clip, newX, newY, deltaX, deltaY) => {
            if (selectedId !== clip.id) return;
            if (clip.type === 'cameraOrbit') {
                // cameraOrbit は絶対角度をそのまま反映し、業務ロジックを累積加算から切り離す。
                clip.cameraHorizontalAngle = deltaX;
                clip.cameraVerticalAngle = deltaY;
                cameraVerticalAngleSlider.value = String(clip.cameraVerticalAngle || 0);
                cameraVerticalAngleNumber.value = cameraVerticalAngleSlider.value;
                cameraHorizontalAngleSlider.value = String(clip.cameraHorizontalAngle || 0);
                cameraHorizontalAngleNumber.value = cameraHorizontalAngleSlider.value;
                return;
            }
            clip.x = newX;
            clip.y = newY;
            xNumber.value = String(newX);
            xSlider.value = String(newX);
            yNumber.value = String(newY);
            ySlider.value = String(newY);
            updateSliderRange(xSlider, newX, SLIDER_STAGES.coord, false);
            updateSliderRange(ySlider, newY, SLIDER_STAGES.coord, false);
        },
        onDragEnd: (clip) => {
            if (clip && selectedId === clip.id) syncUI();
            editorHistory.commitTransaction();
        },
        onRender: drawPreview,
    });
}

function setupCameraOrbit(): void {
    let previousX = 0;
    let previousY = 0;
    let orbiting = false;

    canvas.addEventListener('contextmenu', event => event.preventDefault());
    canvas.addEventListener('mousedown', event => {
        const selected = getSelected();
        if (event.button !== 2 || selected?.type !== 'cameraOrbit') return;
        orbiting = true;
        editorHistory.beginTransaction();
        previousX = event.clientX;
        previousY = event.clientY;
        document.body.style.cursor = 'grabbing';
        event.preventDefault();
    });

    document.addEventListener('mousemove', event => {
        if (!orbiting) return;
        const selected = getSelected();
        if (selected?.type !== 'cameraOrbit') return;
        sceneRenderer.orbitCamera(selected, event.clientX - previousX, event.clientY - previousY);
        previousX = event.clientX;
        previousY = event.clientY;
        cameraVerticalAngleSlider.value = String(selected.cameraVerticalAngle || 0);
        cameraVerticalAngleNumber.value = cameraVerticalAngleSlider.value;
        cameraHorizontalAngleSlider.value = String(selected.cameraHorizontalAngle || 0);
        cameraHorizontalAngleNumber.value = cameraHorizontalAngleSlider.value;
        drawPreview();
    });

    const stopOrbit = (): void => {
        if (!orbiting) return;
        orbiting = false;
        document.body.style.cursor = '';
        syncUI();
        editorHistory.commitTransaction();
    };
    document.addEventListener('mouseup', stopOrbit);
    document.addEventListener('mouseleave', stopOrbit);
}

// -------- プレビュー上のテキストをホイールでサイズ変更 --------
canvas.addEventListener('wheel', (e: WheelEvent) => {
    const targetClip = getClipAtPosition(e.clientX, e.clientY);
    if (!targetClip || targetClip.type !== 'text') return;
    if (!targetClip) return;

    // スクロール防止
    e.preventDefault();

    // サイズ変更
    const delta = e.deltaY > 0 ? -CONFIG.text_wheel_step : CONFIG.text_wheel_step;
    const currentSize = targetClip.fontSize || 50;
    const newSize = Math.max(0, Math.min(3200, currentSize + delta));

    targetClip.fontSize = newSize;

    // パネル連動（選択中なら更新）
    if (selectedId === targetClip.id) {
        fontSizeSlider.value = String(newSize);
        fontSizeNumber.value = String(newSize);
        updateSliderRangePositive(fontSizeSlider, newSize, SLIDER_STAGES.fontSize, false);
    }

    drawPreview();
    drawTimeline();
    editorHistory.commit();
}, { passive: false });


// -------- タイムライン描画 --------
function drawTimeline(): void {
    const containerWidth = timelineContainer.clientWidth - 4;
    const visibleDuration = getVisibleDuration();
    const pixelsPerSecond = getPixelsPerSecond(containerWidth);
    const totalWidth = getTotalTimelineWidth(containerWidth);

    const totalTrackHeight = currentLayerCount * TIMELINE_HEIGHT;
    const totalHeight = TIMELINE_HEADER_HEIGHT + totalTrackHeight;

    const html = renderTimeline({
        clips,
        currentFrame,
        selectedId,
        selectedIds,
        currentLayerCount,
        timelineDurationSeconds: TIMELINE_DURATION_SEC,
        fps: CONFIG.fps,
        pixelsPerSecond,
        totalWidth,
        timelineHeight: TIMELINE_HEIGHT,
        timelineHeaderHeight: TIMELINE_HEADER_HEIGHT,
        timelinePaddingLeft: TIMELINE_PADDING_LEFT,
        timelinePaddingRight: TIMELINE_PADDING_RIGHT,
        draggingClipId: timelineDrag.getDraggingClipId(),
        isDraggingClip: timelineDrag.isDragging(),
        hiddenLayers,
        newlyAddedClipIds,
        getClipColor,
    });

    const containerHeight = timelineContainer.clientHeight || Math.min(totalHeight + 8 + 32, 500);
    timelineContainer.style.height = `${Math.max(80, containerHeight)}px`;
    timelineContainer.innerHTML = html;
    newlyAddedClipIds.clear();

    const addLayerCountInput = document.getElementById('addLayerCountInput') as HTMLInputElement | null;
    if (addLayerCountInput) {
        setupNumberInput(addLayerCountInput, addLayerCountInput, {
            min: 1,
            max: 99,
            default: 1,
            onCommit: () => undefined,
        });
    }

    document.querySelectorAll<HTMLElement>('.timeline-clip').forEach(el => {
        el.addEventListener('click', (e) => {
            if (timelineDrag.isDragging()) return;
            const id = el.getAttribute('data-clip-id');
            if (id) {
                if (e.ctrlKey || e.metaKey) toggleSelectedClip(id);
                else focusSelectedClip(id);
                syncUI();
            }
        });
    });

    document.querySelectorAll<HTMLElement>('.timeline-track-label').forEach(el => {
        el.addEventListener('click', (e) => {
            e.stopPropagation();
            const layerIdStr = el.getAttribute('data-layer-id');
            if (!layerIdStr) return;
            const layerId = parseInt(layerIdStr, 10);
            if (hiddenLayers.has(layerId)) {
                hiddenLayers.delete(layerId);
            } else {
                hiddenLayers.add(layerId);
            }
            audioEngine.seek(currentFrame, playbackController.isPlaying);
            drawTimeline();
            drawPreview();
            editorHistory.commit();
        });
    });

    document.querySelectorAll<HTMLElement>('.timeline-clip').forEach(el => {
        el.addEventListener('mousedown', (e: MouseEvent) => {
            const id = el.getAttribute('data-clip-id');
            if (!id) return;
            if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                return;
            }

            const rect = el.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const edge = getResizeEdgeAtPosition(mouseX, rect.width);
            if (edge) {
                startResizeClip(e, id, edge);
            } else {
                startClipDrag(e, id);
            }
        });
    });

    document.querySelectorAll<HTMLElement>('.timeline-clip').forEach(el => {
        el.addEventListener('mousemove', (e: MouseEvent) => {
            if (timelineResize.isResizing() || timelineDrag.isDragging()) return;
            const rect = el.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            el.style.cursor = getResizeEdgeAtPosition(mouseX, rect.width) ? 'ew-resize' : 'grab';
        });

        el.addEventListener('mouseleave', () => {
            if (!timelineResize.isResizing() && !timelineDrag.isDragging()) {
                el.style.cursor = 'grab';
            }
        });
    });

    const trackAreas = timelineContainer.querySelectorAll('.timeline-track-area');
    for (const area of trackAreas) {
        area.addEventListener('mousedown', (e) => {
            const target = e.target as HTMLElement;
            if (target.closest('.timeline-clip')) return;
            startSeek(e as MouseEvent);
        });
    }
    const ruler = timelineContainer.querySelector('.timeline-ruler-inner');
    if (ruler) {
        ruler.addEventListener('mousedown', (e) => {
            startSeek(e as MouseEvent);
        });
    }

    const addLayerBtn = document.getElementById('addLayerBtn');
    const addLayerInputContainer = document.getElementById('addLayerInputContainer');
    const confirmAddLayerBtn = document.getElementById('confirmAddLayerBtn');
    const cancelAddLayerBtn = document.getElementById('cancelAddLayerBtn');

    if (addLayerBtn) {
        addLayerBtn.addEventListener('click', () => {
            addLayerBtn.style.display = 'none';
            if (addLayerInputContainer) {
                addLayerInputContainer.style.display = 'flex';
                addLayerCountInput?.focus();
                addLayerCountInput?.select();
            }
        });
    }

    if (confirmAddLayerBtn) {
        confirmAddLayerBtn.addEventListener('click', () => {
            addLayerCountInput?.dispatchEvent(new Event('change'));
            const val = parseInt(addLayerCountInput?.value || '1', 10);
            if (!isNaN(val) && val > 0) {
                const newCount = Math.min(currentLayerCount + val, MAX_LAYERS);
                setLayerCount(newCount);
            }
            if (addLayerInputContainer) {
                addLayerInputContainer.style.display = 'none';
            }
            if (addLayerBtn) {
                addLayerBtn.style.display = '';
            }
        });
    }

    if (cancelAddLayerBtn) {
        cancelAddLayerBtn.addEventListener('click', () => {
            if (addLayerInputContainer) {
                addLayerInputContainer.style.display = 'none';
            }
            if (addLayerBtn) {
                addLayerBtn.style.display = '';
            }
        });
    }

    if (addLayerCountInput) {
        addLayerCountInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                confirmAddLayerBtn?.click();
            }
            if (e.key === 'Escape') {
                cancelAddLayerBtn?.click();
            }
        });
    }

    currentTimeDisplay.textContent = formatTime(currentFrame);
    totalTimeDisplay.textContent = formatTime(TIMELINE_DURATION);

    const timelineControls = document.querySelector('.timeline-controls');
    if (timelineControls && !document.getElementById('zoomControls')) {
        const zoomControls = document.createElement('div');
        zoomControls.id = 'zoomControls';
        zoomControls.style.cssText = 'display:flex; align-items:center; gap:6px; margin-left:12px;';

        zoomOutBtn = document.createElement('button');
        zoomOutBtn.id = 'zoomOutBtn';
        zoomOutBtn.className = 'btn-primary btn-sm';
        zoomOutBtn.textContent = '−';
        zoomOutBtn.style.cssText = 'padding:2px 10px; font-size:16px;';

        zoomLevelDisplay = document.createElement('span');
        zoomLevelDisplay.id = 'zoomLevel';
        zoomLevelDisplay.style.cssText = 'font-size:12px; color:var(--text-secondary); min-width:44px; text-align:center;';
        updateZoomDisplay();

        zoomInBtn = document.createElement('button');
        zoomInBtn.id = 'zoomInBtn';
        zoomInBtn.className = 'btn-primary btn-sm';
        zoomInBtn.textContent = '＋';
        zoomInBtn.style.cssText = 'padding:2px 10px; font-size:16px;';

        zoomControls.appendChild(zoomOutBtn);
        zoomControls.appendChild(zoomLevelDisplay);
        zoomControls.appendChild(zoomInBtn);
        timelineControls.appendChild(zoomControls);
    }
}

// -------- タイムライン操作 --------
// -------- クリップリサイズ --------
function startResizeClip(e: MouseEvent, clipId: string, edge: 'left' | 'right'): void {
    timelineResize.start(e, clipId, edge);
}

// -------- クリップ移動 --------
function startClipDrag(e: MouseEvent, clipId: string): void {
    timelineDrag.start(e, clipId);
}

function updatePropertyUI(clip: Clip): void {
    if (selectedId !== clip.id) return;
    startInput.value = String(clip.startFrame);
    durationInput.value = String(clip.duration);
}

// -------- シーク --------
function getFrameFromMouseEvent(e: MouseEvent): number {
    return timelineSeek.getFrameFromMouseEvent(e);
}

function startSeek(e: MouseEvent): void {
    timelineSeek.start(e);
}

// -------- 再生制御 --------
function togglePlay(): void {
    playbackController.toggle();
}

function startPlayback(): void {
    playbackController.start();
}

function stopPlayback(): void {
    playbackController.stop();
}

// -------- 重なり関連 --------
function isOverlapping(clip: Clip, ignoreId?: string | string[]): boolean {
    return isTimelineOverlapping(clip, clips, ignoreId);
}

function resolveOverlap(clip: Clip, ignoreId?: string): void {
    resolveTimelineOverlap(clip, clips, TIMELINE_DURATION, CONFIG.preventOverlap, ignoreId);
}

function applyOverlapPrevention(clip: Clip, ignoreId?: string): void {
    applyTimelineOverlapPrevention(
        clip,
        clips,
        TIMELINE_DURATION,
        CONFIG.preventOverlap,
        ignoreId
    );
}

function findAvailableLayer(startFrame: number, duration: number): number | null {
    return findTimelineAvailableLayer(clips, startFrame, duration, currentLayerCount);
}

//  -------- 時間表示 --------
function formatTime(frame: number): string {
    return formatTimelineTime(frame, CONFIG.fps);
}

// ヘルパー関数
function getVisibleDuration(): number {
    return calculateVisibleDuration(TIMELINE_DURATION_SEC, timelineZoom);
}

function getPixelsPerSecond(containerWidth: number): number {
    return calculatePixelsPerSecond(timelineZoom, BASE_PIXELS_PERSEC);
}

function getTotalTimelineWidth(containerWidth: number): number {
    return calculateTotalTimelineWidth(
        TIMELINE_DURATION_SEC,
        timelineZoom,
        containerWidth,
        BASE_PIXELS_PERSEC,
        TIMELINE_PADDING_LEFT,
        TIMELINE_PADDING_RIGHT
    );
}

function updateZoomDisplay(): void {
    timelineZoomController.updateDisplay();
}

// ズーム制御関数
function zoomTimeline(factor: number): void {
    timelineZoomController.zoom(factor);
}

// -------- UI同期 --------
function syncUI(): void {
    const selectedClip = getSelected();
    const propertyInputs = {
        textInput, fontSelect, fontSizeSlider, colorPicker, fontSizeNumber,
        shapeTypeSelect, circleSyncInput, videoSyncInput, videoScaleSlider, videoScaleNumber,
        fillColorPicker, strokeColorPicker, strokeWidthSlider,
        shapeWidthSlider, shapeHeightSlider, strokeWidthNumber, shapeWidthNumber,
        shapeHeightNumber, audioVolumeSlider, audioVolumeNumber, xSlider, ySlider, zSlider,
        rotationSlider, rotationXSlider, rotationYSlider,
        rotationXNumber, rotationYNumber, xNumber, yNumber, zNumber, rotationNumber,
        cameraFovInput, cameraFovSlider,
        cameraVerticalAngleNumber, cameraVerticalAngleSlider,
        cameraHorizontalAngleNumber, cameraHorizontalAngleSlider,
        cameraOrbitDistanceNumber, cameraOrbitDistanceSlider,
    };
    syncPropertyPanel({
        selected: selectedClip,
        hasClips: clips.length > 0,
        defaultFont: DEFAULT_FONT,
        inputs: propertyInputs,
        typeDisplay,
        textProperties,
        shapeProperties,
        cameraProperties,
        startInput,
        durationInput,
        isDraggingX,
        isDraggingY,
        isDraggingZ,
        isDraggingRotation,
        isDraggingStroke,
        isDraggingWidth,
        isDraggingHeight,
        isDraggingFontSize,
        isDraggingAudioVolume,
        isDraggingVideoScale,
        updateSliderRange,
        updateSliderRangePositive,
        coordStages: SLIDER_STAGES.coord,
        rotationStages: SLIDER_STAGES.rotation,
        sizeStages: SLIDER_STAGES.size,
        strokeStages: SLIDER_STAGES.stroke,
        fontSizeStages: SLIDER_STAGES.fontSize,
        audioVolumeStages: SLIDER_STAGES.audioVolume,
        videoScaleStages: SLIDER_STAGES.videoScale,
        setEnabled: (enabled) => setPropertyInputsEnabled(enabled, propertyInputs, startInput, durationInput),
    });

    const type = selectedClip?.type;
    const isVisualClip = type === 'text' || type === 'shape';
    const isVideoClip = selectedClip?.type === 'media' && selectedClip.mediaType?.startsWith('video/');
    const canEditPosition = type === 'text' || type === 'shape' || type === 'image' || isVideoClip ||
        type === 'cameraPosition' || type === 'rotationControl';
    const canEditRotation = type === 'text' || type === 'shape' || type === 'image' || isVideoClip || type === 'cameraPosition';
    positionProperties.style.display = canEditPosition ? '' : 'none';
    rotationProperties.style.display = canEditRotation ? '' : 'none';
    orbitCameraProperties.style.display = type === 'cameraOrbit' ? '' : 'none';
    fovCameraProperties.style.display = type === 'fovControl' ? '' : 'none';
    cameraDisabledGroup.style.display = isVisualClip ? '' : 'none';
    cameraDisabledInput.checked = Boolean(selectedClip?.cameraDisabled);
    cameraFovInput.disabled = type !== 'fovControl';
    cameraFovSlider.disabled = type !== 'fovControl';
    cameraVerticalAngleSlider.disabled = type !== 'cameraOrbit';
    cameraHorizontalAngleSlider.disabled = type !== 'cameraOrbit';
    cameraOrbitDistanceSlider.disabled = type !== 'cameraOrbit';
    cameraVerticalAngleNumber.disabled = type !== 'cameraOrbit';
    cameraHorizontalAngleNumber.disabled = type !== 'cameraOrbit';
    cameraOrbitDistanceNumber.disabled = type !== 'cameraOrbit';
    cameraFovInput.value = String(selectedClip?.type === 'fovControl' ? selectedClip.cameraFov ?? 50 : 50);
    cameraFovSlider.value = cameraFovInput.value;
    cameraVerticalAngleSlider.value = String(selectedClip?.type === 'cameraOrbit' ? selectedClip.cameraVerticalAngle || 0 : 0);
    cameraVerticalAngleNumber.value = cameraVerticalAngleSlider.value;
    cameraHorizontalAngleSlider.value = String(selectedClip?.type === 'cameraOrbit' ? selectedClip.cameraHorizontalAngle || 0 : 0);
    cameraHorizontalAngleNumber.value = cameraHorizontalAngleSlider.value;
    cameraOrbitDistanceSlider.value = String(selectedClip?.type === 'cameraOrbit' ? selectedClip.cameraOrbitDistance || 0 : 0);
    cameraOrbitDistanceNumber.value = cameraOrbitDistanceSlider.value;
    updateSliderRange(
        cameraVerticalAngleSlider,
        selectedClip?.type === 'cameraOrbit' ? selectedClip.cameraVerticalAngle || 0 : 0,
        SLIDER_STAGES.rotation,
        false
    );
    updateSliderRange(
        cameraHorizontalAngleSlider,
        selectedClip?.type === 'cameraOrbit' ? selectedClip.cameraHorizontalAngle || 0 : 0,
        SLIDER_STAGES.rotation,
        false
    );
    updateSliderRange(
        cameraOrbitDistanceSlider,
        selectedClip?.type === 'cameraOrbit' ? selectedClip.cameraOrbitDistance || 0 : 0,
        SLIDER_STAGES.coord,
        isDraggingCameraOrbitDistance
    );

    drawTimeline();
    drawPreview();
}

// -------- クリップ追加 --------
function addClip(type: ClipType): void {

    const startFrame = currentFrame;
    const duration = DEFAULT_CLIP_DURATION;
    const layerId = findAvailableLayer(startFrame, duration);

    if (layerId === null) {
        alert('これ以上クリップを追加できません。レイヤー数を増やすか、既存のクリップを移動してください。');
        return;
    }

    editorHistory.commit();
    const newClip = createClip(
        type,
        generateId(),
        layerId,
        startFrame,
        duration,
        DEFAULT_FONT
    );

    applyOverlapPrevention(newClip);
    clips.push(newClip);
    newlyAddedClipIds.add(newClip.id);
    selectOnly(newClip.id);
    updateTimelineDuration();
    syncUI();
    editorHistory.commit();
}

const MEDIA_FILE_ACCEPT = '.mp4,.m4v,.mp3,.wav,.m4a,.png,.jpg,.jpeg,.gif,.webp';

function selectMediaFiles(multiple: boolean): Promise<File[] | null> {
    return new Promise(resolve => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = MEDIA_FILE_ACCEPT;
        input.multiple = multiple;
        input.style.display = 'none';
        const finish = (files: File[] | null): void => {
            input.remove();
            resolve(files);
        };
        input.addEventListener('change', () => {
            const files = Array.from(input.files || []);
            finish(files.length > 0 ? files : null);
        }, { once: true });
        input.addEventListener('cancel', () => finish(null), { once: true });
        document.body.appendChild(input);
        input.click();
    });
}

function isSupportedMediaFile(file: File): boolean {
    return MEDIA_FILE_ACCEPT.split(',').some(extension => file.name.toLowerCase().endsWith(extension));
}

function getMediaMimeType(file: Pick<File, 'type' | 'name'>): string {
    const extension = file.name.toLowerCase().split('.').pop();
    const mimeTypes: Record<string, string> = {
        mp4: 'video/mp4', m4v: 'video/x-m4v', mp3: 'audio/mpeg', wav: 'audio/wav',
        m4a: 'audio/mp4', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
        gif: 'image/gif', webp: 'image/webp',
    };
    const extensionType = mimeTypes[extension || ''];
    if (file.type?.startsWith('video/')) return file.type;
    if (extensionType?.startsWith('video/')) return extensionType;
    if (!file.type || file.type === 'application/octet-stream') {
        return extensionType || file.type || 'application/octet-stream';
    }
    return file.type;
}

async function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
    const objectUrl = URL.createObjectURL(file);
    try {
        const image = new Image();
        return await new Promise<{ width: number; height: number }>((resolve, reject) => {
            image.addEventListener('load', () => {
                resolve({ width: image.naturalWidth, height: image.naturalHeight });
            }, { once: true });
            image.addEventListener('error', () => {
                reject(new Error(`Failed to read image dimensions: ${file.name}`));
            }, { once: true });
            image.src = objectUrl;
        });
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

async function getVideoMetadata(file: File): Promise<{ width: number; height: number; duration: number }> {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    try {
        return await new Promise((resolve, reject) => {
            video.addEventListener('loadedmetadata', () => {
                if (!video.videoWidth || !video.videoHeight || !Number.isFinite(video.duration) || video.duration <= 0) {
                    reject(new Error(`Invalid video metadata: ${file.name}`));
                    return;
                }
                resolve({
                    width: video.videoWidth,
                    height: video.videoHeight,
                    duration: video.duration,
                });
            }, { once: true });
            video.addEventListener('error', () => {
                reject(new Error(`Failed to read video metadata: ${file.name}`));
            }, { once: true });
            video.src = objectUrl;
            video.load();
        });
    } finally {
        video.removeAttribute('src');
        video.load();
        URL.revokeObjectURL(objectUrl);
    }
}

async function addMediaFiles(files: File[]): Promise<void> {
    editorHistory.commit();
    let imported = false;
    try {
        for (const file of files) {
            if (!isSupportedMediaFile(file)) continue;
            const layerId = findAvailableLayer(currentFrame, DEFAULT_CLIP_DURATION);
            if (layerId === null) {
                alert('これ以上クリップを追加できません。レイヤー数を増やすか、既存のクリップを移動してください。');
                break;
            }

            const mediaType = getMediaMimeType(file);
            const isImage = mediaType.startsWith('image/');
            const isVideo = mediaType.startsWith('video/');
            const imageDimensions = isImage ? await getImageDimensions(file) : null;
            const videoMetadata = isVideo ? await getVideoMetadata(file) : null;
            const mediaId = createMediaId();
            await saveMedia({
                id: mediaId,
                name: file.name,
                size: file.size,
                type: mediaType,
                blob: file,
                createdAt: new Date().toISOString(),
            });
            const isAudio = mediaType.startsWith('audio/');
            // 画像と音声は専用クリップとして作成し、それぞれのメタデータを保持する。
            const clip = createClip(isImage ? 'image' : isAudio ? 'audio' : 'media', generateId(), layerId, currentFrame, DEFAULT_CLIP_DURATION, DEFAULT_FONT);
            if (imageDimensions || videoMetadata) {
                clip.width = imageDimensions?.width ?? videoMetadata?.width;
                clip.height = imageDimensions?.height ?? videoMetadata?.height;
            }
            if (videoMetadata) {
                clip.duration = Math.max(1, Math.ceil(videoMetadata.duration * CONFIG.fps));
                clip.volume = 1;
                clip.intrinsicWidth = videoMetadata.width;
                clip.intrinsicHeight = videoMetadata.height;
                clip.videoScale = 100;
                clip.videoSync = false;
                const videoLayerId = findAvailableLayer(currentFrame, clip.duration);
                if (videoLayerId === null) {
                    await deleteMedia(mediaId);
                    alert('動画の長さに合う空きレイヤーがありません。');
                    break;
                }
                clip.layerId = videoLayerId;
            }
            clip.mediaId = mediaId;
            clip.mediaName = file.name;
            clip.mediaType = mediaType;
            clip.fileName = file.name;
            if (isAudio) {
                clip.volume = AUDIO_VOLUME.defaultPercent / AUDIO_VOLUME_PERCENT_SCALE;
                try {
                    await audioEngine.prepare(clip);
                    const durationSeconds = audioEngine.getDurationSeconds(clip.id);
                    if (durationSeconds === undefined) {
                        throw new Error(`Failed to determine audio duration: ${file.name}`);
                    }
                    clip.duration = Math.max(1, Math.ceil(durationSeconds * CONFIG.fps));
                    const audioLayerId = findAvailableLayer(currentFrame, clip.duration);
                    if (audioLayerId !== null) clip.layerId = audioLayerId;
                } catch (error) {
                    audioEngine.remove(clip.id);
                    await deleteMedia(mediaId);
                    throw error;
                }
            }
            clip.src = URL.createObjectURL(file);
            applyOverlapPrevention(clip);
            clips.push(clip);
            newlyAddedClipIds.add(clip.id);
            selectOnly(clip.id);
            imported = true;
        }
    } finally {
        if (imported) {
            updateTimelineDuration();
            syncUI();
            editorHistory.commit();
        }
    }
}

// -------- テキスト削除 --------
function deleteSelected(): void {
    if (deletingSelected) return;
    const idsToDelete = new Set(selectedIds);
    if (idsToDelete.size === 0 && selectedId) idsToDelete.add(selectedId);
    if (idsToDelete.size === 0) return;

    editorHistory.commit();
    deletingSelected = true;
    const deleteElements = Array.from(timelineContainer.querySelectorAll<HTMLElement>('.timeline-clip'));
    deleteElements.forEach((element, index) => {
        const id = element.getAttribute('data-clip-id');
        if (!id || !idsToDelete.has(id)) return;
        const direction = index % 2 === 0 ? -1 : 1;
        element.style.setProperty('--scatter-x', `${direction * (10 + (index % 3) * 4)}px`);
        element.style.setProperty('--scatter-r', `${direction * (3 + (index % 2) * 3)}deg`);
        element.classList.add('timeline-clip-deleting');
    });

    window.setTimeout(() => {
        for (const clip of clips.filter(item => idsToDelete.has(item.id))) {
            if (clip.src?.startsWith('blob:')) URL.revokeObjectURL(clip.src);
            sceneRenderer.removeClip(clip.id);
            if (clip.type === 'audio' ||
                (clip.type === 'media' && clip.mediaType?.startsWith('video/'))) {
                audioEngine.remove(clip.id);
            }
        }
        clips = clips.filter(clip => !idsToDelete.has(clip.id));
        selectOnly(clips[0]?.id ?? null);
        deletingSelected = false;
        updateTimelineDuration();
        syncUI();
        editorHistory.commit();
    }, 200);
}

function copySelectedClips(): boolean {
    const selected = clips.filter(clip => selectedIds.has(clip.id));
    if (selected.length === 0) return false;
    clipClipboard = selected.map(clip => {
        const copy = JSON.parse(JSON.stringify(clip)) as Clip;
        copy.src = '';
        return copy;
    });
    clipboardPrimaryIndex = Math.max(0, selected.findIndex(clip => clip.id === selectedId));
    return true;
}

function pasteSelectedClips(): boolean {
    if (clipClipboard.length === 0 || isClipOperationInProgress) return false;
    isClipOperationInProgress = true;
    void pasteClipCopies().catch(error => {
        console.error('Paste failed:', error);
        alert('クリップの貼り付けに失敗しました。');
    }).finally(() => {
        isClipOperationInProgress = false;
    });
    return true;
}

async function pasteClipCopies(): Promise<void> {
    stopPlayback();
    const copies = JSON.parse(JSON.stringify(clipClipboard)) as Clip[];
    const primaryIndex = clipboardPrimaryIndex;
    const earliestStart = Math.min(...copies.map(clip => clip.startFrame));
    const latestEnd = Math.max(...copies.map(clip => clip.startFrame + clip.duration));
    const requestedOffset = currentFrame - earliestStart;
    const frameOffset = Math.max(-earliestStart, Math.min(
        MAX_TIMELINE_FRAMES - latestEnd,
        requestedOffset
    ));
    const pastedClips = copies.map(clip => ({
        ...clip,
        id: generateUniqueId(),
        src: '',
        startFrame: clip.startFrame + frameOffset,
    }));

    if (!assignAvailablePasteLayers(pastedClips)) {
        alert('クリップの長さに合う空きレイヤーがありません。');
        return;
    }

    try {
        await restoreMediaSources(pastedClips, CONFIG.fps);
        await Promise.all(pastedClips
            .filter(clip => clip.type === 'audio')
            .map(clip => audioEngine.prepare(clip)));

        if (!assignAvailablePasteLayers(pastedClips)) {
            disposeTemporaryClips(pastedClips);
            alert('クリップの長さに合う空きレイヤーがありません。');
            return;
        }

        editorHistory.commit();
        for (const clip of pastedClips) {
            clips.push(clip);
            newlyAddedClipIds.add(clip.id);
        }
        selectedIds = new Set(pastedClips.map(clip => clip.id));
        selectedId = pastedClips[primaryIndex]?.id ?? pastedClips[0]?.id ?? null;
        updateTimelineDuration();
        syncUI();
        editorHistory.commit();
    } catch (error) {
        disposeTemporaryClips(pastedClips);
        throw error;
    }
}

function assignAvailablePasteLayers(pastedClips: Clip[]): boolean {
    const occupiedClips = clips.slice();
    for (const clip of pastedClips) {
        const layerId = findTimelineAvailableLayer(
            occupiedClips,
            clip.startFrame,
            clip.duration,
            currentLayerCount
        );
        if (layerId === null) return false;
        clip.layerId = layerId;
        occupiedClips.push(clip);
    }
    return true;
}

function canSplitSelectedClips(): boolean {
    return clips.some(clip =>
        selectedIds.has(clip.id) &&
        clip.startFrame < currentFrame &&
        currentFrame < clip.startFrame + clip.duration
    );
}

function splitSelectedClips(): boolean {
    if (!canSplitSelectedClips() || isClipOperationInProgress) return false;
    isClipOperationInProgress = true;
    void splitClipsAtPlayhead().catch(error => {
        console.error('Split failed:', error);
        alert('クリップの分割に失敗しました。');
    }).finally(() => {
        isClipOperationInProgress = false;
    });
    return true;
}

async function splitClipsAtPlayhead(): Promise<void> {
    stopPlayback();
    const splitFrame = currentFrame;
    const targets = clips.filter(clip =>
        selectedIds.has(clip.id) &&
        clip.startFrame < splitFrame &&
        splitFrame < clip.startFrame + clip.duration
    );
    if (targets.length === 0) return;

    const splitPairs = targets.map(original => {
        const rightClip = JSON.parse(JSON.stringify(original)) as Clip;
        const originalEnd = original.startFrame + original.duration;
        rightClip.id = generateUniqueId();
        rightClip.src = '';
        rightClip.startFrame = splitFrame;
        rightClip.duration = originalEnd - splitFrame;
        if (rightClip.type === 'audio' ||
            (rightClip.type === 'media' && rightClip.mediaType?.startsWith('video/'))) {
            rightClip.mediaStartFrame = (original.mediaStartFrame ?? 0) + splitFrame - original.startFrame;
        }
        return { original, rightClip, originalDuration: splitFrame - original.startFrame };
    });
    const rightClips = splitPairs.map(pair => pair.rightClip);

    try {
        await restoreMediaSources(rightClips, CONFIG.fps);
        const validPairs = splitPairs.filter(pair => clips.includes(pair.original));
        const validRightIds = new Set(validPairs.map(pair => pair.rightClip.id));
        for (const clip of rightClips.filter(item => !validRightIds.has(item.id))) {
            disposeTemporaryClips([clip]);
        }
        if (validPairs.length === 0) return;

        await Promise.all(validRightIds.size > 0
            ? validPairs
                .map(pair => pair.rightClip)
                .filter(clip => clip.type === 'audio')
                .map(clip => audioEngine.prepare(clip))
            : []);

        editorHistory.commit();
        for (const pair of validPairs) {
            pair.original.duration = pair.originalDuration;
            clips.push(pair.rightClip);
            newlyAddedClipIds.add(pair.rightClip.id);
        }
        const primaryPair = validPairs.find(pair => pair.original.id === selectedId);
        selectedIds = new Set(validPairs.map(pair => pair.rightClip.id));
        selectedId = primaryPair?.rightClip.id ?? validPairs[0].rightClip.id;
        updateTimelineDuration();
        syncUI();
        editorHistory.commit();
    } catch (error) {
        disposeTemporaryClips(rightClips);
        throw error;
    }
}

function disposeTemporaryClips(temporaryClips: Clip[]): void {
    for (const clip of temporaryClips) {
        if (clip.src?.startsWith('blob:')) URL.revokeObjectURL(clip.src);
        audioEngine.remove(clip.id);
    }
}

// -------- 選択中のプロパティ更新 --------
function updateSelected(): void {
    const selectedClip = getSelected();
    updateSelectedClip(selectedClip, {
        textInput,
        fontSelect,
        fontSizeSlider,
        colorPicker,
        fontSizeNumber,
        shapeTypeSelect,
        circleSyncInput,
        videoSyncInput,
        videoScaleSlider,
        videoScaleNumber,
        fillColorPicker,
        strokeColorPicker,
        strokeWidthSlider,
        shapeWidthSlider,
        shapeHeightSlider,
        strokeWidthNumber,
        shapeWidthNumber,
        shapeHeightNumber,
        audioVolumeSlider,
        audioVolumeNumber,
        xSlider,
        ySlider,
        zSlider,
        rotationSlider,
        rotationXSlider,
        rotationYSlider,
        xNumber,
        yNumber,
        zNumber,
        rotationNumber,
        rotationXNumber,
        rotationYNumber,
        cameraFovInput,
        cameraFovSlider,
        cameraVerticalAngleNumber,
        cameraVerticalAngleSlider,
        cameraHorizontalAngleNumber,
        cameraHorizontalAngleSlider,
        cameraOrbitDistanceNumber,
        cameraOrbitDistanceSlider,
    }, () => {
        if (selectedClip) {
            if (selectedClip.type === 'fovControl') {
                selectedClip.cameraFov = Math.max(1, Math.min(179, parseFloat(cameraFovInput.value) || 50));
                cameraFovInput.value = String(selectedClip.cameraFov);
                cameraFovSlider.value = cameraFovInput.value;
            } else if (selectedClip.type === 'cameraOrbit') {
                selectedClip.cameraVerticalAngle = parseFloat(cameraVerticalAngleSlider.value) || 0;
                selectedClip.cameraHorizontalAngle = parseFloat(cameraHorizontalAngleSlider.value) || 0;
                selectedClip.cameraOrbitDistance = parseFloat(cameraOrbitDistanceSlider.value) || 0;
                cameraVerticalAngleNumber.value = String(selectedClip.cameraVerticalAngle);
                cameraHorizontalAngleNumber.value = String(selectedClip.cameraHorizontalAngle);
                cameraOrbitDistanceNumber.value = String(selectedClip.cameraOrbitDistance);
            }
            if (selectedClip.type === 'media' && selectedClip.mediaType?.startsWith('video/')) {
                audioEngine.setMediaElementVolume(selectedClip.id, selectedClip.volume ?? 1);
            }
        }
        audioEngine.seek(currentFrame, playbackController.isPlaying);
        drawPreview();
        drawTimeline();
        editorHistory.commit();
    });
}

// -------- 数値入力の共通設定（ループ化） --------
function setupAllNumberInputs(): void {
    setupPropertyNumberInputs({
        inputs: {
            textInput, fontSelect, fontSizeSlider, colorPicker, fontSizeNumber,
            shapeTypeSelect, circleSyncInput, fillColorPicker, strokeColorPicker, strokeWidthSlider,
            videoSyncInput, videoScaleSlider, videoScaleNumber,
            shapeWidthSlider, shapeHeightSlider, strokeWidthNumber, shapeWidthNumber,
            shapeHeightNumber, audioVolumeSlider, audioVolumeNumber, xSlider, ySlider, zSlider,
            rotationSlider, rotationXSlider, rotationYSlider,
            rotationXNumber, rotationYNumber, xNumber, yNumber, zNumber, rotationNumber,
            cameraFovInput, cameraFovSlider,
            cameraVerticalAngleNumber, cameraVerticalAngleSlider,
            cameraHorizontalAngleNumber, cameraHorizontalAngleSlider,
            cameraOrbitDistanceNumber, cameraOrbitDistanceSlider,
        },
        startInput,
        durationInput,
        getSelected,
        getTimelineDuration: () => TIMELINE_DURATION,
        maxTimelineFrames: MAX_TIMELINE_FRAMES,
        preventOverlap: () => CONFIG.preventOverlap,
        isOverlapping,
        resolveOverlap,
        onValueChange: updateSelected,
        onPreviewRender: () => {
            drawPreview();
            editorHistory.commit();
        },
        onTimelineRender: drawTimeline,
        coordStages: SLIDER_STAGES.coord,
        rotationStages: SLIDER_STAGES.rotation,
        sizeStages: SLIDER_STAGES.size,
        strokeStages: SLIDER_STAGES.stroke,
        fontSizeStages: SLIDER_STAGES.fontSize,
        audioVolumeStages: SLIDER_STAGES.audioVolume,
        videoScaleStages: SLIDER_STAGES.videoScale,
    });
}

// -------- パネルリサイズ機能 --------
// -------- 設定UI --------
let settingsCloseTimer: number | undefined;

function openSettings(): void {
    if (settingsCloseTimer !== undefined) {
        window.clearTimeout(settingsCloseTimer);
        settingsCloseTimer = undefined;
    }
    settingsOverlay.classList.remove('closing');
    settingsOverlay.classList.add('active');
}

function closeSettings(): void {
    if (!settingsOverlay.classList.contains('active')) return;

    settingsOverlay.classList.remove('active');
    settingsOverlay.classList.add('closing');
    settingsCloseTimer = window.setTimeout(() => {
        settingsOverlay.classList.remove('closing');
        settingsCloseTimer = undefined;
    }, 260);
}

settingsToggle.addEventListener('click', openSettings);
settingsClose.addEventListener('click', closeSettings);
settingsCloseBtn.addEventListener('click', closeSettings);
settingsOverlay.addEventListener('click', (e) => { if (e.target === settingsOverlay) closeSettings(); });

setupSettingsPanel({
    settingsTabs,
    tabProject,
    tabEditor,
    themeSelect,
    overlapToggle,
    layerCountInput,
    applyLayerCountBtn,
    bgColorPicker,
    resolutionSelect,
    fpsSelect,
    canvas,
}, {
    applyTheme,
    setOverlapPrevention: () => setOverlapPrevention(true),
    setLayerCount,
    setBackgroundColor,
    setResolution: (width, height) => {
        CONFIG.resolution = { width, height };
        canvas.width = width;
        canvas.height = height;
        drawPreview();
        drawTimeline();
        editorHistory.commit();
    },
    setFps: (fps) => {
        CONFIG.fps = fps;
        drawPreview();
        drawTimeline();
        editorHistory.commit();
    },
});

//-------- クリップ追加ボタン --------
// テキスト
const addTextBtn = document.getElementById('addTextBtn') as HTMLButtonElement;
addTextBtn.addEventListener('click', () => {
    addClip('text');
});

// 図形
const addShapeBtn = document.getElementById('addShapeBtn') as HTMLButtonElement;
addShapeBtn.addEventListener('click', () => {
    addClip('shape');
});

const addMediaBtn = document.getElementById('addMediaBtn') as HTMLButtonElement;
addMediaBtn.addEventListener('click', async () => {
    const files = await selectMediaFiles(true);
    if (!files) return;
    try {
        await addMediaFiles(files);
    } catch (error) {
        console.error('Media import error:', error);
        alert('メディアの読み込みに失敗しました。');
    }
});

for (const [buttonId, type] of [
    ['addCameraPositionBtn', 'cameraPosition'],
    ['addCameraOrbitBtn', 'cameraOrbit'],
    ['addRotationControlBtn', 'rotationControl'],
    ['addFovControlBtn', 'fovControl'],
] as const) {
    document.getElementById(buttonId)?.addEventListener('click', () => {
        addClip(type);
        cameraMenu.open = false;
    });
}

// -------- イベント登録 --------
// テキスト入力のリアルタイム更新
textInput.addEventListener('input', updateSelected);

deleteBtn.addEventListener('click', deleteSelected);
playBtn.addEventListener('click', togglePlay);
undoBtn.addEventListener('click', undoEditorState);
redoBtn.addEventListener('click', redoEditorState);

colorPicker.addEventListener('input', updateSelected);

shapeTypeSelect.addEventListener('change', () => {
    updateSelected();
    syncUI();
});
circleSyncInput.addEventListener('change', () => {
    const selected = getSelected();
    if (selected?.type === 'shape' && selected.shapeType === 'circle' && circleSyncInput.checked) {
        const size = Math.min(selected.width ?? 100, selected.height ?? 100);
        shapeWidthSlider.value = String(size);
        shapeWidthNumber.value = String(size);
    }
    updateSelected();
    syncUI();
});
videoSyncInput.addEventListener('change', () => {
    const selected = getSelected();
    if (selected?.type === 'media' && selected.mediaType?.startsWith('video/')) {
        selected.videoSync = videoSyncInput.checked;
        if (selected.videoSync) {
            const baseWidth = selected.intrinsicWidth ?? selected.width ?? 100;
            const baseHeight = selected.intrinsicHeight ?? selected.height ?? 100;
            selected.intrinsicWidth = baseWidth > 0 ? baseWidth : 100;
            selected.intrinsicHeight = baseHeight > 0 ? baseHeight : 100;
            const scale = Math.max(0, Math.min(
                1600,
                (selected.width ?? selected.intrinsicWidth) / selected.intrinsicWidth * 100
            ));
            selected.videoScale = scale;
            videoScaleSlider.value = String(scale);
            videoScaleNumber.value = String(scale);
        }
        updateSelected();
    }
    syncUI();
});
fillColorPicker.addEventListener('input', updateSelected);
strokeColorPicker.addEventListener('input', () => {
    const selected = getSelected();
    if (selected?.type === 'shape') selected.strokeColor = strokeColorPicker.value;
    updateSelected();
});
cameraDisabledInput.addEventListener('change', () => {
    const selected = getSelected();
    if (selected?.type !== 'text' && selected?.type !== 'shape') return;
    selected.cameraDisabled = cameraDisabledInput.checked;
    drawPreview();
    editorHistory.commit();
});
setupPropertySliderDrags({
    xSlider,
    ySlider,
    zSlider,
    rotationSlider,
    rotationXSlider,
    rotationYSlider,
    cameraVerticalAngleSlider,
    cameraHorizontalAngleSlider,
    cameraFovSlider,
    strokeWidthSlider,
    shapeWidthSlider,
    shapeHeightSlider,
    videoScaleSlider,
    videoScaleNumber,
    fontSizeSlider,
    fontSizeNumber,
    audioVolumeSlider,
    cameraOrbitDistanceSlider,
    getSelected,
    setDragging: (key, isDragging) => {
        const wasAnySliderDragging = isDraggingX || isDraggingY || isDraggingZ ||
            isDraggingRotation || isDraggingCameraFov || isDraggingCameraOrbitDistance || isDraggingStroke ||
            isDraggingWidth || isDraggingHeight || isDraggingFontSize || isDraggingAudioVolume ||
            isDraggingVideoScale;
        if (key === 'x') isDraggingX = isDragging;
        if (key === 'y') isDraggingY = isDragging;
        if (key === 'z') isDraggingZ = isDragging;
        if (key === 'rotation') isDraggingRotation = isDragging;
        if (key === 'rotationX' || key === 'rotationY') isDraggingRotation = isDragging;
        if (key === 'cameraFov') isDraggingCameraFov = isDragging;
        if (key === 'cameraVerticalAngle' || key === 'cameraHorizontalAngle') isDraggingRotation = isDragging;
        if (key === 'cameraOrbitDistance') isDraggingCameraOrbitDistance = isDragging;
        if (key === 'stroke') isDraggingStroke = isDragging;
        if (key === 'width') isDraggingWidth = isDragging;
        if (key === 'height') isDraggingHeight = isDragging;
        if (key === 'fontSize') isDraggingFontSize = isDragging;
        if (key === 'audioVolume') isDraggingAudioVolume = isDragging;
        if (key === 'videoScale') isDraggingVideoScale = isDragging;
        const isAnySliderDragging = isDraggingX || isDraggingY || isDraggingZ ||
            isDraggingRotation || isDraggingCameraFov || isDraggingCameraOrbitDistance || isDraggingStroke ||
            isDraggingWidth || isDraggingHeight || isDraggingFontSize || isDraggingAudioVolume ||
            isDraggingVideoScale;
        if (!wasAnySliderDragging && isAnySliderDragging) {
            editorHistory.beginTransaction();
        } else if (wasAnySliderDragging && !isAnySliderDragging) {
            editorHistory.commitTransaction();
        }
    },
    coordStages: SLIDER_STAGES.coord,
    rotationStages: SLIDER_STAGES.rotation,
    strokeStages: SLIDER_STAGES.stroke,
    sizeStages: SLIDER_STAGES.size,
    fontSizeStages: SLIDER_STAGES.fontSize,
    audioVolumeStages: SLIDER_STAGES.audioVolume,
    videoScaleStages: SLIDER_STAGES.videoScale,
    onRender: drawPreview,
});

fontSelect.addEventListener('change', () => {
    updateSelected();

    const selected = getSelected();
    if (!selected) return;

    const selectedId = selected.id;
    const fontFamily = fontSelect.value;
    void (async () => {
        await document.fonts.load(`50px ${fontFamily}`);
        await document.fonts.ready;

        const currentSelected = getSelected();
        if (!currentSelected || currentSelected.id !== selectedId || fontSelect.value !== fontFamily) return;

        sceneRenderer.removeClip(selectedId);
        drawPreview();
        drawTimeline();
    })();
});

setupAllNumberInputs();
setupKeyboardShortcutEvents({
    togglePlay,
    deleteSelected,
    copySelected: copySelectedClips,
    pasteSelected: pasteSelectedClips,
    splitSelected: splitSelectedClips,
    undo: undoEditorState,
    redo: redoEditorState,
    isSettingsOpen: () => settingsOverlay.classList.contains('active'),
    closeSettings,
});
setupLayoutResize({
    horizontalHandle: resizeHandleHorizontal,
    verticalHandle: resizeHandleVertical,
    canvasWrapper,
    propertiesPanel,
    bottomSection,
    minPanelWidth: MIN_PANEL_WIDTH,
    minTimelineHeight: MIN_TIMELINE_HEIGHT,
    onHorizontalResizeEnd: drawPreview,
    onVerticalResize: drawTimeline,
});
setupPreviewDrag();
setupCameraOrbit();

// -------- 設定切り替え用関数 --------
function setOverlapPrevention(_enabled: boolean): void {
    editorHistory.commit();
    CONFIG.preventOverlap = true;
    overlapToggle.checked = true;
    for (const clip of clips) resolveOverlap(clip, clip.id);
    syncUI();
    editorHistory.commit();
}

function setBackgroundColor(color: string): void {
    CONFIG.bgColor = color;
    drawPreview();
    editorHistory.commit();
}


// プロジェクト読み込み
function loadProject(file: File): void {
    readProjectFile(file, (data) => {
        void restoreProject(data);
    }, (err) => {
        console.error('Load error:', err);
        alert('プロジェクトの読み込みに失敗しました。\nファイルが壊れている可能性があります。');
    });
}

async function restoreProject(data: any): Promise<void> {
    try {
        if (data.version !== '1.0') {
            console.warn('Different project version:', data.version);
            if (!confirm(`プロジェクトのバージョンが異なります (${data.version})。\n読み込みを続行しますか？`)) return;
        }

        const loadedClips: Clip[] = Array.isArray(data.clips) ? data.clips : [];
        stopPlayback();
        audioEngine.stop();
        for (const clip of clips) {
            if (clip.src?.startsWith('blob:')) URL.revokeObjectURL(clip.src);
            sceneRenderer.removeClip(clip.id);
            if (clip.type === 'audio' ||
                (clip.type === 'media' && clip.mediaType?.startsWith('video/'))) {
                audioEngine.remove(clip.id);
            }
        }
        const projectFps = data.config?.fps || CONFIG.fps;
        await restoreMediaSources(loadedClips, projectFps);
        await Promise.all(
            loadedClips
                .filter(clip => clip.type === 'audio')
                .map(clip =>
                    audioEngine.prepare(clip).catch(err => {
                        console.error(`Failed to prepare audio clip ${clip.id}:`, err);
                    })
                )
        );
        clips = loadedClips;

        currentProjectName = data.projectName || '無題';
        if (data.config) {
            if (data.config.bgColor) {
                CONFIG.bgColor = data.config.bgColor;
                bgColorPicker.value = CONFIG.bgColor;
            }
            if (data.config.resolution) {
                CONFIG.resolution = data.config.resolution;
                canvas.width = CONFIG.resolution.width;
                canvas.height = CONFIG.resolution.height;
                resolutionSelect.value = `${CONFIG.resolution.width}x${CONFIG.resolution.height}`;
            }
            if (data.config.fps) {
                CONFIG.fps = data.config.fps;
                fpsSelect.value = String(CONFIG.fps);
            }
            if (data.config.layerCount) {
                CONFIG.layerCount = data.config.layerCount;
                currentLayerCount = data.config.layerCount;
                layerCountInput.value = String(CONFIG.layerCount);
            }
        }

        currentFrame = data.currentFrame || 0;
        selectOnly(data.selectedId && loadedClips.some((clip: Clip) => clip.id === data.selectedId)
            ? data.selectedId
            : null);
        if (data.layerCount) currentLayerCount = data.layerCount;
        hiddenLayers = Array.isArray(data.hiddenLayers) ? new Set<number>(data.hiddenLayers) : new Set<number>();
        audioEngine.seek(currentFrame, playbackController.isPlaying);

        setOverlapPrevention(true);
        updateTimelineDuration();
        syncUI();
        drawPreview();
        drawTimeline();
        editorHistory.reset();
        console.log(`Project loaded successfully! (${clips.length} clips)`);
        alert(`プロジェクトを読み込みました！\nクリップ数: ${clips.length}`);
    } catch (err) {
        console.error('Load error:', err);
        alert('プロジェクトの読み込みに失敗しました。\nファイルが壊れている可能性があります。');
    }
}

function undoEditorState(): void {
    void editorHistory.undo().catch(error => {
        console.error('Undo failed:', error);
        alert('元に戻す処理に失敗しました。');
    });
}

function redoEditorState(): void {
    void editorHistory.redo().catch(error => {
        console.error('Redo failed:', error);
        alert('やり直し処理に失敗しました。');
    });
}

async function restoreMediaSources(loadedClips: Clip[], fps: number): Promise<void> {
    const mediaGroups = new Map<string, Clip[]>();
    for (const clip of loadedClips) {
        if (clip.type !== 'media' && clip.type !== 'image' && clip.type !== 'audio') continue;
        clip.src = '';
        if (!clip.mediaId) continue;
        const group = mediaGroups.get(clip.mediaId) || [];
        group.push(clip);
        mediaGroups.set(clip.mediaId, group);
    }

    const missing: Array<{ id: string; clips: Clip[] }> = [];
    for (const [id, groupedClips] of mediaGroups) {
        const record = await getMedia(id);
        if (!record) {
            missing.push({ id, clips: groupedClips });
            continue;
        }
        const mediaType = getMediaMimeType(record);
        const needsVideoMetadata = mediaType.startsWith('video/') &&
            groupedClips.some(clip =>
                clip.intrinsicWidth === undefined ||
                clip.intrinsicHeight === undefined ||
                clip.width === undefined ||
                clip.height === undefined
            );
        const videoMetadata = needsVideoMetadata
            ? await getVideoMetadata(new File([record.blob], record.name, { type: mediaType }))
            : null;
        for (const clip of groupedClips) {
            clip.src = URL.createObjectURL(record.blob);
            clip.mediaName = record.name;
            clip.mediaType = mediaType;
            clip.fileName = record.name;
            if (clip.type === 'media' && mediaType.startsWith('video/')) {
                clip.volume ??= 1;
                clip.videoScale ??= 100;
            }
            if (videoMetadata) {
                clip.intrinsicWidth ??= videoMetadata.width;
                clip.intrinsicHeight ??= videoMetadata.height;
            }
            if (videoMetadata && (clip.width === undefined || clip.height === undefined)) {
                clip.width = videoMetadata.width;
                clip.height = videoMetadata.height;
                clip.duration = Math.max(1, Math.ceil(videoMetadata.duration * fps));
            }
        }
    }

    if (missing.length === 0) return;
    const missingNames = missing.map(item => item.clips[0].fileName || item.clips[0].mediaName || '名前不明').join('\n');
    if (!confirm(`次のメディアが見つかりません。\n${missingNames}\n\nOK: 再選択する / キャンセル: スキップする`)) return;

    for (const item of missing) {
        const files = await selectMediaFiles(false);
        const expectedName = item.clips[0].fileName || item.clips[0].mediaName;
        const file = files?.find(candidate => candidate.name === expectedName);
        if (!file || !isSupportedMediaFile(file)) continue;

        const mediaId = createMediaId();
        const mediaType = getMediaMimeType(file);
        const needsVideoMetadata = mediaType.startsWith('video/') &&
            item.clips.some(clip =>
                clip.intrinsicWidth === undefined ||
                clip.intrinsicHeight === undefined ||
                clip.width === undefined ||
                clip.height === undefined
            );
        const videoMetadata = needsVideoMetadata ? await getVideoMetadata(file) : null;
        await saveMedia({
            id: mediaId,
            name: file.name,
            size: file.size,
            type: mediaType,
            blob: file,
            createdAt: new Date().toISOString(),
        });
        for (const clip of item.clips) {
            clip.mediaId = mediaId;
            clip.mediaName = file.name;
            clip.mediaType = mediaType;
            clip.fileName = file.name;
            clip.src = URL.createObjectURL(file);
            if (clip.type === 'media' && mediaType.startsWith('video/')) {
                clip.volume ??= 1;
                clip.videoScale ??= 100;
            }
            if (videoMetadata) {
                clip.intrinsicWidth ??= videoMetadata.width;
                clip.intrinsicHeight ??= videoMetadata.height;
            }
            if (videoMetadata && (clip.width === undefined || clip.height === undefined)) {
                clip.width = videoMetadata.width;
                clip.height = videoMetadata.height;
                clip.duration = Math.max(1, Math.ceil(videoMetadata.duration * fps));
            }
        }
    }
}

// プロジェクト保存/読み込みのイベント
// モーダル用DOM取得
const saveProjectModal = document.getElementById('saveProjectModal') as HTMLDivElement;
const saveProjectNameInput = document.getElementById('saveProjectNameInput') as HTMLInputElement;
const saveProjectConfirmBtn = document.getElementById('saveProjectConfirmBtn') as HTMLButtonElement;
const saveProjectCancelBtn = document.getElementById('saveProjectCancelBtn') as HTMLButtonElement;

// 実際の保存処理
function executeSaveProject(fileName: string): void {
    try {
        const projectData = {
            version: '1.0',
            projectName: fileName,
            clips: clips.map(clip => {
                const { src, ...savedClip } = clip;
                return savedClip;
            }),
            config: {
                preventOverlap: CONFIG.preventOverlap,
                bgColor: CONFIG.bgColor,
                resolution: CONFIG.resolution,
                fps: CONFIG.fps,
                layerCount: CONFIG.layerCount,
            },
            currentFrame: currentFrame,
            selectedId: selectedId,
            layerCount: currentLayerCount,
            hiddenLayers: Array.from(hiddenLayers),
            timestamp: new Date().toISOString(),
        };

        downloadProjectFile(projectData, fileName);
        console.log(`Project saved successfully! (${fileName}.ajp)`);
    } catch (err) {
        console.error('Save error:', err);
        alert('プロジェクトの保存に失敗しました。');
    }
}

setupProjectPanel({
    modal: saveProjectModal,
    nameInput: saveProjectNameInput,
    confirmButton: saveProjectConfirmBtn,
    cancelButton: saveProjectCancelBtn,
    saveButton: document.getElementById('saveProjectBtn') as HTMLButtonElement,
    loadButton: document.getElementById('loadProjectBtn') as HTMLButtonElement,
    loadInput: document.getElementById('loadProjectInput') as HTMLInputElement,
}, {
    getProjectName: () => currentProjectName,
    setProjectName: (name) => { currentProjectName = name; },
    saveProject: executeSaveProject,
    loadProject,
});

exposeDebugApi({
    currentFrame,
    clips,
    getCurrentFrame: () => currentFrame,
    setCurrentFrame: (frame) => { currentFrame = frame; },
    getTimelineDuration: () => TIMELINE_DURATION,
    drawPreview,
    drawTimeline,
    togglePlay,
    play: startPlayback,
    stop: stopPlayback,
    setOverlapPrevention,
    setBackgroundColor,
    setLayerCount,
    config: CONFIG,
    applyTheme,
    themes: THEMES,
    getFps: () => CONFIG.fps,
});

setupTimelineEvents(timelineContainer, zoomTimeline);

initializeEditor({
    config: CONFIG,
    loadSettings,
    totalTimeDisplay,
    layerCountInput,
    overlapToggle,
    bgColorPicker,
    resolutionSelect,
    fpsSelect,
    bottomSection,
    minTimelineHeight: MIN_TIMELINE_HEIGHT,
    timelineDuration: TIMELINE_DURATION,
    defaultZoom: 1.0,
    setSelectedNone: () => selectOnly(null),
    setCurrentLayerCount: (count) => { currentLayerCount = count; },
    setTimelineZoom: (zoom) => { timelineZoom = zoom; },
    applyTheme,
    formatTime,
    updateZoomDisplay,
    syncUI,
});
setOverlapPrevention(true);

setupCanvasResize(canvas, drawTimeline);