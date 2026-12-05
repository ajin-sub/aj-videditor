import { LiquidGlass } from '@ybouane/liquidglass';

let activeInstance: LiquidGlass | null = null;
let requestId = 0;

export async function setLiquidGlassTheme(enabled: boolean, dark: boolean): Promise<void> {
    const request = ++requestId;
    activeInstance?.destroy();
    activeInstance = null;
    if (!enabled) return;

    const root = document.querySelector<HTMLElement>('.app');
    const header = root?.querySelector<HTMLElement>('header');
    if (!root || !header) {
        throw new Error('LiquidGlass requires the application root and header elements.');
    }

    const instance = await LiquidGlass.init({
        root,
        glassElements: [header],
        defaults: {
            blurAmount: 0.08,
            refraction: 0.42,
            chromAberration: 0.015,
            edgeHighlight: 0.16,
            specular: 0.2,
            fresnel: 0.65,
            distortion: 0.008,
            cornerRadius: 14,
            zRadius: 10,
            opacity: dark ? 0.82 : 0.9,
            saturation: 0.18,
            tintStrength: dark ? 0.12 : 0.04,
            brightness: dark ? -0.035 : 0.035,
            shadowOpacity: 0.18,
            shadowSpread: 8,
            shadowOffsetY: 3,
            floating: false,
            button: false,
            bevelMode: 0,
        },
    });

    if (request !== requestId) {
        instance.destroy();
        return;
    }
    activeInstance = instance;
}
