/**
 * Test-only DOM for rendering real renderer components under node:test.
 *
 * - A jsdom window is installed as the global browser environment (with the few APIs jsdom lacks:
 *   ResizeObserver, matchMedia, <dialog>.showModal, scrollIntoView).
 * - Stylesheet imports are stubbed, so components that import CSS can be loaded in Node.
 * - `fakeBridge` is a MOCK of the desktop bridge (`window.workbench`): every method resolves with a
 *   neutral value unless the test overrides it, and every call is recorded. No native code, file,
 *   network or platform account is touched.
 *
 * Import this module before importing any renderer module: `api.ts` reads `window.workbench` once.
 */
import { register } from "node:module";
import { JSDOM } from "jsdom";
import { act } from "react";
import type { WorkbenchAPI } from "../../src/shared/contracts";

register("./ignore-css.mjs", import.meta.url);

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/",
  pretendToBeVisual: true,
});
const w = dom.window as unknown as Window & typeof globalThis;

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Object.assign(w, {
  ResizeObserver: ResizeObserverStub,
  matchMedia: (query: string) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  }),
});
const dialog = w.HTMLDialogElement.prototype as HTMLDialogElement;
dialog.showModal ??= function (this: HTMLDialogElement) {
  this.setAttribute("open", "");
};
dialog.close ??= function (this: HTMLDialogElement) {
  this.removeAttribute("open");
};
w.Element.prototype.scrollIntoView ??= () => {};

for (const key of [
  "window", "document", "navigator", "localStorage", "getComputedStyle", "requestAnimationFrame",
  "cancelAnimationFrame", "ResizeObserver", "matchMedia", "DOMParser", "MutationObserver",
  "Node", "Element", "HTMLElement", "HTMLDialogElement", "HTMLInputElement", "HTMLTextAreaElement",
  "HTMLButtonElement", "HTMLDetailsElement", "Event", "KeyboardEvent", "MouseEvent", "FocusEvent",
  "InputEvent", "CustomEvent",
] as const) {
  Object.defineProperty(globalThis, key, {
    configurable: true,
    writable: true,
    value: key === "window" ? w : (w as unknown as Record<string, unknown>)[key],
  });
}
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Closes the window (and its timers) so the test process can exit; call from `after`. */
export function closeDom() {
  dom.window.close();
}

export type Calls = Record<string, unknown[][]>;

/** MOCK desktop bridge. Unlisted methods resolve with null; `on*` subscriptions do nothing. */
export function fakeBridge(overrides: Partial<Record<keyof WorkbenchAPI, (...args: never[]) => unknown>>) {
  const calls: Calls = {};
  const bridge = new Proxy({} as WorkbenchAPI, {
    get(_target, name: string) {
      return (...args: unknown[]) => {
        (calls[name] ??= []).push(args);
        const override = (overrides as Record<string, (...a: unknown[]) => unknown>)[name];
        if (override) return override(...args);
        if (name.startsWith("on")) return () => {};
        return Promise.resolve(null);
      };
    },
  });
  return { bridge, calls };
}

/** Installs the MOCK bridge; call before the first import of `src/renderer/api.ts`. */
export function installBridge(bridge: WorkbenchAPI) {
  (w as unknown as { workbench: WorkbenchAPI }).workbench = bridge;
}

/** Lets pending promises, effects and timers of the rendered tree run. */
export async function settle(rounds = 8) {
  for (let i = 0; i < rounds; i++)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
}

export const text = () => document.body.textContent ?? "";

export function button(label: string, root: ParentNode = document) {
  const found = [...root.querySelectorAll("button")].find((item) =>
    (item.textContent ?? "").includes(label),
  );
  if (!found) throw new Error(`No button containing “${label}”. Page text: ${text().slice(0, 400)}`);
  return found;
}

export async function click(element: HTMLElement) {
  await act(async () => {
    element.click();
  });
  await settle();
}

/** Types into a controlled input/textarea the way React observes it. */
export async function type(element: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = Object.getPrototypeOf(element) as object;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  await act(async () => {
    setter?.call(element, value);
    element.dispatchEvent(new w.Event("input", { bubbles: true }));
  });
  await settle();
}
