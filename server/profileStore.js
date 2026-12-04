import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { dirname } from "node:path";
import { mkdirSync } from "node:fs";
export const AVATARS = [
  "compass",
  "wolf",
  "falcon",
  "anchor",
  "mountain",
  "lightning",
];
export function validateProfile(data) {
  const name =
    typeof data?.name === "string" ? data.name.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 20 || !/^[\p{L}\p{N} _.-]+$/u.test(name))
    throw Object.assign(
      Error("Tên cần 2–20 ký tự: chữ, số, dấu cách, _ . hoặc -."),
      { status: 400 },
    );
  if (!AVATARS.includes(data.avatar))
    throw Object.assign(Error("Biểu tượng không hợp lệ."), { status: 400 });
  return { name, avatar: data.avatar };
}
const hash = (token) => createHash("sha256").update(token).digest("hex");
export class ProfileStore {
  constructor(path = "data/saltline.sqlite") {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS profiles(id TEXT PRIMARY KEY, token_hash TEXT UNIQUE NOT NULL, name TEXT NOT NULL, avatar TEXT NOT NULL, xp INTEGER NOT NULL DEFAULT 0, matches INTEGER NOT NULL DEFAULT 0, wins INTEGER NOT NULL DEFAULT 0, kills INTEGER NOT NULL DEFAULT 0, deaths INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS matches(id TEXT PRIMARY KEY, ended_at INTEGER NOT NULL, winner TEXT, reason TEXT NOT NULL, blue INTEGER NOT NULL, orange INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS results(match_id TEXT NOT NULL REFERENCES matches(id),profile_id TEXT NOT NULL REFERENCES profiles(id),team TEXT NOT NULL,kills INTEGER NOT NULL,deaths INTEGER NOT NULL,xp INTEGER NOT NULL,won INTEGER NOT NULL,PRIMARY KEY(match_id,profile_id));`);
  }
  create(data) {
    const { name, avatar } = validateProfile(data),
      token = randomBytes(32).toString("base64url"),
      id = randomUUID();
    this.db
      .prepare(
        "INSERT INTO profiles(id,token_hash,name,avatar,created_at) VALUES (?,?,?,?,?)",
      )
      .run(id, hash(token), name, avatar, Date.now());
    return { token, profile: this.get(id) };
  }
  authenticate(token) {
    if (typeof token !== "string" || token.length !== 43) return null;
    return (
      this.db
        .prepare("SELECT id FROM profiles WHERE token_hash=?")
        .get(hash(token))?.id || null
    );
  }
  get(id) {
    const row = this.db
      .prepare(
        "SELECT id,name,avatar,xp,matches,wins,kills,deaths,created_at AS createdAt FROM profiles WHERE id=?",
      )
      .get(id);
    if (!row) return null;
    const history = this.db
      .prepare(
        "SELECT r.match_id AS id,r.team,r.kills,r.deaths,r.xp,r.won,m.ended_at AS endedAt,m.winner,m.blue,m.orange,m.reason FROM results r JOIN matches m ON m.id=r.match_id WHERE r.profile_id=? ORDER BY m.ended_at DESC LIMIT 10",
      )
      .all(id);
    return { ...row, level: 1 + Math.floor(row.xp / 500), history };
  }
  update(id, data) {
    const { name, avatar } = validateProfile(data);
    this.db
      .prepare("UPDATE profiles SET name=?,avatar=? WHERE id=?")
      .run(name, avatar, id);
    return this.get(id);
  }
  recordMatch(room, now) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const saved = this.db
        .prepare("INSERT OR IGNORE INTO matches VALUES (?,?,?,?,?,?)")
        .run(
          room.id,
          now,
          room.winner,
          room.reason,
          room.score.blue,
          room.score.orange,
        );
      if (saved.changes)
        for (const p of room.players) {
          const won = Number(!p.left && room.winner === p.team),
            xp = p.left ? 0 : 100 + p.kills * 20 + won * 150;
          this.db
            .prepare("INSERT INTO results VALUES (?,?,?,?,?,?,?)")
            .run(room.id, p.id, p.team, p.kills, p.deaths, xp, won);
          this.db
            .prepare(
              "UPDATE profiles SET xp=xp+?,matches=matches+1,wins=wins+?,kills=kills+?,deaths=deaths+? WHERE id=?",
            )
            .run(xp, won, p.kills, p.deaths, p.id);
        }
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  close() {
    this.db.close();
  }
}
