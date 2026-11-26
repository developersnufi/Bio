"use strict";

const connectButton = document.querySelector("#usb-connect");
const cardsContainer = document.querySelector("#usb-cards");
const message = document.querySelector("#usb-message");
const deviceCards = new Map();
let fallbackCard;

function showMessage(text) {
  message.textContent = text;
  message.hidden = false;
}

function clearMessage() {
  message.textContent = "";
  message.hidden = true;
}

function formatId(value) {
  return `0x${value.toString(16).padStart(4, "0")}`;
}

function getDeviceKey(device) {
  const identity = device.serialNumber || `${device.vendorId}-${device.productId}`;
  return `${device.vendorId}-${device.productId}-${identity}`;
}

function hasAdbInterface(device) {
  return (device.configurations || []).some((configuration) =>
    configuration.interfaces.some((usbInterface) =>
      usbInterface.alternates.some((alternate) =>
        alternate.interfaceClass === 255 &&
        alternate.interfaceSubclass === 66 &&
        alternate.interfaceProtocol === 1
      )
    )
  );
}

function addTag(list, text, extraClass = "") {
  const tag = document.createElement("span");
  tag.className = extraClass ? `tag ${extraClass}` : "tag";
  tag.textContent = text;
  list.append(tag);
}

function dismissCard(card, onDismiss) {
  card.classList.remove("is-visible");
  card.classList.add("is-leaving");

  let removed = false;
  const remove = () => {
    if (removed) return;
    removed = true;
    card.remove();
    onDismiss();
  };

  card.addEventListener("transitionend", remove, { once: true });
  window.setTimeout(remove, 500);
}

function createCard({ title, description, details, badge, onDisconnect }) {
  const card = document.createElement("article");
  card.className = "usb-card";

  const content = document.createElement("div");
  content.className = "usb-card-content";

  const heading = document.createElement("h2");
  heading.textContent = title;

  const copy = document.createElement("p");
  copy.textContent = description;

  const tags = document.createElement("div");
  tags.className = "tag-list";
  for (const detail of details) addTag(tags, detail);
  if (badge) addTag(tags, badge, "usb-adb-tag");

  const disconnect = document.createElement("button");
  disconnect.className = "button button-secondary";
  disconnect.type = "button";
  disconnect.textContent = "disconnect";
  disconnect.addEventListener("click", onDisconnect);

  content.append(heading, copy, tags);
  card.append(content, disconnect);
  cardsContainer.prepend(card);
  requestAnimationFrame(() => card.classList.add("is-visible"));
  return card;
}

function addDeviceCard(device) {
  const key = getDeviceKey(device);
  if (deviceCards.has(key)) return;

  const productName = (device.productName || "mystery hardware").toLowerCase();
  const manufacturerName = (device.manufacturerName || "mystery hardware").toLowerCase();
  const adbDetected = hasAdbInterface(device);
  let card;

  card = createCard({
    title: `oh nice a ${productName} just plugged in`,
    description: `looks like you connected a ${manufacturerName} device relax im not gonna flash a custom kernel on it right now probably${adbDetected ? " usb debugging is on too brave choice" : ""}`,
    details: [
      `vendor ${formatId(device.vendorId)}`,
      `product ${formatId(device.productId)}`
    ],
    badge: adbDetected ? "adb interface detected" : "",
    onDisconnect: async () => {
      try {
        if (device.opened) await device.close();
      } catch {
        showMessage("could not disconnect from usb device");
        return;
      }

      deviceCards.delete(key);
      dismissCard(card, clearMessage);
    }
  });

  deviceCards.set(key, card);
  clearMessage();
}

function addFallbackCard() {
  if (fallbackCard?.isConnected) return;

  const platform = (navigator.platform || "unknown device").toLowerCase();
  const resolution = `${window.screen.width} x ${window.screen.height}`;
  const cores = navigator.hardwareConcurrency || "unknown";

  fallbackCard = createCard({
    title: "usb mystery mode",
    description: "your browser wont let me talk to usb ports directly so heres what i could guess about your current device instead",
    details: [
      `platform ${platform}`,
      `screen ${resolution}`,
      `cpu cores ${cores}`
    ],
    onDisconnect: () => {
      dismissCard(fallbackCard, clearMessage);
    }
  });
  clearMessage();
}

connectButton.addEventListener("click", async () => {
  clearMessage();

  if (!("usb" in navigator)) {
    addFallbackCard();
    return;
  }

  try {
    const device = await navigator.usb.requestDevice({ filters: [] });
    let openFailed = false;
    if (!device.opened) {
      try {
        await device.open();
      } catch {
        openFailed = true;
      }
    }
    addDeviceCard(device);
    if (openFailed) showMessage("could not open usb device");
  } catch (error) {
    if (error.name === "NotFoundError") {
      showMessage("no device picked");
      return;
    }
    showMessage("could not connect to usb device");
  }
});

if ("usb" in navigator) {
  navigator.usb.addEventListener("connect", (event) => {
    addDeviceCard(event.device);
  });

  navigator.usb.addEventListener("disconnect", (event) => {
    const key = getDeviceKey(event.device);
    const card = deviceCards.get(key);
    if (!card) return;

    deviceCards.delete(key);
    dismissCard(card, clearMessage);
  });

  navigator.usb.getDevices()
    .then((devices) => devices.forEach(addDeviceCard))
    .catch(() => showMessage("could not check for known usb devices"));
}
