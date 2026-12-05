import { useEffect, useMemo, useRef, useState } from "react";
import { derive as deriveSheet, type Character, type Encounter, type GameData, type Quest, type ShopView, type VttView } from "@azeroth/rules";
import { ShopsPage } from "./Shops";
import { alertTurn, askNotify, chime, setSoundsOn, soundsOn } from "./sound";
import { MusicPlayer, playEffect, SoundBoard, type Playing } from "./Sounds";
import { ItemIconDefs } from "./ItemIcon";
import { ItemCard } from "./ItemInfo";
import { QuestsPage } from "./Quests";
import { CampaignPage } from "./Campaign";
import { call, connect, getToken, setToken, tableEvents, type Account, type LogLine } from "./api";
import { MapView, ScreenView } from "./Map";
import { HandoutView, HandoutsDialog, TalkingCard, type Handout } from "./Handouts";
import { Login } from "./Login";
import { setPaintedIcons } from "./ItemIcon";
import { RulesPage } from "./Rules";
import { CharacterList } from "./CharacterList";
import { CharacterForm } from "./CharacterForm";
import { CharacterView, rollInitiative } from "./CharacterView";
import { Battle } from "./Battle";
import { RollDialog, type RollRequest } from "./Dice";
import { LootRolls } from "./LootRolls";
import { JournalPage } from "./Journal";
import { PrepPage } from "./Prep";
import { JoinSheet } from "./JoinSheet";

export interface Ctx {
  data: GameData;
  account: Account;
  accounts: Account[];
  characters: Character[];
  log: LogLine[];
  online: boolean;
  /** The initiative tracker (everyone sees it; the DM runs it). */
  encounter: Encounter | null;
  settings: { shopOpen: boolean; party?: string[]; durability?: boolean; location?: string };
  /** Set when the DM calls a party short rest: the player's sheet opens the rest window. */
  restCall: number;
  /** Run an action on the server; returns an error message or null. */
  act(id: string, action: Record<string, unknown>): Promise<string | null>;
  say(text: string): void;
  /** Open the roll window (digital or physical dice). */
  roll(req: RollRequest): void;
  go(path: string): void;
  /** The tabletop: maps and tokens as this viewer may see them. */
  vtt: VttView | null;
  /** Send a live message (map pings and the ruler). */
  send(msg: unknown): void;
  /** Shops: every shop for the DM; the ones open to them for a player. */
  shops: ShopView[];
  /** Quests: every quest for the DM; the ones posted to them (and ones they took) for a player. */
  quests: Quest[];
}

