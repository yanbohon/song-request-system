import "./style.css";

import {
  PRIORITY_LABELS,
  PRIORITY_ORDER,
  SCORE_TYPES,
  STATUS_LABELS,
  addSong,
  completeSong,
  getPriorityCounts,
  getState,
  moveSong,
  replaceState,
  setScoreBreakdown,
  setCurrentSong,
  subscribe
} from "./state/store.js";

const app = document.querySelector("#app");
const dragState = {
  songId: null,
  sourceIndex: null,
  priority: null
};

const PRIORITY_COLORS = {
  vip: "#A40F2B",
  pinned: "#E9153C",
  super: "#F87102",
  insert: "#EA9D00",
  regular: "#016FE6"
};

const SCORE_DETAIL_ORDER = ["bang", "dian", "good", "normal", "meh"];
const SCORE_DETAIL_HEADERS = {
  bang: { label: "夯", delta: "+4" },
  dian: { label: "典", delta: "+3" },
  good: { label: "好听", delta: "+2" },
  normal: { label: "一般", delta: "+1" },
  meh: { label: "捞", delta: "+0" }
};

subscribe(render);
render();

function render() {
  const state = getState();
  const priorityCounts = getPriorityCounts();
  const indexMap = state.queue.reduce((acc, song, idx) => {
    acc[song.id] = idx;
    return acc;
  }, {});
  const sortedQueue = sortQueue(state.queue);

  app.innerHTML = `
    <div class="mx-auto flex max-w-8xl flex-col gap-6 p-6">
      ${renderHeader()}
      <div class="grid grid-cols-12 gap-6">
        <section class="col-span-12 lg:col-span-7">
          ${renderQueueToolbar(priorityCounts)}
          ${renderQueueList(sortedQueue, indexMap, state.currentSongId)}
        </section>
        <section class="col-span-12 space-y-6 lg:col-span-5">
          ${renderCurrentCard(state)}
          ${renderHistory(state.history)}
        </section>
      </div>
    </div>
  `;

  bindEvents();

}

function renderHeader() {
  return `
    <header class="flex flex-col gap-4 rounded-2xl bg-slate-800/60 p-6 backdrop-blur-md lg:flex-row lg:items-end lg:justify-between">
      <div>
        <h1 class="text-3xl font-semibold text-white">点歌直播间工具</h1>
        <p class="mt-2 max-w-2xl text-sm text-slate-300">
          管理直播点歌队列、优先级、评分与播放状态，保持直播节奏丝滑顺畅。
        </p>
      </div>
      <div class="flex flex-wrap gap-3">
        <button type="button" id="export-data" class="rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-slate-900 hover:bg-sky-400">
          导出数据
        </button>
        <label class="inline-flex cursor-pointer items-center gap-3 rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-200 hover:border-slate-400">
          导入
          <input type="file" id="import-data" class="hidden" accept="application/json" />
        </label>
      </div>
    </header>
  `;
}

