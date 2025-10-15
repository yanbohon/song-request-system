import { loadState, saveState } from "../lib/storage.js";

export const PRIORITY_LABELS = {
  vip: "包场",
  pinned: "置顶",
  super: "超插",
  insert: "插队",
  regular: "常规"
};

export const PRIORITY_ORDER = ["vip", "pinned", "super", "insert", "regular"];

export const STATUS_LABELS = {
  playing: { text: "播放中", icon: "🟢" },
  pending: { text: "待播放", icon: "🟡" },
  idle: { text: "排队中", icon: "⚪" }
};

export const SCORE_TYPES = {
  bang: { label: "夯", weight: 4 },
  dian: { label: "典", weight: 3 },
  good: { label: "好听", weight: 2 },
  normal: { label: "一般", weight: 1 },
  meh: { label: "捞", weight: 0 }
};

const listeners = new Set();

const defaultState = {
  queue: [],
  history: [],
  currentSongId: null,
  meta: {
    version: 1,
    updatedAt: Date.now()
  }
};

let state = hydrateState();

function hydrateState() {
  const cached = loadState();
  if (cached) {
    return sanitizeState(cached);
  }

  return {
    ...defaultState,
    queue: sampleQueue(),
    currentSongId: null
  };
}

function sampleQueue() {
  return [
    createSong({
      user: "小李",
      title: "可能否",
      bv: "BV1xxxx",
      priority: "vip",
      styles: ["民谣"]
    }),
    createSong({
      user: "团长",
      title: "不再犹豫",
      bv: "BV2yyyy",
      priority: "insert",
      styles: ["摇滚"]
    })
  ];
}

function createSong(payload) {
  const now = Date.now();
  return {
    id: `song_${now}_${Math.random().toString(36).slice(2, 8)}`,
    user: payload.user.trim(),
    title: payload.title.trim(),
    bv: payload.bv?.trim?.() ?? "",
    priority: payload.priority,
    status: "pending",
    createdAt: now,
    updatedAt: now,
    styles: payload.styles ?? [],
    scores: {
      breakdown: Object.keys(SCORE_TYPES).reduce((acc, key) => {
        acc[key] = 0;
        return acc;
      }, {}),
      totalScore: 0,
      votes: 0,
      average: 0
    }
  };
}

function setState(updater) {
  const nextState = typeof updater === "function" ? updater(state) : updater;
  const merged = {
    ...state,
    ...nextState
  };
  const meta = {
    ...state.meta,
    ...nextState?.meta,
    updatedAt: Date.now()
  };
  state = {
    ...merged,
    meta
  };
  saveState(state);
  listeners.forEach((listener) => listener(state));
}

