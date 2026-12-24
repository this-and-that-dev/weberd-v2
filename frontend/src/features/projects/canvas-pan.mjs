// 브라우저 표준 MouseEvent/PointerEvent 버튼 코드
export const PRIMARY_MOUSE_BUTTON = 0;
export const MIDDLE_MOUSE_BUTTON = 1;

// 모달·입력 폼 위에서의 휠 클릭이 캔버스 화면 이동으로 가로채이지 않도록 차단하는 선택자
const CANVAS_PAN_BLOCKED_SELECTOR = '[role="dialog"], form, input, textarea, select, [contenteditable="true"]';

/**
 * 캔버스 패닝을 시작하면 안 되는 입력/모달 영역인지 확인한다.
 * 텍스트 수정 폼이나 관계 생성 다이얼로그 내부 조작이 캔버스 이동과 충돌하지 않도록 분리한다.
 */
export function isCanvasPanBlockedTarget(target) {
  if (!target || typeof target !== "object") {
    return false;
  }

  if (target.isContentEditable === true) {
    return true;
  }

  if (typeof target.closest === "function") {
    return Boolean(target.closest(CANVAS_PAN_BLOCKED_SELECTOR));
  }

  const tagName = typeof target.tagName === "string" ? target.tagName.toLowerCase() : "";
  return tagName === "input" || tagName === "textarea" || tagName === "select" || tagName === "form";
}

/**
 * 포인터 좌표가 스크롤바 트랙이 아닌 실제 캔버스 뷰포트 콘텐츠 영역 내부인지 확인한다.
 * 스크롤바를 조작할 때 의도치 않게 캔버스 패닝이 함께 시작되는 문제를 막기 위해 사용한다.
 */
export function isPointerInsideViewportContent({ clientX, clientY, rect, clientWidth, clientHeight }) {
  if (
    !rect
    || !Number.isFinite(clientX)
    || !Number.isFinite(clientY)
    || !Number.isFinite(clientWidth)
    || !Number.isFinite(clientHeight)
    || clientWidth <= 0
    || clientHeight <= 0
  ) {
    return true;
  }

  const offsetX = clientX - rect.left;
  const offsetY = clientY - rect.top;

  return offsetX >= 0 && offsetX < clientWidth && offsetY >= 0 && offsetY < clientHeight;
}

/**
 * 현재 포인터 입력이 캔버스 화면 이동(패닝)을 시작해야 하는지 판별한다.
 * - 마우스 휠 클릭(가운데 버튼): 현재 도구 모드와 무관하게 즉시 패닝을 시작한다.
 * - 캔버스 이동 도구 모드: 좌클릭(기본 버튼)일 때만 패닝을 시작해 우클릭 메뉴 등과 충돌하지 않게 한다.
 */
export function getCanvasPanTrigger({ activeTool, button, target, pointerInsideContent = true }) {
  if (!pointerInsideContent || isCanvasPanBlockedTarget(target)) {
    return null;
  }

  if (button === MIDDLE_MOUSE_BUTTON) {
    return "middle";
  }

  if (activeTool === "pan" && button === PRIMARY_MOUSE_BUTTON) {
    return "tool";
  }

  return null;
}

/**
 * 브라우저 기본 가운데 클릭 자동 스크롤(autoscroll)이나 auxclick 동작을 막아야 하는 이벤트인지 판별한다.
 */
export function isMiddleMouseCanvasPanEvent(event) {
  if (!event || event.button !== MIDDLE_MOUSE_BUTTON) {
    return false;
  }

  return !isCanvasPanBlockedTarget(event.target);
}

/**
 * 드래그 시작 지점과 현재 포인터 좌표를 바탕으로 다음 캔버스 스크롤 위치를 계산한다.
 * 음수 좌표나 비정상 수치로 인해 스크롤 상태가 깨지지 않도록 0 이상으로 보정한다.
 */
export function getNextCanvasPanScrollPosition({
  startX,
  startY,
  startScrollLeft,
  startScrollTop,
  clientX,
  clientY,
}) {
  const deltaX = Number.isFinite(clientX - startX) ? clientX - startX : 0;
  const deltaY = Number.isFinite(clientY - startY) ? clientY - startY : 0;

  return {
    scrollLeft: Math.max(0, (Number.isFinite(startScrollLeft) ? startScrollLeft : 0) - deltaX),
    scrollTop: Math.max(0, (Number.isFinite(startScrollTop) ? startScrollTop : 0) - deltaY),
  };
}
