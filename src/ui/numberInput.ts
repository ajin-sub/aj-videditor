export function getSliderMax(value: number, stages: number[]): number {
    const abs = Math.abs(value);
    for (const stage of stages) {
        if (abs < stage) return stage;
    }
    return stages[stages.length - 1];
}

export function updateSliderRange(
    slider: HTMLInputElement,
    value: number,
    stages: number[],
    isDragging: boolean
): void {
    if (isDragging) return;
    const max = getSliderMax(value, stages);
    slider.min = String(-max);
    slider.max = String(max);
}

export function updateSliderRangePositive(
    slider: HTMLInputElement,
    value: number,
    stages: number[],
    isDragging: boolean
): void {
    if (isDragging) return;
    const max = getSliderMax(value, stages);
    slider.min = '0';
    slider.max = String(max);
}

interface NumberInputConfig {
    min: number;
    max: number;
    default: number;
    updateSliderRangeFn?: (value: number) => void;
    onCommit: (value: number) => void;
    onSliderInput?: () => void;
}

export function setupNumberInput(
    input: HTMLInputElement,
    slider: HTMLInputElement,
    config: NumberInputConfig
): void {
    input.type = 'text';
    input.inputMode = 'decimal';
    input.autocomplete = 'off';
    input.min = String(config.min);
    input.max = String(config.max);
    input.classList.add('numeric-input');
    input.addEventListener('click', () => input.select());
    input.addEventListener('focus', () => input.select());

    let committingFromEnter = false;
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            committingFromEnter = true;
            commitNumberInput(input, slider, config);
            window.setTimeout(() => { committingFromEnter = false; }, 0);
        }
    });

    input.addEventListener('change', () => {
        if (committingFromEnter) {
            committingFromEnter = false;
            return;
        }
        commitNumberInput(input, slider, config);
    });

    if (slider !== input) {
        slider.addEventListener('input', () => {
            input.value = slider.value;
            config.onSliderInput?.();
        });
    }
}

function commitNumberInput(
    input: HTMLInputElement,
    slider: HTMLInputElement,
    config: NumberInputConfig
): void {
    let val = parseFloat(input.value);

    if (isNaN(val) || input.value.trim() === '') {
        val = config.default;
    }

    val = Math.max(config.min, Math.min(config.max, val));

    config.updateSliderRangeFn?.(val);
    slider.value = String(val);
    input.value = String(val);

    config.onCommit(val);
    input.blur();
}

export function setupSliderDrag(
    slider: HTMLInputElement,
    onStart: () => void,
    onEnd: () => void
): void {
    let isDragging = false;
    const start = () => {
        if (isDragging) return;
        isDragging = true;
        onStart();
    };
    const end = () => {
        if (!isDragging) return;
        isDragging = false;
        onEnd();
    };

    slider.addEventListener('mousedown', start);
    document.addEventListener('mouseup', end);
    document.addEventListener('mouseleave', end);
    slider.addEventListener('touchstart', start);
    document.addEventListener('touchend', end);
    document.addEventListener('touchcancel', end);
}