function renderQueueToolbar(priorityCounts) {
  return `
    <div class="rounded-2xl bg-slate-800/60 p-6 backdrop-blur-md">
      <form id="song-form" class="grid grid-cols-1 gap-4 md:grid-cols-6 md:items-end">
        <div class="flex flex-col gap-2">
          <label for="song-user" class="text-xs uppercase tracking-wide text-slate-400">点歌人</label>
          <input id="song-user" name="user" type="text" required class="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/40" placeholder="观众昵称" />
        </div>
        <div class="flex flex-col gap-2 md:col-span-2">
          <label for="song-title" class="text-xs uppercase tracking-wide text-slate-400">歌曲/视频</label>
          <input id="song-title" name="title" type="text" required class="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/40" placeholder="歌名或 BV 号" />
        </div>
        <div class="flex flex-col gap-2">
          <label for="song-bv" class="text-xs uppercase tracking-wide text-slate-400">BV/链接</label>
          <input id="song-bv" name="bv" type="text" class="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/40" placeholder="BV1xxxx 或链接" />
        </div>
        <div class="flex flex-col gap-2">
          <label for="song-priority" class="text-xs uppercase tracking-wide text-slate-400">优先级</label>
          <select id="song-priority" name="priority" class="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white focus:border-sky-400 focus:ring-2 focus:ring-sky-400/40">
            ${PRIORITY_ORDER.map(
              (priority) => `<option value="${priority}">${PRIORITY_LABELS[priority]}</option>`
            ).join("")}
          </select>
        </div>
        <div class="flex flex-col gap-2">
          <label for="song-style" class="text-xs uppercase tracking-wide text-slate-400">风格标签</label>
          <input id="song-style" name="styles" type="text" class="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/40" placeholder="民谣, 摇滚" />
        </div>
        <div class="flex flex-col gap-3 md:col-span-6 md:flex-row md:items-center md:justify-between">
          <button type="submit" class="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-900 transition hover:bg-sky-400 md:w-auto">
            <span>添加到队列</span>
          </button>
          <div class="flex w-full flex-col gap-3 md:w-auto md:flex-row md:justify-end">
            <button type="button" id="control-start" class="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400 px-4 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-400/10 md:w-auto">
              开始播放
            </button>
            <button type="button" id="control-next" class="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400 px-4 py-2 text-sm font-semibold text-amber-200 transition hover:bg-amber-400/10 md:w-auto">
              下一首
            </button>
          </div>
        </div>
      </form>
      <div class="mt-6 flex flex-wrap items-center gap-3 text-sm text-slate-300">
        ${PRIORITY_ORDER.map(
          (priority) => `
            <span class="inline-flex items-center gap-2 rounded-full bg-slate-900/80 px-4 py-1">
              <span class="h-2.5 w-2.5 rounded-full ${priorityColor(priority)}"></span>
              ${PRIORITY_LABELS[priority]}：<strong class="font-semibold text-white">${priorityCounts[priority] ?? 0}</strong>
            </span>
          `
        ).join("")}
      </div>
    </div>
  `;
}

