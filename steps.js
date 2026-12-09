/* steps.js — Step Image Carousel: 3컷 정지 이미지 슬라이드 뷰어 (skill 2026-12-09 도입본)
 *
 * 정적 이미지 캐러셀.
 * - 자동 인식: techniques/{기술ID}/step1~3.{webp|png|jpg} 존재 여부만 보고 렌더.
 *   3장 모두 로드 성공할 때만 카드를.show하고, 하나라도 없으면 카드 자체를 hidden 유지
 *   (깨진 이미지·빈 박스 금지).
 * - UI: 16:9 스테이지 + 하단 탭(① セットアップ / ② アクション / ③ フィニッシュ)
 *   + 좌우 화살표(◀ ▶, 순환) + 모바일 터치 스와이프 + 「▶ 自動再生」 토글(1.5초 간격 순환).
 *   수동 조작(탭·화살표·스와이프)하면 자동재생은 정지.
 * - app.js renderNode()가 window.renderStepCarousel(nodeId)를 guarded 호출.
 */
(function () {
  "use strict";

  const EXT = ["webp", "png", "jpg"]; // 탐색 순서
  const BASE = "techniques";
  const STEP_LABELS = ["① セットアップ", "② アクション", "③ フィニッシュ"];
  const AUTO_MS = 1500;

  const card = document.querySelector("[data-step-card]");
  if (!card) return;

  const stage = card.querySelector("[data-step-stage]");
  const tabsWrap = card.querySelector("[data-step-tabs]");
  const autoBtn = card.querySelector("[data-step-auto]");
  const prevBtn = card.querySelector("[data-step-prev]");
  const nextBtn = card.querySelector("[data-step-next]");

  let imgs = [];
  let tabs = Array.from(tabsWrap.querySelectorAll("[data-step-tab]"));
  let index = 0;
  let timer = null;

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(url);
      im.onerror = () => reject(new Error("missing: " + url));
      im.src = url;
    });
  }

  // 한 스텝: webp → png → jpg 순으로 첫 번째 로드 성공 확장자 반환
  function probeStep(stepNo, nodeId) {
    return EXT.reduce(
      (chain, ext) => chain.catch(() => loadImage(`${BASE}/${nodeId}/step${stepNo}.${ext}`)),
      Promise.reject(new Error("start"))
    );
  }

  function show(i) {
    if (!imgs.length) return;
    index = ((i % imgs.length) + imgs.length) % imgs.length;
    imgs.forEach((im, k) => im.classList.toggle("active", k === index));
    tabs.forEach((t, k) => {
      t.classList.toggle("active", k === index);
      t.setAttribute("aria-selected", String(k === index));
    });
  }

  function stopAuto() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    autoBtn.setAttribute("aria-pressed", "false");
    autoBtn.textContent = "▶ 自動再生";
  }

  function toggleAuto() {
    if (timer) {
      stopAuto();
      return;
    }
    timer = setInterval(() => show(index + 1), AUTO_MS);
    autoBtn.setAttribute("aria-pressed", "true");
    autoBtn.textContent = "❚❚ 停止";
  }

  function build(found) {
    stage.querySelectorAll("img.step-img").forEach((im) => im.remove());
    imgs = found.map((url, k) => {
      const im = document.createElement("img");
      im.className = "step-img";
      im.src = url;
      im.alt = `${STEP_LABELS[k]} — ステップ${k + 1}`;
      im.draggable = false;
      stage.appendChild(im); // 화살표는 absolute+z-index로 위에 유지
      return im;
    });
  }

  // ── 이벤트 배선 (정적 DOM이므로 초기 1회) ──
  tabs.forEach((t) =>
    t.addEventListener("click", () => {
      stopAuto();
      show(Number(t.dataset.stepTab));
    })
  );
  prevBtn.addEventListener("click", () => {
    stopAuto();
    show(index - 1);
  });
  nextBtn.addEventListener("click", () => {
    stopAuto();
    show(index + 1);
  });
  autoBtn.addEventListener("click", toggleAuto);

  let touchX = null;
  stage.addEventListener(
    "touchstart",
    (e) => {
      touchX = e.changedTouches[0].clientX;
    },
    { passive: true }
  );
  stage.addEventListener(
    "touchend",
    (e) => {
      if (touchX === null) return;
      const dx = e.changedTouches[0].clientX - touchX;
      touchX = null;
      if (Math.abs(dx) < 40) return; // 스와이프 임계값
      stopAuto();
      show(index + (dx < 0 ? 1 : -1));
    },
    { passive: true }
  );

  // ── 외부 진입점: app.js renderNode()가 노드마다 호출 ──
  window.renderStepCarousel = function (nodeId) {
    stopAuto();
    card.hidden = true; // 기본 숨김 — 3장 확인 후에만 노출
    if (!nodeId) return;
    Promise.all([1, 2, 3].map((n) => probeStep(n, nodeId)))
      .then((found) => {
        build(found);
        show(0);
        card.hidden = false;
      })
      .catch(() => {
        // 하나라도 없으면 카드 유지(hidden) — 빈 박스/깨진 이미지 없음
      });
  };
})();