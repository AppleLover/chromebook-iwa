const get = (id) => document.getElementById(id);

const tabs = [];
const address = get("address");
const status = get("status");

let activeTab;

function showStatus(tab, message) {
  tab.message = message;
  if (tab === activeTab) status.textContent = message;
}

function selectTab(tab) {
  activeTab = tab;

  for (const item of tabs) {
    const selected = item === tab;
    item.group.classList.toggle("active", selected);
    item.select.setAttribute("aria-pressed", String(selected));
    item.frame.hidden = !selected || !item.url;
  }

  address.value = tab.url;
  status.textContent = tab.message;
  get("welcome").hidden = Boolean(tab.url);
}

function closeTab(tab) {
  const index = tabs.indexOf(tab);
  tabs.splice(index, 1);
  tab.frame.remove();
  tab.group.remove();

  if (tabs.length === 0) {
    createTab();
  } else if (tab === activeTab) {
    selectTab(tabs[Math.min(index, tabs.length - 1)]);
  }
}

function createTab() {
  const frame = document.createElement("controlledframe");
  frame.setAttribute("partition", "persist:orbit");
  frame.setAttribute("allow", "fullscreen *; gamepad *; autoplay *");
  frame.hidden = true;

  const group = document.createElement("div");
  group.className = "tab";

  const select = document.createElement("button");
  select.textContent = "New tab";

  const close = document.createElement("button");
  close.textContent = "×";
  close.setAttribute("aria-label", "Close tab");

  const tab = { frame, group, select, url: "", message: "" };
  tabs.push(tab);

  select.onclick = () => selectTab(tab);
  close.onclick = () => closeTab(tab);

  frame.addEventListener("loadcommit", (event) => {
    if (!event.isTopLevel) return;

    let url;
    try {
      url = new URL(event.url);
    } catch {
      return;
    }

    if (!["https:", "http:"].includes(url.protocol)) return;

    tab.url = url.href;
    select.textContent = url.hostname;
    select.title = url.hostname;
    showStatus(tab, "");

    if (tab === activeTab && document.activeElement !== address) {
      address.value = tab.url;
    }
  });

  frame.addEventListener("loadabort", (event) => {
    if (!event.isTopLevel || event.reason === "ERR_ABORTED") return;
    showStatus(tab, `Page load failed: ${event.reason || "unknown error"}`);
  });

frame.addEventListener("permissionrequest", (event) => {
  const details = event.permissionRequest ?? event;
  const request = details.request;
  if (!request) return;

  const permission = String(details.permission).toLowerCase();
  const action = {
    pointerlock: "capture your mouse",
    fullscreen: "enter fullscreen"
  }[permission];

  const source = request.origin || request.url || event.url;
  let origin;
  try {
    origin = new URL(source).origin;
  } catch {
    // Chrome may omit the requesting origin.
  }

  if (tab === activeTab && action && origin &&
      window.confirm(`Allow ${origin} to ${action}?`)) {
    request.allow();
  } else if (typeof request.deny === "function") {
    request.deny();
  } else {
    request.cancel();
  }
});

    const site = event.url ? new URL(event.url).origin : "This tab";
    if (window.confirm(`${site} requests ${permission}. Allow it?`)) {
      event.request.allow();
    } else {
      event.request.deny();
    }
  });

  frame.addEventListener("newwindow", (event) => {
    if (!/^https?:\/\//i.test(event.targetUrl)) return;

    event.preventDefault();
    const next = createTab();
    next.url = event.targetUrl;
    selectTab(next);
    event.window.attach(next.frame);
  });

  group.append(select, close);
  get("tabs").append(group);
  get("pages").append(frame);

  if (typeof frame.back !== "function") {
    tab.message = "Open the installed IWA to use Controlled Frames.";
  }

  selectTab(tab);
  address.focus();
  return tab;
}

get("new-tab").onclick = createTab;

get("toolbar").addEventListener("submit", (event) => {
  event.preventDefault();

  const input = address.value.trim();
  if (!input || typeof activeTab.frame.back !== "function") return;

  try {
    const hasScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(input);
    const url = new URL(hasScheme ? input : `https://${input}`);

    if (!["https:", "http:"].includes(url.protocol)) {
      throw new Error("Unsupported protocol");
    }

    activeTab.url = url.href;
    showStatus(activeTab, "");
    selectTab(activeTab);
    activeTab.frame.src = url.href;
    activeTab.frame.focus();
  } catch {
    showStatus(activeTab, "Enter an HTTP or HTTPS website address.");
  }
});

for (const action of ["back", "forward", "reload"]) {
  get(action).onclick = async () => {
    const tab = activeTab;
    if (!tab.url) return;

    try {
      await tab.frame[action]();
    } catch {
      showStatus(tab, "That navigation is unavailable.");
    }
  };
}

get("fullscreen").onclick = async () => {
  try {
    await document.documentElement.requestFullscreen();
  } catch {
    showStatus(activeTab, "Chrome could not enter fullscreen.");
  }
};

get("exit-fullscreen").onclick = () => document.exitFullscreen();

document.addEventListener("fullscreenchange", () => {
  get("exit-fullscreen").hidden = !document.fullscreenElement;
});

createTab();