function renderQueueList(queue, indexMap, currentSongId) {
  if (!queue.length) {
    return `
      <div class="mt-6 rounded-2xl border border-dashed border-slate-700 p-12 text-center text-slate-400">
        当前队列为空，快添加一首歌吧！
      </div>
    `;
  }

  return `
    <div class="mt-6 overflow-hidden rounded-2xl bg-slate-800/60 backdrop-blur-md">
      <table class="min-w-full divide-y divide-slate-700 text-left text-sm">
        <thead class="bg-slate-900/60 text-xs uppercase tracking-wider text-slate-400">
          <tr>
            <th class="px-4 py-3">序号</th>
            <th class="px-4 py-3">点歌人</th>
            <th class="px-4 py-3">歌曲</th>
            ${SCORE_DETAIL_ORDER.map((key) => {
              const header = SCORE_DETAIL_HEADERS[key];
              return `
                <th class="px-0 py-3 text-center leading-tight">
                  <span class="block">${header.label}</span>
                  <span class="block text-xs text-slate-400">${header.delta}</span>
                </th>
              `;
            }).join("")}
            <th class="px-4 py-3">综合分</th>
            <th class="px-4 py-3">标签</th>
            <th class="px-4 py-3">歌单</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-700/50">
          ${queue
            .map((song, index) => renderQueueRow(song, index, song.id === currentSongId, indexMap))
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderQueueRow(song, index, isCurrent, indexMap) {
  const totalScore = song.scores.totalScore;
  const totalVotes = song.scores.votes;
  const rawIndex = indexMap[song.id] ?? index;
  const priorityName = PRIORITY_LABELS[song.priority] ?? song.priority;
  const rowStyle = priorityRowStyle(song.priority, song.status, isCurrent);
  const scoreDetailCells = SCORE_DETAIL_ORDER.map((key) => {
    const count = song.scores.breakdown?.[key] ?? 0;
    return `<td class="px-4 py-2 text-center text-white/90 text-sm">${count}</td>`;
  }).join("");
  const stylesContent = song.styles?.length
    ? `<div class="flex flex-wrap gap-1 text-[11px] text-white/90">
        ${song.styles.map((style) => `<span class="inline-flex items-center gap-2 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/90">${style}</span>`).join("")}
      </div>`
    : `<span class="text-xs text-white/60">—</span>`;
  return `
    <tr draggable="true" data-song-id="${song.id}" data-priority="${song.priority}" data-queue-index="${rawIndex}" class="priority-row ${isCurrent ? "ring-1 ring-white/20" : ""}" style="${rowStyle}">
      <td class="px-4 py-2 text-white/90">
        <span class="flex items-center gap-2">
          <span class="drag-handle" data-drag-handle aria-hidden="true"></span>
          <span class="text-sm font-medium">#${index + 1}</span>
        </span>
      </td>
      <td class="px-4 py-2 text-white/90 text-sm">${song.user}</td>
      <td class="px-4 py-2 text-white">
        <div class="max-w-[12rem] overflow-x-auto">
          <div class="text-sm font-semibold leading-tight whitespace-nowrap">${song.title}</div>
          ${song.bv ? `<div class="text-xs text-white/70 leading-tight whitespace-nowrap">${song.bv}</div>` : ""}
        </div>
      </td>
      ${scoreDetailCells}
      <td class="px-4 py-2 text-white/90 text-sm">
        <div class="font-semibold">${totalScore}</div>
        <div class="text-xs text-white/75">${totalVotes} 票</div>
      </td>
      <td class="px-4 py-2 text-white/90">
        ${stylesContent}
      </td>
      <td class="px-4 py-2 text-white/90">
        <span class="inline-flex items-center gap-2 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/90">
          <span class="h-2 w-2 rounded-full ${priorityColor(song.priority)}"></span>
          <span>${priorityName}</span>
        </span>
      </td>
    </tr>
  `;
}

function renderCurrentCard(state) {
  const currentSong = state.queue.find((song) => song.id === state.currentSongId);

  if (!currentSong) {
    return `
      <div class="rounded-2xl border border-dashed border-slate-700 p-10 text-center text-slate-400">
        当前没有正在播放的歌曲。
      </div>
    `;
  }

  const status = STATUS_LABELS[currentSong.status];
  const totalScore = currentSong.scores.totalScore;
  const votes = currentSong.scores.votes;

  return `
    <div class="rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 p-6">
      <div class="flex items-start justify-between gap-4">
        <div>
          <h2 class="text-sm uppercase tracking-wide text-slate-400">当前播放</h2>
          <p class="mt-2 text-2xl font-semibold text-white">${currentSong.title}</p>
          <p class="mt-1 text-sm text-slate-300">点歌人：${currentSong.user}</p>
        </div>
        <div class="rounded-full bg-slate-900/80 px-4 py-1 text-sm text-slate-300">
          ${status.icon} ${status.text}
        </div>
      </div>
      <dl class="mt-6 grid grid-cols-2 gap-4 text-sm text-slate-300">
        <div class="rounded-xl bg-slate-900/70 p-4">
          <dt class="text-xs uppercase tracking-wide text-slate-500">累计得分</dt>
          <dd class="mt-2 text-3xl font-semibold text-white">${totalScore}</dd>
        </div>
        <div class="rounded-xl bg-slate-900/70 p-4">
          <dt class="text-xs uppercase tracking-wide text-slate-500">投票数</dt>
          <dd class="mt-2 text-3xl font-semibold text-white">${votes}</dd>
        </div>
      </dl>
      ${renderScorePanel(currentSong)}
    </div>
  `;
}

function renderScorePanel(currentSong) {
  return `
    <div class="mt-6 grid grid-cols-2 gap-3 text-sm md:grid-cols-5">
      ${Object.entries(SCORE_TYPES)
        .map(
          ([key, info]) => `
            <label class="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-slate-200">
              <span class="flex items-center justify-between text-xs uppercase tracking-wide text-slate-400">
                <span>${info.label}</span>
                <span class="font-semibold text-white/80">+${info.weight}</span>
              </span>
              <div class="flex flex-col gap-2">
                <input
                  data-score-input
                  data-score-type="${key}"
                  type="number"
                  min="0"
                  value="${currentSong.scores.breakdown[key] ?? 0}"
                  class="w-full rounded-lg border border-slate-600 bg-slate-900/70 px-2 py-1 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
                <div class="flex gap-1">
                  <button
                    type="button"
                    data-score-delta="1"
                    data-score-type="${key}"
                    class="rounded-md border border-slate-600 bg-slate-800/80 px-2 py-1 text-xs text-slate-200 hover:border-slate-400 hover:text-white"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    data-score-delta="-1"
                    data-score-type="${key}"
                    class="rounded-md border border-slate-600 bg-slate-800/80 px-2 py-1 text-xs text-slate-200 hover-border-slate-400 hover:text-white"
                  >
                    -1
                  </button>
                </div>
              </div>
            </label>
          `
        )
        .join("")}
    </div>
  `;
}

function renderHistory(history) {
  if (!history.length) {
    return `
      <div class="rounded-2xl border border-dashed border-slate-700 p-6 text-center text-slate-400">
        暂无历史记录
      </div>
    `;
  }
  const recent = history.slice(0, 5);
  return `
    <div class="rounded-2xl bg-slate-800/60 p-5 backdrop-blur-md">
      <div class="flex items-center justify-between text-sm">
        <h3 class="font-semibold text-white">最近播放</h3>
        <span class="text-xs text-slate-400">共 ${history.length} 首</span>
      </div>
      <ul class="mt-4 space-y-3 text-sm text-slate-300">
        ${recent
          .map(
            (song) => `
              <li class="flex items-center justify-between gap-3 rounded-xl bg-slate-900/60 px-3 py-2">
                <div class="min-w-0">
                  <p class="truncate font-medium text-white">${song.title}</p>
                  <p class="truncate text-xs text-slate-400">点歌人：${song.user}</p>
                </div>
                <div class="text-right text-xs text-slate-400">
                  <div>${formatTime(song.completedAt)}</div>
                  <div>综合分 ${song.scores.totalScore}</div>
                </div>
              </li>
            `
          )
          .join("")}
      </ul>
    </div>
  `;
}

function bindEvents() {
  const form = document.querySelector("#song-form");
  if (form) {
    form.addEventListener("submit", onAddSong);
  }

  const exportButton = document.querySelector("#export-data");
  if (exportButton) {
    exportButton.addEventListener("click", onExportData);
  }

  const importInput = document.querySelector("#import-data");
  if (importInput) {
    importInput.addEventListener("change", onImportData);
  }

  document.querySelectorAll("[data-score-input]").forEach((input) => {
    ["change", "blur"].forEach((eventName) => {
      input.addEventListener(eventName, onScoreInputChange);
    });
  });

  document.querySelectorAll("[data-score-delta]").forEach((button) => {
    button.addEventListener("click", onScoreDeltaClick);
  });

  const startButton = document.querySelector("#control-start");
  if (startButton) {
    startButton.addEventListener("click", onStartPlayback);
  }

  const nextButton = document.querySelector("#control-next");
  if (nextButton) {
    nextButton.addEventListener("click", onPlayNext);
  }

  initDragAndDrop();
}

function initDragAndDrop() {
  const rows = document.querySelectorAll("tbody tr[data-song-id]");
  rows.forEach((row) => {
    row.addEventListener("dragstart", onRowDragStart);
    row.addEventListener("dragenter", onRowDragEnter);
    row.addEventListener("dragover", onRowDragEnter);
    row.addEventListener("dragleave", onRowDragLeave);
    row.addEventListener("drop", onRowDrop);
    row.addEventListener("dragend", onRowDragEnd);
  });
}

function onRowDragStart(event) {
  const row = event.currentTarget;
  if (!event.target.closest("[data-drag-handle]")) {
    event.preventDefault();
    return;
  }
  dragState.songId = row.dataset.songId;
  const rawIndex = Number(row.dataset.queueIndex);
  dragState.sourceIndex = Number.isFinite(rawIndex) ? rawIndex : 0;
  dragState.priority = row.dataset.priority;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", dragState.songId ?? "");
  }
  row.dataset.dragging = "true";
}

function onRowDragEnter(event) {
  const row = event.currentTarget;
  delete row.dataset.dropTarget;
  delete row.dataset.dropPosition;
  if (!dragState.songId || row.dataset.songId === dragState.songId) {
    return;
  }

  if (row.dataset.priority !== dragState.priority) {
    row.dataset.dropTarget = "invalid";
    return;
  }

  event.preventDefault();
  const rect = row.getBoundingClientRect();
  const shouldPlaceAfter = event.clientY > rect.top + rect.height / 2;
  row.dataset.dropTarget = shouldPlaceAfter ? "after" : "before";
  row.dataset.dropPosition = shouldPlaceAfter ? "after" : "before";
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = "move";
  }
}

function onRowDragLeave(event) {
  const row = event.currentTarget;
  delete row.dataset.dropTarget;
  delete row.dataset.dropPosition;
}

function onRowDrop(event) {
  event.preventDefault();
  const row = event.currentTarget;
  const targetPriority = row.dataset.priority;
  const targetSongId = row.dataset.songId;
  const sourceId = dragState.songId;
  if (!sourceId || !targetSongId || targetSongId === sourceId) {
    clearDragState(row);
    return;
  }

  if (targetPriority !== dragState.priority) {
    clearDragState(row);
    return;
  }

  const rect = row.getBoundingClientRect();
  const shouldPlaceAfter = event.clientY > rect.top + rect.height / 2;
  const targetIndexRaw = Number(row.dataset.queueIndex);
  let insertIndex = Number.isFinite(targetIndexRaw) ? targetIndexRaw : dragState.sourceIndex;
  if (shouldPlaceAfter) {
    insertIndex += 1;
  }
  if (dragState.sourceIndex < insertIndex) {
    insertIndex -= 1;
  }
  if (insertIndex < 0) {
    insertIndex = 0;
  }

  moveSong(sourceId, insertIndex);
  clearDragState(row);
}

function onRowDragEnd(event) {
  const row = event.currentTarget;
  clearDragState(row);
}

function clearDragState(row) {
  dragState.songId = null;
  dragState.sourceIndex = null;
  dragState.priority = null;
  if (row) {
    delete row.dataset.dragging;
    delete row.dataset.dropTarget;
    delete row.dataset.dropPosition;
  }
  document
    .querySelectorAll("tbody tr[data-song-id]")
    .forEach((item) => {
      delete item.dataset.dropTarget;
      delete item.dataset.dropPosition;
      delete item.dataset.dragging;
    });
}

function onAddSong(event) {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  const user = String(formData.get("user") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const bv = String(formData.get("bv") ?? "").trim();
  const priority = String(formData.get("priority") ?? "regular");
  const stylesInput = String(formData.get("styles") ?? "");

  if (!user || !title) {
    return;
  }

  const styles = stylesInput
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);

  addSong({
    user,
    title,
    bv,
    priority,
    styles
  });

  event.currentTarget.reset();
}

function onExportData() {
  const state = getState();
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    state
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  anchor.href = url;
  anchor.download = `karaoke-state-${timestamp}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

async function onImportData(event) {
  const input = event.currentTarget;
  const file = input.files?.[0];
  if (!file) {
    return;
  }
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const payload = parsed?.state ?? parsed;
    replaceState(payload);
  } catch (error) {
    console.warn("[import] Failed to restore data", error);
    window.alert("导入失败，请检查文件内容是否有效。");
  } finally {
    input.value = "";
  }
}

