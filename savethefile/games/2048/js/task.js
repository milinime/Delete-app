(function () {
  var token = new URLSearchParams(window.location.search).get("task");
  var alertBox = document.getElementById("task-alert");

  function setAlert(message, kind) {
    alertBox.textContent = message;
    alertBox.className = "task-alert" + (kind ? " " + kind : "");
  }

  function translate(value) { return typeof window.t === 'function' ? window.t(value) : value; }

  function showRetries(remaining) {
    if (remaining <= 0) {
      setAlert(translate("The file is gone."), "danger");
      return;
    }
    setAlert(translate("Watch out ! You have ") + remaining + translate(" retries pending or the file gets destroyed in the game tab."), "warning");
  }

  if (!token) {
    setAlert(translate("This game link is missing its task token."), "danger");
    return;
  }

  fetch("/api/user/tasks/" + encodeURIComponent(token) + "/game/config", { credentials: "same-origin", cache: "no-store" })
    .then(function (response) { return response.json().then(function (data) { return { ok: response.ok, data: data }; }); })
    .then(function (result) {
      if (!result.ok || result.data.game !== "2048") throw new Error(result.data.error || translate("This game is unavailable."));
      showRetries(Number(result.data.attemptsRemaining || 0));
    })
    .catch(function (error) { setAlert(error.message, "danger"); });

  var exhausted = false;
  window.addEventListener("message", function (event) {
    if (event.origin !== window.location.origin || event.source !== window.parent) return;
    if (event.data && event.data.type === "game-2048-attempts") showRetries(Number(event.data.remaining || 0));
    if (event.data && event.data.type === "game-2048-exhausted") {
      exhausted = true;
      setAlert(translate("The file is gone."), "danger");
      window.dispatchEvent(new CustomEvent("game-2048-stop"));
    }
  });
  window.game2048Exhausted = function () { return exhausted; };
}());
