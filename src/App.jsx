import { useCallback, useEffect, useRef, useState } from "react";
import { Excalidraw, loadFromBlob, serializeAsJSON } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import { message, open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import "./App.css";

const EXCALIDRAW_FILTER = [{ name: "Excalidraw", extensions: ["excalidraw"] }];
const DEFAULT_APP_STATE = { scrollX: 0, scrollY: 0, zoom: { value: 1 } };

// Excalidraw ships its own browser-based Open/Save shortcuts (Ctrl+O, Ctrl+S,
// Ctrl+Shift+S) that stop the event before it reaches us. Disable those actions
// so file I/O always goes through the Tauri handlers below.
const UI_OPTIONS = {
  canvasActions: {
    loadScene: false,
    saveToActiveFile: false,
  },
};

function basename(path) {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1];
}

function blankTabData() {
  return { elements: [], appState: null, files: {}, filePath: null };
}

function App() {
  const excalidrawAPIRef = useRef(null);

  // All tabs share one mounted Excalidraw instance. `tabDataRef` holds each
  // tab's scene (elements/appState/files/filePath); `tabs` state only holds
  // the lightweight metadata the tab bar renders (id + title).
  const tabDataRef = useRef(new Map([[1, blankTabData()]]));
  const tabsRef = useRef([{ id: 1, title: "Untitled-1" }]);
  const [tabs, setTabsState] = useState(tabsRef.current);
  const setTabs = useCallback((next) => {
    tabsRef.current = next;
    setTabsState(next);
  }, []);

  const activeTabIdRef = useRef(1);
  const [activeTabId, setActiveTabIdState] = useState(1);
  const setActiveTabId = useCallback((id) => {
    activeTabIdRef.current = id;
    setActiveTabIdState(id);
  }, []);

  const nextTabIdRef = useRef(2);
  const untitledCounterRef = useRef(2);

  const loadTabIntoCanvas = useCallback((tabId) => {
    const api = excalidrawAPIRef.current;
    const target = tabDataRef.current.get(tabId);
    if (!api || !target) return;

    api.updateScene({
      elements: target.elements,
      appState: target.appState ?? DEFAULT_APP_STATE,
    });
    if (target.files && Object.keys(target.files).length) {
      api.addFiles(Object.values(target.files));
    }
    // Tabs share one canvas/undo stack; clear history at the boundary so
    // undo in one tab can't reach into another tab's edits.
    api.history.clear();
  }, []);

  const snapshotActiveTab = useCallback(() => {
    const api = excalidrawAPIRef.current;
    if (!api) return;
    const id = activeTabIdRef.current;
    const existing = tabDataRef.current.get(id) || blankTabData();
    tabDataRef.current.set(id, {
      ...existing,
      elements: api.getSceneElements(),
      appState: api.getAppState(),
      files: api.getFiles(),
    });
  }, []);

  const setActiveTabTitle = useCallback((id, title) => {
    setTabs(tabsRef.current.map((t) => (t.id === id ? { ...t, title } : t)));
  }, [setTabs]);

  const switchTab = useCallback((id) => {
    if (id === activeTabIdRef.current) return;
    snapshotActiveTab();
    loadTabIntoCanvas(id);
    setActiveTabId(id);
  }, [snapshotActiveTab, loadTabIntoCanvas, setActiveTabId]);

  const newTab = useCallback(() => {
    snapshotActiveTab();
    const id = nextTabIdRef.current++;
    const title = `Untitled-${untitledCounterRef.current++}`;
    tabDataRef.current.set(id, blankTabData());
    setTabs([...tabsRef.current, { id, title }]);

    const api = excalidrawAPIRef.current;
    if (api) api.resetScene({ resetLoadingState: true });
    setActiveTabId(id);
  }, [snapshotActiveTab, setTabs, setActiveTabId]);

  const closeTab = useCallback((id) => {
    const current = tabsRef.current;
    const idx = current.findIndex((t) => t.id === id);
    if (idx === -1) return;

    // Closing the only open tab just resets it in place, mirroring how
    // browsers keep a window open rather than closing to nothing.
    if (current.length === 1) {
      tabDataRef.current.set(id, blankTabData());
      const api = excalidrawAPIRef.current;
      if (api) api.resetScene({ resetLoadingState: true });
      setTabs([{ id, title: `Untitled-${untitledCounterRef.current++}` }]);
      return;
    }

    tabDataRef.current.delete(id);
    const next = current.filter((t) => t.id !== id);

    if (id === activeTabIdRef.current) {
      const neighbor = current[idx + 1] || current[idx - 1];
      loadTabIntoCanvas(neighbor.id);
      activeTabIdRef.current = neighbor.id;
      setActiveTabIdState(neighbor.id);
    }

    setTabs(next);
  }, [loadTabIntoCanvas, setTabs]);

  const handleSave = useCallback(async (forcePrompt = false) => {
    const api = excalidrawAPIRef.current;
    if (!api) return;

    const id = activeTabIdRef.current;
    const data = tabDataRef.current.get(id) || blankTabData();

    const elements = api.getSceneElements();
    const appState = api.getAppState();
    const files = api.getFiles();
    const json = serializeAsJSON(elements, appState, files, "local");

    let path = !forcePrompt ? data.filePath : null;
    if (!path) {
      path = await save({
        defaultPath: data.filePath ?? "untitled.excalidraw",
        filters: EXCALIDRAW_FILTER,
      });
    }
    if (!path) return;

    try {
      await writeTextFile(path, json);
    } catch (error) {
      console.error("Failed to save file:", error);
      await message(`Could not save "${basename(path)}":\n${error?.message ?? error}`, {
        title: "Save failed",
        kind: "error",
      });
      return;
    }

    tabDataRef.current.set(id, { ...data, elements, appState, files, filePath: path });
    setActiveTabTitle(id, basename(path));
  }, [setActiveTabTitle]);

  const handleOpen = useCallback(async () => {
    const api = excalidrawAPIRef.current;
    if (!api) return;

    const path = await open({ multiple: false, filters: EXCALIDRAW_FILTER });
    if (!path) return;

    const content = await readTextFile(path);
    const blob = new Blob([content], { type: "application/json" });
    const restored = await loadFromBlob(blob, api.getAppState(), null);

    api.updateScene({ elements: restored.elements, appState: restored.appState });
    if (restored.files) api.addFiles(Object.values(restored.files));
    api.history.clear();

    const id = activeTabIdRef.current;
    tabDataRef.current.set(id, {
      elements: restored.elements,
      appState: restored.appState,
      files: restored.files || {},
      filePath: path,
    });
    setActiveTabTitle(id, basename(path));
  }, [setActiveTabTitle]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();

      let handler;
      if (key === "s") {
        handler = () => handleSave(event.shiftKey);
      } else if (key === "o") {
        handler = handleOpen;
      } else if (key === "t") {
        handler = newTab;
      } else if (key === "w") {
        handler = () => closeTab(activeTabIdRef.current);
      } else {
        return;
      }

      // Capture phase: `window` is the first node in the capture path, so this
      // runs before Excalidraw's own keyboard handling can swallow the combo.
      event.preventDefault();
      event.stopImmediatePropagation();
      handler();
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [handleSave, handleOpen, newTab, closeTab]);

  return (
    <main className="app">
      <div className="tab-bar">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            className={`tab${tab.id === activeTabId ? " active" : ""}`}
            onClick={() => switchTab(tab.id)}
            title={tab.title}
          >
            <span className="tab-title">{tab.title}</span>
            <button
              type="button"
              className="tab-close"
              aria-label={`Close ${tab.title}`}
              onClick={(event) => {
                event.stopPropagation();
                closeTab(tab.id);
              }}
            >
              ×
            </button>
          </div>
        ))}
        <button type="button" className="tab-new" aria-label="New tab" onClick={() => newTab()}>
          +
        </button>
        <div className="tab-actions">
          <button type="button" className="tab-action" onClick={() => handleOpen()}>
            Open
          </button>
          <button type="button" className="tab-action" onClick={() => handleSave(false)}>
            Save
          </button>
        </div>
      </div>
      <div className="canvas-wrap">
        <Excalidraw
          excalidrawAPI={(api) => (excalidrawAPIRef.current = api)}
          UIOptions={UI_OPTIONS}
        />
      </div>
    </main>
  );
}

export default App;
