import { ARENA_PHYSICS } from "../../../shared/arena.js";
import { createArenaLevel } from "./maps/arena/createArena.js";
import { createHarbourLevel } from "./maps/harbour/createHarbour.js";
import { createHarbourBackdrop } from "./maps/harbour/backdrop.js";
import {
  createBreakwaterLevel,
  createBreakwaterMarkings,
} from "./maps/breakwater/createBreakwater.js";
import {
  createPolarLevel,
  configurePolarWorld,
} from "./maps/frostline/createFrostline.js";
import { createPolarGround } from "./maps/frostline/ground.js";
import { createPolarBackdrop } from "./maps/frostline/backdrop.js";
import { createRainGround } from "../systems/rain.js";

const harbourPhysics = {
  nav: { minX: -40, maxX: 31, minZ: -32, maxZ: 30 },
  bounds: { min: [-40, 0, -30], max: [40, 30, 30] },
  coastlineX: 30,
  pathBudget: 9000,
};
const harbourShadow = [
  [-41, -0.2, -33],
  [37, 32, 31],
  [-41, -3, -64],
  [72, 36, 34],
];
/** A new map is registered here; the engine does not import map constructors. */
export const MAPS = [
  {
    id: "berth4",
    tag: "B4",
    name: "Cảng Saltline",
    subtitle: "Bến cảng / nhiệm vụ gốc",
    theme: "harbour",
    description:
      "Tìm vận đơn mất tích, cắt liên lạc cảng và mang hộp dữ liệu ra khỏi vòng vây.",
    physics: harbourPhysics,
    shadow: harbourShadow,
    createLevel: createHarbourLevel,
    createBackdrop: createHarbourBackdrop,
    createGround: createRainGround,
  },
  {
    id: "breakwater",
    tag: "B7",
    name: "Đê Chắn Sóng",
    subtitle: "Bãi hàng / kho nhiên liệu",
    theme: "harbour",
    description:
      "Chặn tuyến nhiên liệu tàu Hải Âu, giải mã hành trình và giữ bến trước đợt phản kích.",
    physics: harbourPhysics,
    shadow: harbourShadow,
    createLevel: createBreakwaterLevel,
    createBackdrop: createHarbourBackdrop,
    createGround: createRainGround,
    createMarkings: createBreakwaterMarkings,
  },
  {
    id: "polar",
    tag: "P3",
    name: "Tiền Đồn Băng Giá",
    subtitle: "Trạm Bắc Cực / bảy khu vực",
    theme: "polar",
    description:
      "Khôi phục điện P3, phát bằng chứng qua vệ tinh và bảo vệ bãi đáp giữa bão tuyết.",
    physics: {
      nav: { minX: -74, maxX: 64, minZ: -62, maxZ: 58 },
      bounds: { min: [-72, -2, -60], max: [62, 30, 56] },
      coastlineX: 1e6,
      pathBudget: 32000,
    },
    shadow: [
      [-76, -0.2, -64],
      [66, 32, 60],
      [-82, -3, -70],
      [72, 40, 66],
    ],
    configure: configurePolarWorld,
    createLevel: createPolarLevel,
    createBackdrop: createPolarBackdrop,
    createGround: createPolarGround,
  },
];
export const MULTIPLAYER_MAP = {
  id: "arena",
  tag: "D5",
  name: "Cảng Gió Ngang",
  subtitle: "Đấu đội / 5v5",
  theme: "harbour",
  multiplayerOnly: true,
  description:
    "Hai đội, mỗi đội năm người. Đội đạt 40 điểm trước sẽ chiến thắng.",
  physics: ARENA_PHYSICS,
  shadow: [
    [-36, -0.2, -26],
    [36, 24, 26],
    [-42, -3, -32],
    [42, 32, 32],
  ],
  createLevel: createArenaLevel,
  createBackdrop: createHarbourBackdrop,
  createGround: createRainGround,
};
export function getMap(id) {
  if (id === "arena") return MULTIPLAYER_MAP;
  const map = MAPS.find((m) => m.id === id);
  if (!map) throw Error(`Unknown mission: ${id}`);
  return map;
}