function onStartPlayback() {
  const state = getState();
  if (!state.queue.length) {
    return;
  }

  const currentSong = state.queue.find((song) => song.id === state.currentSongId);
  if (currentSong) {
    setCurrentSong(currentSong.id);
    return;
  }

  const nextSong = sortQueue(state.queue)[0];
  if (nextSong) {
    setCurrentSong(nextSong.id);
  }
}

function onPlayNext() {
  const state = getState();
  if (state.currentSongId) {
    const currentId = state.currentSongId;
    completeSong(currentId);
    const updated = getState();
    const upcoming = sortQueue(updated.queue);
    if (upcoming[0]) {
      setCurrentSong(upcoming[0].id);
    }
    return;
  }

  onStartPlayback();
}

function onScoreInputChange(event) {
  const input = event.currentTarget;
  const type = input.dataset.scoreType;
  if (!type) {
    return;
  }
  const state = getState();
  const currentId = state.currentSongId;
  if (!currentId) {
    input.value = "0";
    return;
  }

  const song = state.queue.find((item) => item.id === currentId);
  if (!song) {
    input.value = "0";
    return;
  }

  const raw = Number(input.value);
  const sanitized = Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : song.scores.breakdown[type] ?? 0;
  input.value = String(sanitized);
  setScoreBreakdown(currentId, type, sanitized);
}

