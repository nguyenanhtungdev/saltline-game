export type MapId = "berth4" | "breakwater" | "polar" | "arena";
export type Quality = "auto" | "low" | "medium" | "high" | "ultra";
export type MenuScreen = "title" | "none" | "paused" | "dead" | "complete";
export type MenuAction =
  | "deploy"
  | "resume"
  | "restart"
  | "retry"
  | "redeploy"
  | "missions"
  | "settings"
  | "controls"
  | "checkpoint"
  | "briefing"
  | "close-panel"
  | "fullscreen";
export interface Settings {
  quality: Quality;
  sens: number;
  invertY: boolean;
  volume: number;
  fov: number;
  snow: number;
}
export interface GameDom {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  touchRoot: HTMLElement;
}
export interface BootProgress {
  label: string;
  progress: number;
}
export interface MarkerView {
  id: string;
  short: string;
  distance: number;
  x: number;
  y: number;
  offscreen: boolean;
}
export interface WeaponSlotView {
  id: string;
  slot: number;
  shortName: string;
  kind: string;
  role: string;
  accent: string;
  ammo: number;
  reserve: number;
  maxReserve: number;
}
export interface TacticalMapView {
  supplies: { id: string; x: number; z: number; ready: boolean }[];
  name: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  obstacles: { x: number; z: number; w: number; d: number; metal: boolean }[];
  player: number[];
  yaw: number;
  expanded: boolean;
  viewport: { x: number; z: number; size: number };
  contacts: { id: string; x: number; z: number; friend: boolean }[];
  objectives: { id: string; short: string; x: number; z: number }[];
  smokes: { id: number; x: number; z: number; radius: number }[];
}
export interface MissionStage {
  id: string;
  kind: string;
  title: string;
  hint: string;
}
export interface CampaignView {
  chapterId: string;
  chapter: number;
  title: string;
  totalChapters: number;
  stageIndex: number;
  totalStages: number;
  stageTitle: string;
  kind: string;
  hint: string;
  progress: number;
  remaining: number | null;
  inZone: boolean;
  started: boolean;
  checkpointAvailable: boolean;
  checkpointStage: string;
  completed: boolean;
  completedMaps: string[];
  intelFound: boolean;
  intelTotal: number;
  saveAvailable: boolean;
}
export interface HudState {
  campaign: CampaignView | null;
  minimap: TacticalMapView | null;
  equipment: {
    frag: number;
    smoke: number;
    action: string;
    phase: string;
    throwRequested: boolean;
    progress: number;
    cooldown: number;
    obscured: number;
  };
  visible: boolean;
  objective: string;
  relays: number;
  totalRelays: number;
  hostiles: number;
  health: number;
  ammo: number;
  reserve: number;
  magSize: number;
  weaponName: string;
  weaponId: string;
  weaponKind: string;
  weaponRole: string;
  fireMode: string;
  weaponSlots: WeaponSlotView[];
  switching: boolean;
  switchProgress: number;
  reloadProgress: number;
  heat: number;
  reloading: boolean;
  heading: number;
  gap: number;
  crosshair: boolean;
  ads: boolean;
  markers: MarkerView[];
  prompt: string;
  promptProgress: number;
  promptKey: string;
  radio: string;
  warning: string;
  message: string;
  feed: string[];
  hit: string;
  damage: number;
}
export interface Debrief {
  time: number;
  accuracy: number | null;
  kills: number;
  retries: number;
  rating: string;
  chapter?: string;
  intel?: boolean;
  ending?: string;
}
export interface ShellState {
  phase: "idle" | "loading" | "ready" | "error";
  loading: BootProgress;
  error: string | null;
  screen: MenuScreen;
  panel: "settings" | "controls" | "briefing" | "supply" | null;
  supply: SupplyView | null;
  campaign: CampaignView | null;
  mapId: MapId;
  settings: Settings;
  lookMode: string;
  locationCard: boolean;
  dead: { time: number; relays: number; total: number } | null;
  debrief: Debrief | null;
}
export interface SupplyView {
  id: string;
  name: string;
  cooldown: number;
  weaponId: string;
  slots: WeaponSlotView[];
  notice: string;
}
