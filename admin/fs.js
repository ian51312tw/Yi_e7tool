// 封裝 File System Access API：選取專案資料夾、記住授權、讀寫 JSON / 圖片檔案。
// 只支援 Chrome / Edge 等 Chromium 瀏覽器，且必須透過 http(s) 開啟（不能雙擊 html 檔案）。

const IDB_NAME = "e7-admin";
const IDB_STORE = "handles";
const IDB_KEY = "projectDir";

function idbOpen() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key) {
  const db = await idbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet(key, value) {
  const db = await idbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// 檢查/請求資料夾的讀寫權限。requestPermission 必須是使用者手動點擊觸發，
// 所以 needsGesture=true 時代表要由按鈕 click handler 呼叫。
async function verifyPermission(handle, needsGesture) {
  const opts = { mode: "readwrite" };
  const current = await handle.queryPermission(opts);
  if (current === "granted") return true;
  if (!needsGesture) return false;
  const requested = await handle.requestPermission(opts);
  return requested === "granted";
}

// 使用者點擊「選擇專案資料夾」時呼叫
async function pickProjectFolder() {
  const handle = await window.showDirectoryPicker({ mode: "readwrite" });
  await handle.getDirectoryHandle("data");
  await handle.getDirectoryHandle("icons");
  await idbSet(IDB_KEY, handle);
  return handle;
}

// 頁面載入時嘗試自動還原上次選過的資料夾
async function restoreProjectFolder() {
  const handle = await idbGet(IDB_KEY);
  if (!handle) return null;
  const granted = await verifyPermission(handle, false);
  return { handle, granted };
}

async function getDirHandle(root, pathParts, { create = false } = {}) {
  let dir = root;
  for (const part of pathParts) {
    dir = await dir.getDirectoryHandle(part, { create });
  }
  return dir;
}

async function getFileHandle(root, path, { create = false } = {}) {
  const parts = path.split("/").filter(Boolean);
  const fileName = parts.pop();
  const dir = await getDirHandle(root, parts, { create });
  return dir.getFileHandle(fileName, { create });
}

async function readJSONFile(root, path) {
  const fh = await getFileHandle(root, path);
  const file = await fh.getFile();
  const text = await file.text();
  return text.trim() ? JSON.parse(text) : [];
}

async function writeJSONFile(root, path, data) {
  const fh = await getFileHandle(root, path, { create: true });
  const writable = await fh.createWritable();
  await writable.write(JSON.stringify(data, null, 2) + "\n");
  await writable.close();
}

async function writeBinaryFile(root, path, fileOrBlob) {
  const fh = await getFileHandle(root, path, { create: true });
  const writable = await fh.createWritable();
  await writable.write(fileOrBlob);
  await writable.close();
}

function extOf(file) {
  const match = /\.[^.]+$/.exec(file.name);
  return match ? match[0].toLowerCase() : "";
}