export function getState() {
  return state;
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function addSong(payload) {
  setState((prev) => {
    const entry = createSong(payload);
    const queue = [...prev.queue, entry];
    return syncCurrentSong({
      ...prev,
      queue
    });
  });
}

export function updateSong(id, updates) {
  setState((prev) => {
    const queue = prev.queue.map((song) =>
      song.id === id
        ? {
            ...song,
            ...updates,
            updatedAt: Date.now()
          }
        : song
    );
    return syncCurrentSong({
      ...prev,
      queue
    });
  });
}

export function updateSongStatus(id, status) {
  if (!STATUS_LABELS[status]) {
    return;
  }
  setState((prev) => {
    const queue = prev.queue.map((song) => {
      if (song.id === id) {
        return {
          ...song,
          status,
          updatedAt: Date.now()
        };
      }
      if (status === "playing") {
        return {
          ...song,
          status: song.id === id ? status : "pending"
        };
      }
      return song;
    });
    return {
      ...prev,
      queue,
      currentSongId: status === "playing" ? id : prev.currentSongId === id ? null : prev.currentSongId
    };
  });
}

export function setCurrentSong(id) {
  setState((prev) => {
    const queue = prev.queue.map((song) => ({
      ...song,
      status: song.id === id ? "playing" : song.status === "playing" ? "pending" : song.status
    }));

    return {
      ...prev,
      queue,
      currentSongId: id
    };
  });
}

export function moveSong(id, targetIndex) {
  setState((prev) => {
    const queue = [...prev.queue];
    const currentIndex = queue.findIndex((song) => song.id === id);
    if (currentIndex < 0 || targetIndex < 0) {
      return prev;
    }

    const [entry] = queue.splice(currentIndex, 1);
    let nextIndex = targetIndex;
    if (nextIndex > queue.length) {
      nextIndex = queue.length;
    }
    queue.splice(nextIndex, 0, entry);
    return {
      ...prev,
      queue
    };
  });
}

export function addScore(songId, scoreType) {
  if (!SCORE_TYPES[scoreType]) {
    return;
  }
  setState((prev) => {
    const queue = prev.queue.map((song) => {
      if (song.id !== songId) {
        return song;
      }
      const weight = SCORE_TYPES[scoreType].weight;
      const breakdown = {
        ...song.scores.breakdown,
        [scoreType]: (song.scores.breakdown[scoreType] ?? 0) + 1
      };
      const votes = song.scores.votes + 1;
      const totalScore = song.scores.totalScore + weight;
      const average = votes === 0 ? 0 : totalScore / votes;
      return {
        ...song,
        scores: {
          breakdown,
          totalScore,
          votes,
          average
        },
        updatedAt: Date.now()
      };
    });
    return {
      ...prev,
      queue
    };
  });
}

export function setScoreBreakdown(songId, scoreType, count) {
  if (!SCORE_TYPES[scoreType]) {
    return;
  }
  setState((prev) => {
    const numeric = Number(count);
    const sanitized = Number.isFinite(numeric) && numeric >= 0 ? Math.floor(numeric) : 0;
    const queue = prev.queue.map((song) => {
      if (song.id !== songId) {
        return song;
      }
      const breakdown = {
        ...song.scores.breakdown,
        [scoreType]: sanitized
      };
      const aggregate = Object.entries(breakdown).reduce(
        (acc, [key, value]) => {
          const amount = Number(value) || 0;
          acc.votes += amount;
          acc.total += amount * (SCORE_TYPES[key]?.weight ?? 0);
          return acc;
        },
        { votes: 0, total: 0 }
      );
      const average = aggregate.votes === 0 ? 0 : aggregate.total / aggregate.votes;
      return {
        ...song,
        scores: {
          ...song.scores,
          breakdown,
          totalScore: aggregate.total,
          votes: aggregate.votes,
          average
        },
        updatedAt: Date.now()
      };
    });
    return {
      ...prev,
      queue
    };
  });
}

export function completeSong(id) {
  setState((prev) => {
    const queue = [...prev.queue];
    const index = queue.findIndex((item) => item.id === id);
    if (index === -1) {
      return prev;
    }
    const [completed] = queue.splice(index, 1);
    const historyEntry = {
      ...completed,
      status: "idle",
      completedAt: Date.now()
    };
    return {
      ...prev,
      queue,
      history: [historyEntry, ...prev.history],
      currentSongId: prev.currentSongId === id ? null : prev.currentSongId
    };
  });
}

export function replaceState(nextData) {
  setState(() => sanitizeState(nextData));
}

export function getPriorityCounts() {
  return PRIORITY_ORDER.reduce((acc, key) => {
    acc[key] = state.queue.filter((song) => song.priority === key).length;
    return acc;
  }, {});
}

function syncCurrentSong(nextState) {
  if (!nextState.currentSongId) {
    return nextState;
  }
  const exists = nextState.queue.some((song) => song.id === nextState.currentSongId);
  if (!exists) {
    return {
      ...nextState,
      currentSongId: null
    };
  }
  return nextState;
}

function sanitizeState(raw) {
  const safeQueue = Array.isArray(raw?.queue)
    ? raw.queue.map((item) => normalizeSong(item)).filter(Boolean)
    : [];
  const safeHistory = Array.isArray(raw?.history)
    ? raw.history.map((item) => normalizeSong(item)).filter(Boolean)
    : [];
  const currentSongValid = safeQueue.some((song) => song.id === raw?.currentSongId);
  return {
    ...defaultState,
    ...raw,
    queue: safeQueue,
    history: safeHistory,
    currentSongId: currentSongValid ? raw?.currentSongId : null,
    meta: {
      ...defaultState.meta,
      ...raw?.meta,
      version: Number(raw?.meta?.version) || defaultState.meta.version
    }
  };
}

function normalizeSong(raw) {
  if (!raw || !raw.id) {
    return null;
  }
  const base = {
    id: String(raw.id),
    user: String(raw.user ?? "").trim(),
    title: String(raw.title ?? "").trim(),
    bv: String(raw.bv ?? ""),
    priority: PRIORITY_ORDER.includes(raw.priority) ? raw.priority : "regular",
    status: Object.prototype.hasOwnProperty.call(STATUS_LABELS, raw.status) ? raw.status : "pending",
    createdAt: Number(raw.createdAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || Date.now(),
    completedAt:
      raw?.completedAt != null && Number.isFinite(Number(raw.completedAt)) ? Number(raw.completedAt) : null,
    styles: Array.isArray(raw.styles) ? raw.styles.map((style) => String(style)) : [],
    scores: normalizeScores(raw.scores)
  };
  if (!base.user || !base.title) {
    return null;
  }
  return base;
}

function normalizeScores(raw) {
  const breakdown = Object.keys(SCORE_TYPES).reduce((acc, key) => {
    acc[key] = Number(raw?.breakdown?.[key]) || 0;
    return acc;
  }, {});
  const totalScore = Number(raw?.totalScore) || 0;
  const votes = Number(raw?.votes) || 0;
  const averageRaw = Number(raw?.average);
  const average = votes === 0 ? 0 : Number.isFinite(averageRaw) ? averageRaw : totalScore / votes;
  return {
    breakdown,
    totalScore,
    votes,
    average
  };
}
