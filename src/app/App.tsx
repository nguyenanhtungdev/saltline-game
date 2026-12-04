import { useCallback, useEffect, useRef, useState } from "react";
import { createGameStores } from "../ui/state";
import { createUiBridge } from "../ui/createUiBridge.js";
import { GameRuntime } from "../game/core/GameRuntime.js";
import { parseParams } from "../game/core/parseParams.js";
import { MAPS } from "../game/world/mapRegistry.js";
import { useGameStore } from "../ui/hooks/useGameStore";
import { MissionMenu } from "../ui/screens/MissionMenu";
import { MissionJournal } from "../ui/screens/MissionJournal";
import { SupplyPanel } from "../ui/screens/SupplyPanel";
import { getCampaignChapter } from "../game/missions/campaignCatalog.js";
import { SettingsPanel } from "../ui/screens/SettingsPanel";
import { GameHud } from "../ui/hud/GameHud";
import { MultiplayerClient } from "../network/MultiplayerClient.js";
import { OnlinePanel } from "../ui/screens/OnlinePanel";
import { MultiplayerHud } from "../ui/hud/MultiplayerHud";
import type { MapId } from "../game/core/contracts";

export function App() {
  const [services] = useState(() => {
    const url = new URL(location.href);
    const requested = url.searchParams.get("map");
    const mapId = (
      MAPS.some((m) => m.id === requested) ? requested : "berth4"
    ) as MapId;
    const stores = createGameStores(mapId),
      ui = createUiBridge(stores),
      params = parseParams(location.search);
    const network = new MultiplayerClient();
    const runtime = new GameRuntime(stores, ui, params, network);
    return { stores, ui, runtime, network };
  });
  const { stores, ui, runtime, network } = services;
  const online: any = useGameStore(network.store);
  const soloMap = useRef<MapId>("berth4");
  const state = useGameStore(stores.shell);
  const root = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    touchRoot = useRef<HTMLDivElement>(null);
  // Publish debug state after commit: StrictMode may invoke state initializers twice.
  useEffect(() => {
    if (!(import.meta.env.DEV || parseParams(location.search).debug)) return;
    const debug = {
      runtime,
      stores,
      network,
      get context() {
        return runtime.active?.context;
      },
    };
    const host = window as Window & {
      __SALTLINE__?: unknown;
      render_game_to_text?: () => string;
      advanceTime?: (ms: number) => void;
    };
    host.__SALTLINE__ = debug;
    const textState = () => {
      const c = runtime.active?.context,
        shell = stores.shell.getSnapshot();
      if (!c) return JSON.stringify({ phase: shell.phase });
      const campaign = stores.hud.getSnapshot().campaign;
      return JSON.stringify({
        coordinates: "mét; +X đông, +Y lên, -Z bắc",
        map: shell.mapId,
        mode: c.game.state,
        player: {
          pos: c.player.pos.toArray(),
          health: c.player.health,
          alive: c.player.alive,
        },
        weapon: {
          id: c.weapon.currentId,
          ammo: c.weapon.ammo,
          reserve: c.weapon.reserve,
        },
        campaign,
        supplies: c.supplies?.stations.map((s: any) => ({
          id: s.id,
          pos: s.pos.toArray(),
          cooldown: s.stock.remaining,
        })),
        targets: c.campaign?.markers(c.game.run.relays).map((m: any) => ({
          id: m.id,
          label: m.label,
          pos: m.pos.toArray(),
        })),
        enemies: c.enemies.list
          .filter((e: any) => e.alive && e.pos.distanceTo(c.player.pos) < 30)
          .slice(0, 12)
          .map((e: any) => ({ id: e.id, type: e.type, pos: e.pos.toArray() })),
        prompt: stores.hud.getSnapshot().prompt,
      });
    };
    const advance = (ms: number) => runtime.active?.advance?.(ms);
    host.render_game_to_text = textState;
    host.advanceTime = advance;
    return () => {
      if (host.render_game_to_text === textState)
        delete host.render_game_to_text;
      if (host.advanceTime === advance) delete host.advanceTime;
      if (host.__SALTLINE__ === debug) delete host.__SALTLINE__;
    };
  }, [runtime, stores]);
  useEffect(
    () =>
      runtime.mount(
        {
          root: root.current!,
          canvas: canvas.current!,
          touchRoot: touchRoot.current!,
        },
        state.mapId,
      ),
    [runtime, state.mapId],
  );
  const close = useCallback(() => ui.action("close-panel"), [ui]);
  const chooseMap = (mapId: MapId) => {
    if (mapId === state.mapId) return;
    const url = new URL(location.href);
    url.searchParams.set("map", mapId);
    history.replaceState(null, "", url);
    stores.shell.patch({ mapId });
  };
  useEffect(() => {
    if (online.match && state.mapId !== "arena") {
      soloMap.current = state.mapId;
      chooseMap("arena");
    }
    if (!online.match && state.mapId === "arena") chooseMap(soloMap.current);
  }, [online.match?.id, state.mapId]);
  useEffect(() => {
    if (
      new URL(location.href).searchParams.get("map") === "arena" &&
      network.token
    )
      void network.open("play");
    return () => network.close();
  }, [network]);
  useEffect(() => {
    if (state.mapId === "arena" && state.phase === "error" && online.match) {
      network.store.patch({
        error: state.error || "Không thể tải đấu trường.",
      });
      network.leave();
    }
  }, [state.phase]);
  useEffect(() => {
    if (state.mapId === "arena" && state.phase === "ready" && online.paused)
      runtime.active?.context.game.pause();
  }, [online.paused, state.phase, state.mapId]);
  const ready = state.phase === "ready";
  return (
    <div ref={root} className="game-root">
      <canvas
        key={state.mapId}
        ref={canvas}
        aria-label="Thế giới 3D của Saltline"
        tabIndex={-1}
      />
      <div ref={touchRoot} className="touch-root" />
      <GameHud
        store={stores.hud}
        onSelect={ui.selectWeapon}
        onUtility={ui.useEquipment}
        onMap={ui.toggleMap}
        onJournal={() => ui.action("briefing")}
      />
      {ready &&
        state.mapId !== "arena" &&
        state.screen !== "none" &&
        state.panel !== "supply" && (
          <MissionMenu
            state={state}
            onAction={ui.action}
            onMap={chooseMap}
            onOnline={(panel) => void network.open(panel)}
            profileName={
              online.profile?.name || (network.token ? "Mở hồ sơ" : undefined)
            }
          />
        )}
      {ready && state.locationCard && (
        <div className="location-card">
          <span>CHIẾN DỊCH {MAPS.find((m) => m.id === state.mapId)?.tag}</span>
          <h2>{MAPS.find((m) => m.id === state.mapId)?.name}</h2>
          <p>{getCampaignChapter(state.mapId)?.title || "Đấu đội 5v5"}</p>
        </div>
      )}
      {state.phase === "loading" && (
        <div className="boot-screen">
          <div className="boot-wordmark">
            SALTLINE<span>CHIẾN DỊCH ĐẶC NHIỆM</span>
          </div>
          <div className="boot-progress">
            <div className="flex justify-between mb-3">
              <span>{state.loading.label}</span>
              <span>{Math.round(state.loading.progress * 100)}%</span>
            </div>
            <progress
              aria-label="Đang tải trò chơi"
              max={1}
              value={state.loading.progress}
            />
          </div>
        </div>
      )}
      {state.phase === "error" && (
        <div className="boot-screen">
          <h1 className="font-display text-5xl">KHÔNG THỂ TIẾP TỤC</h1>
          <p className="max-w-lg text-stone-300 my-6">{state.error}</p>
          <button className="small-button" onClick={() => location.reload()}>
            Tải lại trò chơi
          </button>
        </div>
      )}
      <OnlinePanel client={network} />
      {online.match && (
        <MultiplayerHud
          client={network}
          onResume={() => runtime.active?.context.game.resume()}
        />
      )}
      {ready && state.panel === "briefing" && (
        <MissionJournal
          mapId={state.mapId}
          campaign={state.campaign}
          onClose={close}
        />
      )}
      {ready && state.panel === "supply" && state.supply && (
        <SupplyPanel
          supply={state.supply}
          onClose={close}
          onRefill={ui.refillSupply}
          onSelect={ui.takeSupplyWeapon}
        />
      )}
      {ready &&
        state.panel &&
        state.panel !== "briefing" &&
        state.panel !== "supply" && (
          <SettingsPanel
            panel={state.panel}
            settings={state.settings}
            polar={state.mapId === "polar"}
            setSetting={ui.setSetting}
            onClose={close}
            onFullscreen={() => ui.action("fullscreen")}
          />
        )}
    </div>
  );
}
