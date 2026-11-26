"use strict";

(() => {
  const statusText = document.querySelector("#header-status-text");
  const statusDot = document.querySelector(".header-status .status-dot");
  const defaultStatus = "hamburg probably eating or playing ";
  const badmintonTrigger = document.querySelector("#badminton-trigger");
  const badmintonOverlay = document.querySelector("#badminton-overlay");
  const badmintonCanvas = document.querySelector("#badminton-canvas");
  const badmintonClose = document.querySelector("#badminton-close");
  const panicOverlay = document.querySelector("#panic-overlay");
  const panicClose = document.querySelector("#panic-close");
  const hero = document.querySelector(".home-hero");
  const sticker = document.querySelector(".hero-sticker");
  const gameContext = badmintonCanvas.getContext("2d");
  const gameWidth = badmintonCanvas.width;
  const gameHeight = badmintonCanvas.height;
  const game = {
    ballX: gameWidth / 2,
    ballY: gameHeight / 2,
    ballSpeedX: 3,
    ballSpeedY: 2,
    playerY: gameHeight / 2,
    botY: gameHeight / 2,
    animation: 0
  };
  let badmintonClicks = 0;
  let panicSequence = "";
  let lastFocusedElement;
  let stickerX = 0;
  let stickerY = 0;
  let orientationX = 0;
  let orientationY = 0;
  let orientationPermissionRequested = false;

  function updateBattery(battery) {
    const level = Math.round(battery.level * 100);
    badmintonTrigger.hidden = battery.charging || level < 20;

    if (battery.charging) {
      statusText.textContent = `charging at ${level}% nice`;
      statusDot.classList.remove("is-low-battery");
    } else if (level < 20) {
      statusText.textContent = `your battery is at ${level}% maybe find a charger first`;
      statusDot.classList.add("is-low-battery");
    } else {
      statusText.textContent = defaultStatus;
      statusDot.classList.remove("is-low-battery");
    }
  }

  if (typeof navigator.getBattery === "function") {
    navigator.getBattery()
      .then((battery) => {
        updateBattery(battery);
        battery.addEventListener("levelchange", () => updateBattery(battery));
        battery.addEventListener("chargingchange", () => updateBattery(battery));
      })
      .catch(() => {});
  }

  if (hero && sticker) {
    function setStickerTransform() {
      sticker.style.transform =
        `translate3d(${stickerX}px, ${stickerY}px, 0) ` +
        `rotateX(${orientationY}deg) rotateY(${orientationX}deg) rotate(3deg)`;
    }

    hero.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") return;

      const bounds = sticker.getBoundingClientRect();
      const deltaX = event.clientX - (bounds.left + bounds.width / 2);
      const deltaY = event.clientY - (bounds.top + bounds.height / 2);
      const distance = Math.hypot(deltaX, deltaY);
      const pull = distance === 0 ? 0 : Math.min(1, 10 / distance);

      stickerX = deltaX * pull;
      stickerY = deltaY * pull;
      setStickerTransform();
    });

    hero.addEventListener("pointerleave", () => {
      stickerX = 0;
      stickerY = 0;
      setStickerTransform();
    });

    function listenForOrientation() {
      window.addEventListener("deviceorientation", (event) => {
        orientationX = Math.max(-3, Math.min(3, (event.gamma || 0) / 10));
        orientationY = Math.max(-3, Math.min(3, (event.beta || 0) / 15));
        setStickerTransform();
      });
    }

    const orientationEvent = window.DeviceOrientationEvent;
    if (typeof orientationEvent?.requestPermission === "function") {
      sticker.addEventListener("pointerdown", (event) => {
        if (event.pointerType !== "touch" || orientationPermissionRequested) return;
        orientationPermissionRequested = true;
        orientationEvent.requestPermission()
          .then((permission) => {
            if (permission === "granted") listenForOrientation();
          })
          .catch(() => {});
      });
    } else {
      listenForOrientation();
    }
  }

  function drawGame() {
    if (!gameContext) return;

    const styles = getComputedStyle(document.documentElement);
    const green = styles.getPropertyValue("--green").trim();
    const white = styles.getPropertyValue("--white").trim();
    const paddleHeight = 54;
    const paddleWidth = 8;

    gameContext.clearRect(0, 0, gameWidth, gameHeight);
    gameContext.fillStyle = green;
    gameContext.fillRect(18, game.playerY - paddleHeight / 2, paddleWidth, paddleHeight);
    gameContext.fillRect(gameWidth - 26, game.botY - paddleHeight / 2, paddleWidth, paddleHeight);
    gameContext.beginPath();
    gameContext.arc(game.ballX, game.ballY, 7, 0, Math.PI * 2);
    gameContext.fillStyle = white;
    gameContext.fill();

    game.ballX += game.ballSpeedX;
    game.ballY += game.ballSpeedY;
    game.botY += (game.ballY - game.botY) * 0.055;

    if (game.ballY <= 7 || game.ballY >= gameHeight - 7) game.ballSpeedY *= -1;

    if (
      game.ballSpeedX < 0 &&
      game.ballX <= 28 &&
      Math.abs(game.ballY - game.playerY) <= paddleHeight / 2
    ) {
      game.ballSpeedX *= -1;
    } else if (
      game.ballSpeedX > 0 &&
      game.ballX >= gameWidth - 28 &&
      Math.abs(game.ballY - game.botY) <= paddleHeight / 2
    ) {
      game.ballSpeedX *= -1;
    }

    if (game.ballX < 0 || game.ballX > gameWidth) {
      const ballPassedLeftPaddle = game.ballX < 0;
      game.ballX = gameWidth / 2;
      game.ballY = gameHeight / 2;
      game.ballSpeedX = ballPassedLeftPaddle ? 3 : -3;
      game.ballSpeedY = Math.random() > 0.5 ? 2 : -2;
    }

    game.animation = requestAnimationFrame(drawGame);
  }

  function setPlayerPosition(event) {
    const bounds = badmintonCanvas.getBoundingClientRect();
    game.playerY = Math.max(
      27,
      Math.min(gameHeight - 27, ((event.clientY - bounds.top) / bounds.height) * gameHeight)
    );
  }

  badmintonCanvas.addEventListener("pointermove", setPlayerPosition);

  function openBadmintonGame() {
    lastFocusedElement = document.activeElement;
    badmintonOverlay.hidden = false;
    requestAnimationFrame(() => badmintonOverlay.classList.add("is-visible"));
    game.ballX = gameWidth / 2;
    game.ballY = gameHeight / 2;
    game.animation = requestAnimationFrame(drawGame);
    badmintonClose.focus();
  }

  function closeBadmintonGame() {
    badmintonOverlay.classList.remove("is-visible");
    cancelAnimationFrame(game.animation);
    window.setTimeout(() => {
      badmintonOverlay.hidden = true;
      lastFocusedElement?.focus();
    }, 450);
  }

  badmintonTrigger.addEventListener("click", () => {
    badmintonClicks += 1;
    if (badmintonClicks < 3) return;

    badmintonClicks = 0;
    openBadmintonGame();
  });
  badmintonClose.addEventListener("click", closeBadmintonGame);
  badmintonOverlay.addEventListener("click", (event) => {
    if (event.target === badmintonOverlay) closeBadmintonGame();
  });

  function openPanicOverlay() {
    lastFocusedElement = document.activeElement;
    panicOverlay.hidden = false;
    requestAnimationFrame(() => panicOverlay.classList.add("is-visible"));
    panicClose.focus();
  }

  function closePanicOverlay() {
    panicOverlay.classList.remove("is-visible");
    window.setTimeout(() => {
      panicOverlay.hidden = true;
      lastFocusedElement?.focus();
    }, 450);
  }

  panicClose.addEventListener("click", closePanicOverlay);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (!badmintonOverlay.hidden) closeBadmintonGame();
      if (!panicOverlay.hidden) closePanicOverlay();
      panicSequence = "";
    }

    if (!panicOverlay.hidden || !badmintonOverlay.hidden) return;
    if (event.ctrlKey || event.altKey || event.metaKey || event.key.length !== 1) {
      panicSequence = "";
      return;
    }

    panicSequence += event.key.toLowerCase();
    if (panicSequence.endsWith("panic")) {
      panicSequence = "";
      openPanicOverlay();
    } else if (!"panic".startsWith(panicSequence)) {
      panicSequence = event.key.toLowerCase() === "p" ? "p" : "";
    }
  });
})();
