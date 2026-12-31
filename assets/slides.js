/* EIARI4A 2027 Interactive Slide Deck Presenter (Deck + Scroll + Overview Grid) */
(function () {
    document.addEventListener("DOMContentLoaded", () => {
        const slides = Array.from(document.querySelectorAll(".slide"));
        if (!slides.length) return;

        let mode = "deck";
        let current = 0;

        const style = document.createElement("style");
        style.textContent = `
            body.deck-mode:not(.vut-theme) {
                padding: 20px 20px 84px 20px !important;
                overflow: hidden;
                height: 100vh;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            body.deck-mode:not(.vut-theme) .slide {
                display: none !important;
                width: 100%;
                min-height: calc(100vh - 110px) !important;
                max-height: calc(100vh - 110px);
                overflow-y: auto;
                margin: 0 auto !important;
                padding: 50px 70px !important;
                animation: slideFadeIn 0.2s ease;
            }
            body.deck-mode .slide.active-slide { display: flex !important; }
            @keyframes slideFadeIn {
                from { opacity: 0; transform: translateY(8px); }
                to { opacity: 1; transform: translateY(0); }
            }
            @media (max-width: 768px) {
                body.deck-mode .slide { padding: 28px 22px !important; }
                .slide h1 { font-size: 2.1em !important; }
                .slide h2 { font-size: 1.75em !important; }
                .slide p, .slide ul, .slide ol { font-size: 1.05em !important; }
            }
            .presenter-bar {
                position: fixed; bottom: 14px; left: 50%; transform: translateX(-50%);
                background: rgba(15, 23, 42, 0.94); backdrop-filter: blur(10px);
                border: 1px solid rgba(201, 152, 74, 0.45); border-radius: 999px;
                padding: 8px 16px; display: flex; align-items: center; gap: 8px; z-index: 9999;
                box-shadow: 0 10px 30px rgba(0,0,0,0.45); font-family: 'Inter', 'Segoe UI', sans-serif;
                font-size: 13px; color: #e2e8f0; max-width: 96vw; flex-wrap: wrap; justify-content: center;
            }
            .p-btn {
                background: rgba(255,255,255,0.08); color: #f8fafc;
                border: 1px solid rgba(255,255,255,0.14); border-radius: 999px;
                padding: 5px 12px; cursor: pointer; font-weight: 600; font-size: 12px;
                text-decoration: none; transition: all 0.15s;
            }
            .p-btn:hover { background: #c9984a; color: #001b42; border-color: #c9984a; }
            .p-btn:disabled { opacity: 0.35; cursor: not-allowed; }
            .p-counter { font-weight: 700; color: #c9984a; min-width: 58px; text-align: center; }
            .p-progress-track { position: fixed; top: 0; left: 0; right: 0; height: 4px; background: rgba(255,255,255,0.08); z-index: 9999; }
            .p-progress-fill { height: 100%; background: linear-gradient(90deg, #c9984a, #facc15); transition: width 0.2s ease; }
            #slide-grid-modal {
                display: none; position: fixed; inset: 0; z-index: 10000;
                background: rgba(2, 6, 23, 0.9); backdrop-filter: blur(8px);
                padding: 2rem; overflow-y: auto; font-family: 'Inter', sans-serif;
            }
            #slide-grid-modal.open { display: block; }
            .sg-wrap { max-width: 1100px; margin: 0 auto; }
            .sg-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; margin-top: 16px; }
            .sg-card {
                background: linear-gradient(135deg, #002F6E, #0f172a);
                border: 1.5px solid rgba(201,152,74,0.35); border-radius: 12px;
                padding: 16px; cursor: pointer; text-align: left; color: #f8fafc; transition: all 0.15s;
            }
            .sg-card:hover, .sg-card.active { border-color: #facc15; transform: translateY(-2px); }
            @media print {
                .presenter-bar, .p-progress-track, #slide-grid-modal { display: none !important; }
                body.deck-mode { display: block !important; overflow: visible !important; height: auto !important; padding: 0 !important; }
                body.deck-mode .slide { display: flex !important; max-height: none !important; page-break-after: always; }
            }
        `;
        document.head.appendChild(style);

        const progTrack = document.createElement("div");
        progTrack.className = "p-progress-track";
        progTrack.innerHTML = `<div class="p-progress-fill" id="slide-prog"></div>`;
        document.body.appendChild(progTrack);

        const gridModal = document.createElement("div");
        gridModal.id = "slide-grid-modal";
        const gridCards = slides.map((s, i) => {
            const h = s.querySelector("h1, h2, h3");
            const lbl = h ? h.textContent.trim().slice(0, 68) : `Slide ${i + 1}`;
            return `<button type="button" class="sg-card" data-sjump="${i}"><div style="color:#c9984a;font-size:11px;font-weight:700;margin-bottom:6px;">SLIDE ${i + 1}</div><div style="font-size:14px;font-weight:700;line-height:1.35;">${lbl}</div></button>`;
        }).join("");
        gridModal.innerHTML = `<div class="sg-wrap"><div style="display:flex;justify-content:space-between;align-items:center;"><h2 style="color:#c9984a;font-size:20px;margin:0;border:none;padding:0;">Slide Overview (${slides.length} Slides)</h2><button id="sg-close" class="p-btn">Close (Esc)</button></div><div class="sg-grid">${gridCards}</div></div>`;
        document.body.appendChild(gridModal);

        const bar = document.createElement("div");
        bar.className = "presenter-bar";
        bar.innerHTML = `
            <a href="../../index.html" class="p-btn">← Home</a>
            <button id="s-prev" class="p-btn" title="Previous (←)">← Prev</button>
            <span id="s-counter" class="p-counter">1 / ${slides.length}</span>
            <button id="s-next" class="p-btn" title="Next (→ / Space)">Next →</button>
            <button id="s-grid" class="p-btn" title="Slide Overview (G)">Grid</button>
            <button id="s-mode" class="p-btn">Scroll View</button>
            <button id="s-fs" class="p-btn" title="Fullscreen (F)">Fullscreen</button>
            <button id="s-print" class="p-btn">PDF</button>
        `;
        document.body.appendChild(bar);

        const prevBtn = document.getElementById("s-prev");
        const nextBtn = document.getElementById("s-next");
        const counter = document.getElementById("s-counter");
        const modeBtn = document.getElementById("s-mode");
        const progFill = document.getElementById("slide-prog");

        function update() {
            document.body.classList.toggle("deck-mode", mode === "deck");
            slides.forEach((s, i) => s.classList.toggle("active-slide", i === current));
            gridModal.querySelectorAll(".sg-card").forEach((c, i) => c.classList.toggle("active", i === current));
            counter.textContent = `${current + 1} / ${slides.length}`;
            prevBtn.disabled = (mode === "deck" && current === 0);
            nextBtn.disabled = (mode === "deck" && current === slides.length - 1);
            modeBtn.textContent = mode === "deck" ? "Scroll View" : "Deck View";
            progFill.style.width = `${((current + 1) / slides.length) * 100}%`;
            if (mode === "deck") slides[current].scrollTop = 0;
        }

        function go(delta) {
            if (mode !== "deck") return;
            current = Math.max(0, Math.min(slides.length - 1, current + delta));
            update();
        }

        prevBtn.addEventListener("click", () => go(-1));
        nextBtn.addEventListener("click", () => go(1));
        document.getElementById("s-grid").addEventListener("click", () => gridModal.classList.toggle("open"));
        document.getElementById("sg-close").addEventListener("click", () => gridModal.classList.remove("open"));
        gridModal.querySelectorAll("[data-sjump]").forEach((btn) => {
            btn.addEventListener("click", () => {
                current = parseInt(btn.dataset.sjump, 10);
                mode = "deck";
                gridModal.classList.remove("open");
                update();
            });
        });
        modeBtn.addEventListener("click", () => {
            mode = (mode === "deck") ? "scroll" : "deck";
            update();
            if (mode === "scroll") slides[current].scrollIntoView({ behavior: "smooth" });
        });
        document.getElementById("s-fs").addEventListener("click", () => {
            if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
            else document.exitFullscreen?.();
        });
        document.getElementById("s-print").addEventListener("click", () => window.print());

        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape") { gridModal.classList.remove("open"); return; }
            if (e.key.toLowerCase() === "g" && !e.ctrlKey && !e.metaKey) {
                gridModal.classList.toggle("open"); return;
            }
            if (gridModal.classList.contains("open")) return;
            if (e.key === "ArrowRight" || e.key === "PageDown" || (e.key === " " && mode === "deck")) {
                e.preventDefault(); go(1);
            } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
                e.preventDefault(); go(-1);
            } else if (e.key === "Home" && mode === "deck") { current = 0; update(); }
            else if (e.key === "End" && mode === "deck") { current = slides.length - 1; update(); }
            else if (e.key.toLowerCase() === "f" && !e.ctrlKey && !e.metaKey) {
                if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
                else document.exitFullscreen?.();
            }
        });

        let touchX = null;
        document.addEventListener("touchstart", (e) => { touchX = e.changedTouches[0].screenX; }, { passive: true });
        document.addEventListener("touchend", (e) => {
            if (touchX === null || mode !== "deck") return;
            const diff = e.changedTouches[0].screenX - touchX;
            if (Math.abs(diff) > 55) go(diff < 0 ? 1 : -1);
            touchX = null;
        }, { passive: true });

        update();
    });
})();
