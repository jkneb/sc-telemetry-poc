// Browser client: one section per player, one panel per telemetry block

const $ = (id) => document.getElementById(id);
const views = new Map(); // player name -> { root, dot, tag, stats, error, blocks, panels }

function createPlayerView(name) {
  const root = $("player-template").content.firstElementChild.cloneNode(true);
  const view = {
    root,
    dot: root.querySelector(".dot"),
    tag: root.querySelector(".tag"),
    stats: root.querySelector(".stats"),
    error: root.querySelector(".error"),
    blocks: root.querySelector(".blocks"),
    panels: new Map(), // block name -> <pre>
  };
  root.querySelector(".player-name").textContent = name;
  $("players").querySelector(".empty")?.remove();
  $("players").append(root);
  views.set(name, view);
  return view;
}

function renderBlocks(view, state) {
  for (const [key, panel] of view.panels) {
    if (!(key in state)) {
      panel.article.remove(); // remove it from the page
      view.panels.delete(key); // forget it
    }
  }

  for (const [key, value] of Object.entries(state)) {
    let panel = view.panels.get(key);
    if (!panel) {
      const article = document.createElement("article");
      article.className = "block";
      const title = document.createElement("h2");
      title.textContent = key;
      const pre = document.createElement("pre");
      article.append(title, pre);
      view.blocks.append(article);
      panel = { article, pre };
      view.panels.set(key, panel);
    }
    panel.pre.textContent = JSON.stringify(value, null, 2);
  }
}

function renderPlayer(player) {
  const view = views.get(player.name) ?? createPlayerView(player.name);
  view.dot.classList.toggle("on", player.connected);
  view.tag.textContent = player.source === "local" ? "local" : "remote";
  const lag =
    player.ageMs !== null ? ` · last msg ${player.ageMs} ms ago` : "";
  view.stats.textContent = `${player.received} msg${lag}`;
  view.error.hidden = player.connected || !player.error;
  view.error.textContent = player.error ?? "";
  renderBlocks(view, player.state);
}

function renderSnapshot(players) {
  const list = Object.values(players);
  const online = list.filter((p) => p.connected).length;
  $("summary").textContent = `${online}/${list.length} player(s) online`;
  list.forEach(renderPlayer);
}

// EventSource reconnects automatically, no retry logic needed
const events = new EventSource("/events");
events.addEventListener("open", () => $("server-dot").classList.add("on"));
events.addEventListener("error", () => $("server-dot").classList.remove("on"));
events.addEventListener("snapshot", (event) =>
  renderSnapshot(JSON.parse(event.data)),
);
