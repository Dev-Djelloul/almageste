/* Lecteur temporel : déplaçable sur la page et réductible en un bouton « horloge Live ».
   La position et l'état sont mémorisés dans le navigateur quand c'est possible. */

const STORE = "almageste-timebar";
const read = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
const write = state => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* navigation privée */ } };

export function setupTimeDock(hero, timebar) {
  const state = read();
  timebar.insertAdjacentHTML("afterbegin", '<span class="tb-grip" title="Glisser pour déplacer · double-clic : remettre en place">⠿</span>');
  timebar.insertAdjacentHTML("beforeend", '<button type="button" class="tb-btn tb-min" title="Réduire en bouton" aria-label="Réduire la barre du temps">–</button>');

  const dock = document.createElement("button");
  dock.type = "button";
  dock.className = "hero-timedock";
  dock.title = "Afficher la barre du temps (glisser pour déplacer)";
  dock.setAttribute("aria-label", "Afficher la barre du temps");
  dock.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg><span class="dock-live">LIVE</span>';
  hero.appendChild(dock);

  /* La position est gardée en proportion de la place libre : elle reste valable si la fenêtre change. */
  function place(el, spot) {
    if (!spot) { el.classList.remove("is-moved"); el.style.left = el.style.top = ""; return; }
    const w = el.offsetWidth, h = el.offsetHeight;
    if (!w) return;
    el.classList.add("is-moved");
    el.style.left = 6 + spot.x * Math.max(hero.clientWidth - w - 12, 0) + "px";
    el.style.top = 6 + spot.y * Math.max(hero.clientHeight - h - 12, 0) + "px";
  }
  const replace = () => { place(timebar, state.bar); place(dock, state.dock); };

  function movable(el, key) {
    let start = null, dragged = false;
    /* Le suivi se fait sur la fenêtre : un geste rapide sort de la barre avant qu'elle ne le voie. */
    const move = e => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.px, dy = e.clientY - start.py;
      if (!dragged && Math.hypot(dx, dy) < 5) return;
      dragged = true;
      el.classList.add("is-dragging");
      const free = (size, room) => Math.max(room - size - 12, 1);
      const clamp = v => Math.min(Math.max(v, 0), 1);
      state[key] = { x: clamp((start.x + dx - 6) / free(el.offsetWidth, hero.clientWidth)), y: clamp((start.y + dy - 6) / free(el.offsetHeight, hero.clientHeight)) };
      place(el, state[key]);
    };
    const end = () => {
      if (start && dragged) write(state);
      start = null;
      el.classList.remove("is-dragging");
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", end);
      removeEventListener("pointercancel", end);
    };
    el.addEventListener("pointerdown", e => {
      e.stopPropagation();
      dragged = false;
      const button = e.target.closest("button");
      if (e.button || (button && button !== el)) return;
      const box = el.getBoundingClientRect(), frame = hero.getBoundingClientRect();
      start = { id: e.pointerId, px: e.clientX, py: e.clientY, x: box.left - frame.left, y: box.top - frame.top };
      addEventListener("pointermove", move);
      addEventListener("pointerup", end);
      addEventListener("pointercancel", end);
    });
    /* un glissement ne doit pas déclencher le clic */
    el.addEventListener("click", e => { if (dragged) { e.stopImmediatePropagation(); dragged = false; } }, true);
  }
  movable(timebar, "bar");
  movable(dock, "dock");

  function setMini(mini) {
    hero.classList.toggle("timebar-mini", mini);
    replace();
  }
  timebar.querySelector(".tb-min").addEventListener("click", () => { state.mini = true; write(state); setMini(true); });
  dock.addEventListener("click", () => { state.mini = false; write(state); setMini(false); });
  timebar.querySelector(".tb-grip").addEventListener("dblclick", () => { delete state.bar; write(state); replace(); });

  /* Sur un écran étroit, la barre démarre réduite pour laisser toute la hauteur à la fiche. */
  setMini(state.mini !== undefined ? state.mini : hero.clientWidth < 1000);
  new ResizeObserver(replace).observe(hero);
  return { setLive(on) { dock.classList.toggle("is-live", on); } };
}
