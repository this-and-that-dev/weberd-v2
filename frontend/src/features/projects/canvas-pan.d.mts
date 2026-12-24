export declare const PRIMARY_MOUSE_BUTTON: 0;
export declare const MIDDLE_MOUSE_BUTTON: 1;

export type CanvasPanTrigger = "middle" | "tool";

export declare function isCanvasPanBlockedTarget(target: EventTarget | null | undefined): boolean;

export declare function isPointerInsideViewportContent(params: {
  clientX: number;
  clientY: number;
  rect: { left: number; top: number } | null | undefined;
  clientWidth: number;
  clientHeight: number;
}): boolean;

export declare function getCanvasPanTrigger(params: {
  activeTool: string;
  button: number;
  target: EventTarget | null | undefined;
  pointerInsideContent?: boolean;
}): CanvasPanTrigger | null;

export declare function isMiddleMouseCanvasPanEvent(event: {
  button: number;
  target: EventTarget | null | undefined;
}): boolean;

export declare function getNextCanvasPanScrollPosition(params: {
  startX: number;
  startY: number;
  startScrollLeft: number;
  startScrollTop: number;
  clientX: number;
  clientY: number;
}): {
  scrollLeft: number;
  scrollTop: number;
};
