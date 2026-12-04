import { createStore } from "../game/core/createStore.js";
const TOKEN_KEY = "saltline.profile.token.v1";
export class MultiplayerClient {
  constructor() {
    this.store = createStore(
      /** @type {any} */ ({
        panel: null,
        profile: null,
        status: "offline",
        queueCount: 0,
        error: null,
        match: null,
        self: null,
        paused: false,
      }),
    );
    this.listeners = new Set();
    this.leftMatches = new Set();
    this.pendingLeave = null;
    this.socket = null;
    this.connecting = null;
    this.reconnectTimer = null;
    this.closed = false;
    this.offset = 0;
    try {
      this.token = localStorage.getItem(TOKEN_KEY) || "";
    } catch {
      this.token = "";
    }
  }
  get state() {
    return this.store.getSnapshot();
  }
  get now() {
    return Date.now() - this.offset;
  }
  onEvent(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }
  emit(event) {
    for (const callback of this.listeners) callback(event);
  }
  async request(path, options = {}) {
    let res;
    try {
      res = await fetch(path, {
        ...options,
        headers: {
          "content-type": "application/json",
          ...(this.token ? { authorization: `Bearer ${this.token}` } : {}),
        },
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      throw Error(
        "Không thể kết nối máy chủ. Vui lòng kiểm tra kết nối mạng rồi thử lại.",
      );
    }
    const data = await res
      .json()
      .catch(() => ({ error: "Máy chủ chưa sẵn sàng. Vui lòng thử lại sau." }));
    if (!res.ok)
      throw Object.assign(Error(data.error || "Yêu cầu thất bại."), {
        status: res.status,
      });
    return data;
  }
  async ensureProfile() {
    if (this.state.profile) return this.state.profile;
    this.store.patch({ status: "connecting", error: null });
    if (this.token) {
      try {
        const { profile } = await this.request("/api/profile");
        this.store.patch({ profile, status: "offline" });
        return profile;
      } catch (error) {
        if (error.status !== 401) throw error;
        this.token = "";
        try {
          localStorage.removeItem(TOKEN_KEY);
        } catch {}
      }
    }
    const data = await this.request("/api/profiles", {
      method: "POST",
      body: JSON.stringify({
        name: `Đặc nhiệm-${crypto.randomUUID().slice(0, 4)}`,
        avatar: "compass",
      }),
    });
    this.token = data.token;
    try {
      localStorage.setItem(TOKEN_KEY, data.token);
    } catch {}
    this.store.patch({ profile: data.profile, status: "offline" });
    return data.profile;
  }
  async open(panel = "play") {
    this.store.patch({ panel, error: null });
    try {
      await this.ensureProfile();
      await this.connect();
    } catch (error) {
      this.store.patch({ status: "error", error: error.message });
    }
  }
  async saveProfile(data) {
    this.store.patch({ error: null });
    try {
      const { profile } = await this.request("/api/profile", {
        method: "PATCH",
        body: JSON.stringify(data),
      });
      this.store.patch({ profile });
      return true;
    } catch (error) {
      this.store.patch({ error: error.message });
      return false;
    }
  }
  connect() {
    if (
      this.socket?.readyState === WebSocket.OPEN &&
      this.state.status !== "connecting"
    )
      return Promise.resolve();
    if (this.connecting) return this.connecting;
    this.closed = false;
    this.store.patch({ status: "connecting", error: null });
    this.connecting = new Promise((resolve, reject) => {
      const url = new URL("/socket", location.href);
      url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(url);
      this.socket = ws;
      let welcomed = false;
      const timer = setTimeout(
        () => ws.close(4001, "Connection timeout"),
        10000,
      );
      ws.onopen = () =>
        ws.send(JSON.stringify({ type: "authenticate", token: this.token }));
      ws.onmessage = (event) => {
        let message;
        try {
          message = JSON.parse(event.data);
        } catch {
          return;
        }
        if (message.type === "welcome") {
          welcomed = true;
          clearTimeout(timer);
          this.connecting = null;
          this.store.patch({ profile: message.profile, status: "idle" });
          resolve();
          if (this.pendingLeave) this.send({ type: "match:leave" });
        }
        if (message.type === "idle") {
          this.pendingLeave = null;
          this.store.patch({
            panel: this.state.match ? "play" : this.state.panel,
            status: "idle",
            queueCount: 0,
            match: null,
            self: null,
            paused: false,
          });
        }
        if (message.type === "queue")
          this.store.patch({ status: "queued", queueCount: message.count });
        if (message.type === "match") {
          if (this.leftMatches.has(message.match.id)) return;
          this.offset = Date.now() - message.match.serverTime;
          this.store.patch({
            status: "matched",
            match: message.match,
            self: message.self,
            panel: null,
            error: null,
          });
        }
        if (message.type === "cancelled")
          this.store.patch({
            status: "idle",
            match: null,
            self: null,
            panel: "play",
            error: message.message,
          });
        if (message.type === "profile")
          this.store.patch({ profile: message.profile });
        this.emit(message);
      };
      ws.onerror = () => {};
      ws.onclose = (event) => {
        clearTimeout(timer);
        if (this.socket !== ws) return;
        this.socket = null;
        this.connecting = null;
        if (!welcomed)
          reject(
            Error(
              event.code === 4009
                ? "Hồ sơ này đang mở ở một cửa sổ khác. Hãy dùng hồ sơ riêng cho mỗi người."
                : "Không kết nối được máy chủ trận đấu.",
            ),
          );
        if (this.closed) return;
        const duplicate = event.code === 4009,
          invalid = event.code === 4001;
        this.store.patch({
          status: "error",
          error: duplicate
            ? "Hồ sơ đang dùng ở cửa sổ khác."
            : invalid
              ? "Phiên kết nối hết hạn. Hãy thử kết nối lại."
              : "Mất kết nối. Đang thử kết nối lại…",
        });
        if (!duplicate && !invalid) {
          this.reconnectTimer = setTimeout(() => {
            void this.connect().catch((error) =>
              this.store.patch({ error: error.message }),
            );
          }, 2000);
        }
      };
    });
    return this.connecting;
  }
  send(message) {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(message));
      return true;
    }
    return false;
  }
  async joinQueue() {
    this.store.patch({ error: null });
    try {
      await this.ensureProfile();
      await this.connect();
      this.send({ type: "queue:join" });
    } catch (error) {
      this.store.patch({ error: error.message, status: "error" });
    }
  }
  cancelQueue() {
    this.send({ type: "queue:cancel" });
  }
  leave() {
    if (this.state.match) {
      this.pendingLeave = this.state.match.id;
      this.leftMatches.add(this.state.match.id);
      if (this.leftMatches.size > 20)
        this.leftMatches.delete(this.leftMatches.values().next().value);
    }
    this.send({ type: "match:leave" });
    this.store.patch({
      match: null,
      self: null,
      status: this.socket?.readyState === 1 ? "idle" : "offline",
      paused: false,
      panel: "play",
    });
  }
  close() {
    this.closed = true;
    clearTimeout(this.reconnectTimer);
    this.socket?.close(1000);
    this.socket = null;
  }
}
