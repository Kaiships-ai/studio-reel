export interface SafeArea {
    label: string;
    width: number;
    height: number;
    clearBandsTopToBottom: [top: number, bottom: number, left: number, right: number][];
}
export declare const SOCIAL_SAFE_AREAS: {
    tiktok: {
        label: string;
        width: number;
        height: number;
        clearBandsTopToBottom: [number, number, number, number][];
    };
    reels: {
        label: string;
        width: number;
        height: number;
        clearBandsTopToBottom: [number, number, number, number][];
    };
    shorts: {
        label: string;
        width: number;
        height: number;
        clearBandsTopToBottom: [number, number, number, number][];
    };
};
export type SocialSafeArea = keyof typeof SOCIAL_SAFE_AREAS;
export declare const SOCIAL_SAFE_AREA_NAMES: SocialSafeArea[];
export declare const ACTION_SAFE_PERCENT = 90;
export declare const TITLE_SAFE_PERCENT = 80;
export declare const SAFE_BOX_PERCENTS: readonly [90, 80];
export declare function safeBoxInsetPercent(boxPercent: number): number;