function useRoute() {
  const [hash, setHash] = useState(location.hash.slice(1) || "/");
  useEffect(() => {
    const on = () => setHash(location.hash.slice(1) || "/");
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return hash;
}

export function App() {
  const [account, setAccount] = useState<Account | null>(null);
  const [checking, setChecking] = useState(!!getToken());
  const [data, setData] = useState<GameData | null>(null);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [log, setLog] = useState<LogLine[]>([]);
  const [online, setOnline] = useState(true);
  const [rollReq, setRollReq] = useState<RollRequest | null>(null);
  const [encounter, setEncounter] = useState<Encounter | null>(null);
  const [settings, setSettings] = useState<{ shopOpen: boolean; party?: string[]; durability?: boolean; location?: string }>({ shopOpen: true });
  const [restCall, setRestCall] = useState(0);
  const [vtt, setVtt] = useState<VttView | null>(null);
  const [handouts, setHandouts] = useState<Handout[]>([]);
  const [showing, setShowing] = useState<Handout | null>(null);
  const [handoutList, setHandoutList] = useState(false);
  const [talking, setTalking] = useState<Handout | null>(null);
  const [shops, setShops] = useState<ShopView[]>([]);
  const [shopBanner, setShopBanner] = useState<string | null>(null);
  const [quests, setQuests] = useState<Quest[]>([]);
  const [questBanner, setQuestBanner] = useState<string | null>(null);
  useEffect(() => { if (!questBanner) return; const t = setTimeout(() => setQuestBanner(null), 12000); return () => clearTimeout(t); }, [questBanner]);
  // "A shop is open" goes away on its own after a while; the Inventory tab still shows the shop.
  useEffect(() => { if (!shopBanner) return; const t = setTimeout(() => setShopBanner(null), 12000); return () => clearTimeout(t); }, [shopBanner]);
  const loadShops = () => call<{ shops: ShopView[] }>("/shops").then((r) => setShops(r.shops)).catch(() => {});
  const [toast, setToast] = useState<string>("");
  /** Bumped when the DM paints an item icon, so every icon redraws. */
  const [artVersion, setArtVersion] = useState(0);
  const toastTimer = useRef<number>();
  const showToast = (msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 4500);
  };
  const [loadError, setLoadError] = useState("");
  const [sounds, setSounds] = useState(soundsOn());
  const soundsRef = useRef(sounds);
  soundsRef.current = sounds;
  const [playing, setPlaying] = useState<Playing | null>(null);
  const [soundBoard, setSoundBoard] = useState(false);
  // In a fight, tell players when they're up next and when it's their turn (once each): a banner that stays for
  // the turn, a chime, a buzz, and a notification if the phone is on another app (when they've allowed it).
  const nudged = useRef("");
  const [turnAlert, setTurnAlert] = useState<{ kind: "turn" | "next"; id: string; name: string } | null>(null);
  // The DM called for initiative: a prompt with a Roll button for each of this player's heroes not in the fight.
  const [initCall, setInitCall] = useState<string[] | null>(null);
  // The call is for one fight: once that fight has started and ended, the prompt goes.
  const callFight = useRef(false);
  useEffect(() => {
    if (!initCall) { callFight.current = false; return; }
    if (encounter?.active) callFight.current = true;
    else if (callFight.current) setInitCall(null);
  }, [encounter?.active, initCall]);
  // The banner shows for a few seconds, then gets out of the way (the map's tools are up there); the tab title keeps saying it.
  const [turnBannerShown, setTurnBannerShown] = useState(false);
  useEffect(() => {
    if (!turnAlert) { setTurnBannerShown(false); return; }
    setTurnBannerShown(true);
    const t = setTimeout(() => setTurnBannerShown(false), turnAlert.kind === "turn" ? 8000 : 6000);
    return () => clearTimeout(t);
  }, [turnAlert?.kind, turnAlert?.id]);
  useEffect(() => {
    if (!encounter?.active || !account || account.role === "dm") return;
    if (encounter.turn < 0) { setTurnAlert(null); return; } // a hidden monster is acting: not your turn

    const n = encounter.entries.length;
    const now = encounter.entries[encounter.turn];
    const next = encounter.entries[(encounter.turn + 1) % n];
    const mine = (key?: string) => characters.find((c) => c.id === key && c.owner === account.id);
    // Whose turn it is counts too: before the first round starts, someone joining with a higher initiative takes turn 0.
    // Who's next counts as well: a hero who joins right after the current one is told they're up next.
    const me = mine(now?.characterId);
    const soon = n > 1 ? mine(next?.characterId) : undefined;
    const stamp = `${encounter.round}:${encounter.turn}:${me ? `turn:${me.id}` : soon ? `next:${soon.id}` : `-:${now?.key}`}`;
    if (nudged.current === stamp) return;
    nudged.current = stamp;
    if (me) { setTurnAlert({ kind: "turn", id: me.id, name: me.name }); alertTurn(`⚔ Your turn, ${me.name}!`, true); }
    else if (soon) { setTurnAlert({ kind: "next", id: soon.id, name: soon.name }); alertTurn(`⏳ ${soon.name}, you're up next`, false); }
    else setTurnAlert(null);
  }, [encounter?.round, encounter?.turn, encounter?.active, encounter?.entries[encounter.turn]?.key, encounter?.entries[(encounter.turn + 1) % Math.max(1, encounter.entries.length)]?.key, characters.length]);
  // The fight ended: no more turn alerts.
  useEffect(() => { if (!encounter?.active) { setTurnAlert(null); nudged.current = ""; } }, [encounter?.active]); // a new fight alerts afresh
  // While it's your turn the tab's title says so (a phone on another tab or app still shows it).
  useEffect(() => {
    if (turnAlert?.kind !== "turn") return;
    const was = document.title;
    document.title = `⚔ Your turn! · ${was.replace(/^⚔ Your turn! · /, "")}`;
    return () => { document.title = was; };
  }, [turnAlert?.kind, turnAlert?.id]);
  const conn = useRef<ReturnType<typeof connect> | null>(null);
  const knownOwners = useRef(new Set<string>());
  const route = useRoute();
  // The header wraps to two rows on a phone (the DM's page links), so the sticky bars under it read its real height.
  const topRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = topRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty("--top-h", `${el.offsetHeight}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, [account, data, checking]);

  useEffect(() => {
    call<GameData>("/data").then(setData).catch(() => setLoadError("Can't reach the laptop. Check the Wi-Fi and try again."));
    if (getToken())
      call<{ account: Account }>("/me")
        .then((r) => setAccount(r.account))
        .catch((e) => { if ((e as { status?: number }).status === 401) setToken(null); }) // offline isn't signed out
        .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    if (!account) return;
    const load = () =>
      call<{ characters: Character[]; accounts: Account[] }>("/characters").then((r) => {
        setCharacters(r.characters);
        setAccounts(r.accounts);
        knownOwners.current = new Set(r.accounts.map((a) => a.id));
      });
    const loadQuests = () => call<{ quests: Quest[] }>("/quests").then((r) => setQuests(r.quests)).catch(() => {});
    // Everything the table shows. Loaded at sign-in and again after every reconnect: the server doesn't replay what
    // was sent while a phone slept, so without this the tracker, quests, shops and handouts would stay stale.
    const loadAll = () => {
      load();
      call<{ encounter: Encounter }>("/encounter").then((r) => setEncounter(r.encounter)).catch(() => {});
      call<{ shopOpen: boolean; party?: string[]; durability?: boolean; location?: string }>("/settings").then(setSettings).catch(() => {});
      call<{ vtt: VttView }>("/vtt").then((r) => setVtt(r.vtt)).catch(() => {});
      call<{ handouts: Handout[] }>("/handouts").then((r) => setHandouts(r.handouts)).catch(() => {});
      call<{ npc: Handout | null }>("/talking").then((r) => setTalking(r.npc)).catch(() => {});
      loadShops();
      loadQuests();
      call<{ art: Record<string, string> }>("/art/items").then((r) => { setPaintedIcons(r.art); setArtVersion((n) => n + 1); }).catch(() => {});
      call<{ playing: Playing | null }>("/sounds").then((r) => setPlaying(r.playing)).catch(() => {});
      // The saved table log, so a reload or a phone joining late sees what happened (lines that arrived meanwhile stay).
      call<{ log: LogLine[] }>("/log").then((r) => setLog((now) => {
        const seen = new Set(r.log.map((l) => `${l.at}|${l.text}`));
        return [...r.log, ...now.filter((l) => !seen.has(`${l.at}|${l.text}`))].slice(-200);
      })).catch(() => {});
    };
    const campaignMoved = () => { location.hash = account.role === "dm" ? "/campaign" : "/"; location.reload(); }; // the table moved to another campaign
    // Which campaign this page loaded, so a reconnect can tell whether the DM switched campaigns while it was away.
    let campaign: string | null = null;
    const loadCampaign = () => call<{ active: string }>("/campaigns").then((r) => r.active).catch(() => null);
    loadCampaign().then((id) => { campaign ??= id; });
    loadAll();
    let hellos = 0;
    conn.current = connect(
      (m) => {
        if (m.type === "character" && !knownOwners.current.has(m.character.owner)) load(); // a new player joined
        if (m.type === "character")
          setCharacters((cs) => (cs.some((c) => c.id === m.character.id) ? cs.map((c) => (c.id === m.character.id ? m.character : c)) : [...cs, m.character]));
        if (m.type === "deleted") setCharacters((cs) => cs.filter((c) => c.id !== m.id));
        if (m.type === "encounter") setEncounter(m.encounter);
        if (m.type === "rollInitiative") { setInitCall(m.characterIds); alertTurn("⚔ Roll initiative!", false); }
        if (m.type === "music") setPlaying(m.playing);
        if (m.type === "sfx") playEffect(m.file, m.volume, soundsRef.current);
        if (m.type === "settings") setSettings(m.settings);
        if (m.type === "rest" && m.kind === "short") setRestCall(Date.now());
        if (m.type === "log") setLog((l) => [...l.slice(-199), m]);
        if (m.type === "itemArt") { setPaintedIcons(m.art); setArtVersion((n) => n + 1); }
        if (m.type === "vtt") setVtt(m.vtt);
        if (m.type === "handout") {
          setHandouts((l) => [...l.filter((h) => h.id !== m.handout.id), m.handout]);
          if (!m.quiet) setShowing(m.handout); // pops up for whoever it's for (the TV too)
        }
        if (m.type === "talking") setTalking(m.npc);
        if (m.type === "shops") loadShops();
        if (m.type === "quests") loadQuests();
        if (m.type === "campaign") campaignMoved();
        if (m.type === "questPosted") { loadQuests(); setQuestBanner(m.title); if (soundsRef.current) chime("next"); }
        if (m.type === "shopOpened") { loadShops(); setShopBanner(m.name); }
        if (m.type === "handoutGone") { setHandouts((l) => l.filter((h) => h.id !== m.id)); setShowing((s) => (s?.id === m.id ? null : s)); }
        if (m.type === "ping" || m.type === "ruler" || m.type === "portraitRequest" || m.type === "lootRoll" || m.type === "lootRollDone" || m.type === "hello" || m.type === "campaign" || m.type === "handout") tableEvents.dispatchEvent(new CustomEvent("table", { detail: m }));
        if (m.type === "hello" && hellos++ > 0) { // a reconnect (the first hello is the sign-in, already loaded): catch up
          loadCampaign().then((id) => { if (id && campaign && id !== campaign) campaignMoved(); else { campaign ??= id; loadAll(); } });
        }
      },
      setOnline,
    );
    return () => conn.current?.close();
  }, [account]);

  const ctx = useMemo<Ctx | null>(
    () =>
      data && account
        ? {
            data, account, accounts, characters, log, online, encounter, settings, restCall, vtt, shops, quests,
            send: (msg) => conn.current?.send(msg),
            async act(id, action) {
              try {
                const r = await call<{ character: Character }>(`/characters/${id}/action`, "POST", action);
                setCharacters((cs) => cs.map((c) => (c.id === id ? r.character : c)));
                return null;
              } catch (e) {
                showToast((e as Error).message);
                return (e as Error).message;
              }
            },
            say: (text) => conn.current?.say(text),
            roll: (req) => setRollReq(req),
            go: (path) => { location.hash = path; },
          }
        : null,
    [data, account, accounts, characters, log, online, encounter, settings, restCall, vtt, shops, quests],
  );

  const routeParts = route.split("/").filter(Boolean);
  // The rulebook opens without the laptop: from the copy saved on this device.
  if (routeParts[0] === "rules" && (loadError || (!checking && !account))) return (
    <div className="app">
      <header className="top"><a href="#/" className="brand">Heroes of Azeroth</a><nav className="top-nav"><a href="#/rules" className="nav-link on">Rules</a></nav></header>
      <main><RulesPage account={account} route={routeParts.slice(1)} /></main>
    </div>
  );
  if (loadError) return <div className="center"><p className="error">{loadError}</p><button onClick={() => location.reload()}>Retry</button><a href="#/rules" className="button">📖 Read the rules (saved copy)</a></div>;
  if (!data || checking) return <div className="center muted">Loading…</div>;
  if (!account) return <Login onDone={(a) => setAccount(a)} />;
  if (!ctx) return null;

  const logout = async () => {
    await call("/logout", "POST").catch(() => {});
    setToken(null);
    setAccount(null);
    location.hash = "/";
  };

  const parts = route.split("/").filter(Boolean);
  let page: JSX.Element;
  if (parts[0] === "new") page = <CharacterForm ctx={ctx} />;
  else if (parts[0] === "battle") page = <Battle ctx={ctx} />;
  else if (parts[0] === "map") page = <MapView ctx={ctx} />;
  else if (parts[0] === "shops") page = <ShopsPage ctx={ctx} />;
  else if (parts[0] === "quests") page = <QuestsPage ctx={ctx} quests={quests} />;
  else if (parts[0] === "campaign") page = <CampaignPage ctx={ctx} />;
  else if (parts[0] === "journal") page = <JournalPage />;
  else if (parts[0] === "prep") page = <PrepPage ctx={ctx} />;
  else if (parts[0] === "join") page = <JoinSheet />;
  else if (parts[0] === "screen") page = <ScreenView ctx={ctx} />;
  else if (parts[0] === "rules") page = <RulesPage account={account} accounts={account.role === "dm" ? accounts : undefined} route={parts.slice(1)} />;
  else if (parts[0] === "c" && parts[1]) {
    const c = characters.find((x) => x.id === parts[1]);
    if (!c) page = <p className="muted">Character not found. <a href="#/">Back</a></p>;
    else if (parts[2] === "edit") page = <CharacterForm ctx={ctx} existing={c} />;
    else page = <CharacterView ctx={ctx} c={c} tab={parts[2] ?? "combat"} />;
  } else page = <CharacterList ctx={ctx} />;

  return (
    <div className={parts[0] === "map" ? "app app-map" : parts[0] === "screen" ? "app app-map app-screen" : "app"}>
      <header className={account.role === "dm" ? "top top-dm" : "top"} ref={topRef}>
        <a href="#/" className="brand">Heroes of Azeroth</a>
        {/* The page links and the icon buttons are separate groups, so on a phone the links wrap to a row of their
            own instead of pushing Handouts, the sounds and Sign out off the screen. */}
        <nav className="top-nav">
        <a href="#/map" className={`nav-link ${parts[0] === "map" ? "on" : ""}`}>Map</a>
        {account.role === "dm" && <a href="#/prep" className={`nav-link ${parts[0] === "prep" ? "on" : ""}`}>Tonight</a>}
        {account.role === "dm" && <a href="#/battle" className={`nav-link ${parts[0] === "battle" ? "on" : ""}`}>Battle</a>}
        {account.role === "dm" && <a href="#/shops" className={`nav-link ${parts[0] === "shops" ? "on" : ""}`}>Shops</a>}
        {account.role === "dm" && <a href="#/campaign" className={`nav-link ${parts[0] === "campaign" ? "on" : ""}`}>Campaign</a>}
        {account.role === "dm" && <a href="#/quests" className={`nav-link ${parts[0] === "quests" ? "on" : ""}`}>Quests</a>}
        {account.role === "dm" && <a href="#/" className={`nav-link ${!parts[0] ? "on" : ""}`}>Party</a>}
        <a href="#/journal" className={`nav-link ${parts[0] === "journal" ? "on" : ""}`}>Journal</a>
        <a href="#/rules" className={`nav-link ${parts[0] === "rules" ? "on" : ""}`}>Rules</a>
        </nav>
        <span className="top-tools">
        <button className="link handouts-btn" onClick={() => {
          setHandoutList(true);
          if (account.role === "dm") call<{ handouts: Handout[] }>("/handouts").then((r) => setHandouts(r.handouts)).catch(() => {});
        }} title="Handouts" aria-label="Handouts">📜{handouts.filter((h) => h.shownAt || account.role === "dm").length ? <sup>{handouts.filter((h) => h.shownAt || account.role === "dm").length}</sup> : null}</button>
        {account.role === "dm" && <button className="link handouts-btn" onClick={() => setSoundBoard(true)} title="Music and sounds" aria-label="Music and sounds">🎵</button>}
        <button className="link handouts-btn" onClick={() => { setSoundsOn(!sounds); setSounds(!sounds); if (!sounds) { chime("next"); askNotify(); } }}
          title={sounds ? "Sounds on (tap to mute)" : "Sounds off (tap to turn on)"} aria-label={sounds ? "Mute sounds" : "Turn sounds on"}>{sounds ? "🔔" : "🔕"}</button>
        <span className={`dot ${online ? "on" : "off"}`} title={online ? "Connected" : "Reconnecting…"} />
        <span className="who">{account.name}{account.role === "dm" ? " (DM)" : ""}</span>
        <button className="link sign-out" onClick={logout}>Sign out</button>
        </span>
      </header>
      {!online && <div className="banner">Lost the connection to the laptop. Reconnecting…</div>}
      <ItemIconDefs />
      <main key={`art${artVersion}`}>{page}</main>
      {initCall && account.role !== "dm" && (() => {
        const heroes = characters.filter((c) => initCall.includes(c.id) && !encounter?.entries.some((x) => x.characterId === c.id));
        if (!heroes.length) return null;
        return (
          <div className="shop-banner init-call" role="alert">
            ⚔ <strong>Roll initiative!</strong>
            {heroes.map((c) => <button key={c.id} className="small primary" onClick={() => rollInitiative(ctx, c, deriveSheet(c, data!), (a) => ctx.act(c.id, a).then((err) => !err))}>{heroes.length > 1 ? `Roll for ${c.name}` : "Roll"}</button>)}
            <button className="ghost small" onClick={() => setInitCall(null)} aria-label="Dismiss">✕</button>
          </div>
        );
      })()}
      {turnAlert && turnBannerShown && account.role !== "dm" && parts[0] !== "screen" && (
        <div className={`turn-alert ${turnAlert.kind}`} role="alert">
          <span>{turnAlert.kind === "turn" ? <>⚔ <strong>Your turn, {turnAlert.name}!</strong></> : <>⏳ <strong>{turnAlert.name}</strong>, you're up next: plan your move.</>}</span>
          {turnAlert.kind === "turn" && parts[1] !== turnAlert.id && <a className="button small primary" href={`#/c/${turnAlert.id}/combat`}>My sheet</a>}
          <button className="ghost small" aria-label="Dismiss" onClick={() => setTurnBannerShown(false)}>✕</button>
        </div>
      )}
      {toast && <div className="toast" role="alert"><span>{toast}</span><button className="link toast-x" onClick={() => setToast("")} aria-label="Dismiss">✕</button></div>}
      <MusicPlayer playing={playing} on={sounds} />
      {soundBoard && account.role === "dm" && <SoundBoard playing={playing} onClose={() => setSoundBoard(false)} />}
      {handoutList && <HandoutsDialog ctx={ctx} handouts={handouts} onOpen={(h) => setShowing(h)} onClose={() => setHandoutList(false)} />}
      {showing && <HandoutView h={handouts.find((h) => h.id === showing.id) ?? showing} dm={account.role === "dm"} onClose={() => {
        setShowing(null);
        setTimeout(() => call<{ handouts: Handout[] }>("/handouts").then((r) => setHandouts(r.handouts)).catch(() => {}), 200); // notes they just wrote
      }} />}
      {shopBanner && account.role !== "dm" && (() => {
        const mine = characters.find((c) => c.owner === account.id);
        return (
          <div className="shop-banner" role="status">
            🛒 <strong>{shopBanner}</strong> is open.
            {mine && <a className="button small primary" href={`#/c/${mine.id}/inventory`} onClick={() => setShopBanner(null)}>Browse</a>}
            <button className="ghost small" onClick={() => setShopBanner(null)} aria-label="Dismiss">✕</button>
          </div>
        );
      })()}
      {talking && <TalkingCard npc={talking} dm={account.role === "dm" && parts[0] !== "screen"} big={parts[0] === "screen"} onOpen={() => setShowing(talking)} />}
      {questBanner && account.role !== "dm" && (() => {
        const mine = characters.find((c) => c.owner === account.id);
        return (
          <div className="shop-banner quest-banner" role="status">
            <span className="quest-mark">!</span> New quest: <strong>{questBanner}</strong>
            {mine && <a className="button small primary" href={`#/c/${mine.id}/quests`} onClick={() => setQuestBanner(null)}>Quest log</a>}
            <button className="ghost small" onClick={() => setQuestBanner(null)} aria-label="Dismiss">✕</button>
          </div>
        );
      })()}
      <ItemCard ctx={ctx} />
      {parts[0] !== "screen" && <LootRolls ctx={ctx} />}
      {rollReq && <RollDialog req={rollReq} onClose={() => setRollReq(null)} say={(t) => conn.current?.say(t)} />}
    </div>
  );
}
