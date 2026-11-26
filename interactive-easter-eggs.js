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
  const gameGreen = getComputedStyle(document.documentElement).getPropertyValue("--green").trim();
  const keysPressed = {};
  const badmintonControlKeys = new Set(["w", "s", "arrowup", "arrowdown"]);
  const game = {
    ballX: gameWidth / 2,
    ballY: gameHeight / 2,
    ballSpeedX: 3,
    ballSpeedY: 2,
    playerOneY: gameHeight / 2,
    playerTwoY: gameHeight / 2,
    scores: [0, 0],
    trail: [],
    animation: 0,
    roundTimeout: 0,
    winnerMessage: "",
    isPlaying: false,
    lastFrameTime: 0
  };
  let badmintonClicks = 0;
  let badmintonCloseTimeout = 0;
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

  function resetBall(direction) {
    game.ballX = gameWidth / 2;
    game.ballY = gameHeight / 2;
    game.ballSpeedX = direction;
    game.ballSpeedY = Math.random() > 0.5 ? 2 : -2;
    game.trail = [];
  }

  function awardPoint(playerIndex) {
    game.scores[playerIndex] += 1;
    if (game.scores[playerIndex] < 7) {
      resetBall(playerIndex === 0 ? -3 : 3);
      return;
    }

    const winner = playerIndex === 0 ? "left" : "right";
    game.winnerMessage = `${winner} player wins the rally`;
    resetBall(0);
    game.ballSpeedY = 0;
    game.roundTimeout = window.setTimeout(() => {
      game.scores = [0, 0];
      game.winnerMessage = "";
      game.playerOneY = gameHeight / 2;
      game.playerTwoY = gameHeight / 2;
      resetBall(Math.random() > 0.5 ? 3 : -3);
      game.lastFrameTime = 0;
      game.roundTimeout = 0;
    }, 2000);
  }

  function drawGame(timestamp = 0) {
    if (!gameContext || !game.isPlaying) return;

    const paddleHeight = 54;
    const paddleWidth = 8;
    const elapsed = game.lastFrameTime ? Math.min(timestamp - game.lastFrameTime, 32) : 16.67;
    game.lastFrameTime = timestamp;

    gameContext.clearRect(0, 0, gameWidth, gameHeight);
    gameContext.fillStyle = gameGreen;
    gameContext.font = '700 18px "Inter", sans-serif';
    gameContext.textAlign = "center";
    gameContext.textBaseline = "top";
    gameContext.fillText(`${game.scores[0]} : ${game.scores[1]}`, gameWidth / 2, 12);
    gameContext.fillRect(18, game.playerOneY - paddleHeight / 2, paddleWidth, paddleHeight);
    gameContext.fillRect(gameWidth - 26, game.playerTwoY - paddleHeight / 2, paddleWidth, paddleHeight);

    for (let index = 0; index < game.trail.length; index += 1) {
      const point = game.trail[index];
      gameContext.beginPath();
      gameContext.arc(point.x, point.y, 3 + index * 0.6, 0, Math.PI * 2);
      gameContext.fillStyle = `rgba(230, 255, 0, ${(index + 1) / game.trail.length * 0.22})`;
      gameContext.fill();
    }

    gameContext.beginPath();
    gameContext.arc(game.ballX, game.ballY, 7, 0, Math.PI * 2);
    gameContext.fillStyle = "#E6FF00";
    gameContext.fill();
    gameContext.strokeStyle = gameGreen;
    gameContext.lineWidth = 1;
    gameContext.stroke();

    if (game.winnerMessage) {
      gameContext.fillStyle = gameGreen;
      gameContext.font = '700 15px "Inter", sans-serif';
      gameContext.textBaseline = "middle";
      gameContext.fillText(game.winnerMessage, gameWidth / 2, gameHeight / 2);
    } else {
      const playerOneMovement = (keysPressed.w ? -1 : 0) + (keysPressed.s ? 1 : 0);
      const playerTwoMovement = (keysPressed.arrowup ? -1 : 0) + (keysPressed.arrowdown ? 1 : 0);
      const movement = elapsed * 0.32;

      game.playerOneY = Math.max(
        paddleHeight / 2,
        Math.min(gameHeight - paddleHeight / 2, game.playerOneY + playerOneMovement * movement)
      );
      game.playerTwoY = Math.max(
        paddleHeight / 2,
        Math.min(gameHeight - paddleHeight / 2, game.playerTwoY + playerTwoMovement * movement)
      );

      game.trail.push({ x: game.ballX, y: game.ballY });
      if (game.trail.length > 5) game.trail.shift();

      game.ballX += game.ballSpeedX;
      game.ballY += game.ballSpeedY;

      if (game.ballY <= 7 || game.ballY >= gameHeight - 7) game.ballSpeedY *= -1;

      if (
        game.ballSpeedX < 0 &&
        game.ballX <= 28 &&
        Math.abs(game.ballY - game.playerOneY) <= paddleHeight / 2
      ) {
        game.ballSpeedX *= -1;
      } else if (
        game.ballSpeedX > 0 &&
        game.ballX >= gameWidth - 28 &&
        Math.abs(game.ballY - game.playerTwoY) <= paddleHeight / 2
      ) {
        game.ballSpeedX *= -1;
      }

      if (game.ballX < 0) {
        awardPoint(1);
      } else if (game.ballX > gameWidth) {
        awardPoint(0);
      }
    }

    game.animation = requestAnimationFrame(drawGame);
  }

  function setPlayerPosition(event) {
    if (!game.isPlaying || game.winnerMessage) return;

    const bounds = badmintonCanvas.getBoundingClientRect();
    const position = Math.max(
      27,
      Math.min(gameHeight - 27, ((event.clientY - bounds.top) / bounds.height) * gameHeight)
    );

    if (event.clientX < bounds.left + bounds.width / 2) {
      game.playerOneY = position;
    } else {
      game.playerTwoY = position;
    }
  }

  badmintonCanvas.addEventListener("pointerdown", setPlayerPosition);
  badmintonCanvas.addEventListener("pointermove", setPlayerPosition);

  function openBadmintonGame() {
    if (badmintonCloseTimeout) window.clearTimeout(badmintonCloseTimeout);
    badmintonCloseTimeout = 0;
    lastFocusedElement = document.activeElement;
    badmintonOverlay.hidden = false;
    requestAnimationFrame(() => badmintonOverlay.classList.add("is-visible"));
    game.isPlaying = true;
    game.scores = [0, 0];
    game.playerOneY = gameHeight / 2;
    game.playerTwoY = gameHeight / 2;
    game.winnerMessage = "";
    if (game.roundTimeout) window.clearTimeout(game.roundTimeout);
    game.roundTimeout = 0;
    game.lastFrameTime = 0;
    resetBall(3);
    game.animation = requestAnimationFrame(drawGame);
    badmintonClose.focus();
  }

  function closeBadmintonGame() {
    if (!game.isPlaying) return;

    game.isPlaying = false;
    for (const key of Object.keys(keysPressed)) delete keysPressed[key];
    if (game.roundTimeout) window.clearTimeout(game.roundTimeout);
    game.roundTimeout = 0;
    badmintonOverlay.classList.remove("is-visible");
    cancelAnimationFrame(game.animation);
    badmintonCloseTimeout = window.setTimeout(() => {
      badmintonOverlay.hidden = true;
      badmintonCloseTimeout = 0;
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

  function clearPressedKeys() {
    for (const key of Object.keys(keysPressed)) delete keysPressed[key];
  }

  window.addEventListener("blur", clearPressedKeys);
  document.addEventListener("keyup", (event) => {
    const key = event.key.toLowerCase();
    if (game.isPlaying && badmintonControlKeys.has(key)) event.preventDefault();
    delete keysPressed[key];
  });

  panicClose.addEventListener("click", closePanicOverlay);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (!badmintonOverlay.hidden) closeBadmintonGame();
      if (!panicOverlay.hidden) closePanicOverlay();
      panicSequence = "";
    }

    const key = event.key.toLowerCase();
    if (game.isPlaying && badmintonControlKeys.has(key)) {
      event.preventDefault();
      keysPressed[key] = true;
      panicSequence = "";
      return;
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