function onScoreDeltaClick(event) {
  const button = event.currentTarget;
  const type = button.dataset.scoreType;
  const delta = Number(button.dataset.scoreDelta);
  if (!type || !Number.isFinite(delta)) {
    return;
  }

  const state = getState();
  const currentId = state.currentSongId;
  if (!currentId) {
    return;
  }

  const song = state.queue.find((item) => item.id === currentId);
  if (!song) {
    return;
  }

  const currentValue = song.scores.breakdown[type] ?? 0;
  const nextValue = Math.max(0, currentValue + delta);
  if (nextValue === currentValue) {
    return;
  }

  setScoreBreakdown(currentId, type, nextValue);
}

function sortQueue(queue) {
  const buckets = PRIORITY_ORDER.reduce((acc, key) => {
    acc[key] = [];
    return acc;
  }, {});
  const fallback = [];

  queue.forEach((song) => {
    if (Object.prototype.hasOwnProperty.call(buckets, song.priority)) {
      buckets[song.priority].push(song);
    } else {
      fallback.push(song);
    }
  });

  return [...PRIORITY_ORDER.flatMap((priority) => buckets[priority]), ...fallback];
}

function priorityRowStyle(priority, status, isCurrent) {
  const color = PRIORITY_COLORS[priority] ?? PRIORITY_COLORS.regular;
  let baseAlpha;
  if (status === "playing") {
    baseAlpha = 0.8;
  } else {
    baseAlpha = isCurrent ? 0.28 : 0.18;
  }
  const accentAlpha = status === "playing" ? Math.min(baseAlpha + 0.1, 1) : isCurrent ? 0.65 : 0.45;
  const background = hexToRgba(color, baseAlpha);
  const accent = hexToRgba(color, accentAlpha);
  return `background-color: ${background}; box-shadow: inset 4px 0 0 ${accent};`;
}

function priorityColor(priority) {
  switch (priority) {
    case "vip":
      return "bg-priority-vip";
    case "pinned":
      return "bg-priority-pinned";
    case "super":
      return "bg-priority-super";
    case "insert":
      return "bg-priority-insert";
    case "regular":
    default:
      return "bg-priority-regular";
  }
}

function formatTime(timestamp) {
  if (!timestamp) {
    return "--";
  }
  try {
    return new Date(timestamp).toLocaleTimeString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch (error) {
    console.warn("[formatTime] invalid timestamp", timestamp, error);
    return "--";
  }
}

function hexToRgba(hex, alpha = 1) {
  const normalized = hex.replace("#", "");
  const expanded = normalized.length === 3
    ? normalized.split("").map((ch) => ch + ch).join("")
    : normalized.padEnd(6, "0");
  const value = parseInt(expanded, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
