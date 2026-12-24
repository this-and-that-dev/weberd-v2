export const closeProjectShareEventName = "weberd:close-project-share";
export const openProjectShareEventName = "weberd:open-project-share";

export function closeProjectShareLayer() {
  window.dispatchEvent(new Event(closeProjectShareEventName));
}

export function notifyProjectShareLayerOpen() {
  window.dispatchEvent(new Event(openProjectShareEventName));
}
