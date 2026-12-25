/* EIARI4A Artificial Intelligence 2027 — Shared UX Engine */
window.EIARI4A_CONFIG = {
    githubRepo: "cnshimba/AI_EIARI4A_2027",
    branch: "main"
};

(function () {
    const PROGRESS_KEY = "eiari4a_2027_completed";
    const QUIZ_KEY = "eiari4a_2027_quizzes";
    const LEFT_SIDEBAR_KEY = "eiari4a_2027_hide_left_sidebar";
    const RIGHT_TOC_KEY = "eiari4a_2027_right_toc_pref";

    function getRootPrefix() {
        return document.documentElement.getAttribute("data-root") || "./";
    }

    function getCompletedSet() {
        try { return new Set(JSON.parse(localStorage.getItem(PROGRESS_KEY) || "[]")); }
        catch (e) { return new Set(); }
    }
    function saveCompletedSet(set) {
        try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(Array.from(set))); } catch (e) {}
    }
    function getQuizScores() {
        try { return JSON.parse(localStorage.getItem(QUIZ_KEY) || "{}"); }
        catch (e) { return {}; }
    }

    window.eiari4aSaveQuizScore = function (weekSlug, pct) {
        const scores = getQuizScores();
        const prev = scores[weekSlug] || 0;
        if (pct >= prev) {
            scores[weekSlug] = pct;
            try { localStorage.setItem(QUIZ_KEY, JSON.stringify(scores)); } catch (e) {}
        }
    };

    /* 1. Theme & Mobile Menus */
    function initThemeAndMenus() {
        const html = document.documentElement;
        const btn = document.getElementById("theme-toggle");
        const sun = document.getElementById("icon-sun");
        const moon = document.getElementById("icon-moon");

        function syncIcons() {
            const isDark = html.classList.contains("dark");
            if (sun) sun.classList.toggle("hidden", !isDark);
            if (moon) moon.classList.toggle("hidden", isDark);
        }
        syncIcons();

        if (btn) {
            btn.addEventListener("click", () => {
                const isDark = html.classList.toggle("dark");
                localStorage.theme = isDark ? "dark" : "light";
                syncIcons();
            });
        }

        const mobileBtn = document.getElementById("mobile-menu-btn");
        const mobileMenu = document.getElementById("mobile-menu");
        if (mobileBtn && mobileMenu) {
            mobileBtn.addEventListener("click", () => mobileMenu.classList.toggle("hidden"));
        }

        // Left Course Sidebar Drawer (mobile/tablet) + Desktop Left/Right Sidebar Toggles
        const drawerOpen = document.getElementById("open-sidebar-btn");
        const drawerClose = document.getElementById("close-sidebar-btn");
        const sidebar = document.getElementById("course-sidebar");
        const overlay = document.getElementById("course-sidebar-overlay");
        function setDrawer(open) {
            if (!sidebar || !overlay) return;
            sidebar.classList.toggle("-translate-x-full", !open);
            overlay.classList.toggle("open", open);
        }
        if (drawerOpen) drawerOpen.addEventListener("click", () => setDrawer(true));
        if (drawerClose) drawerClose.addEventListener("click", () => setDrawer(false));
        if (overlay) overlay.addEventListener("click", () => setDrawer(false));

        // Desktop Left Course Sidebar toggle (persisted in localStorage)
        if (sidebar) {
            const syncLeftState = (hidden) => {
                html.classList.toggle("sidebar-left-hidden", hidden);
                try { localStorage.setItem(LEFT_SIDEBAR_KEY, hidden ? "1" : "0"); } catch (e) {}
                const desktopBtn = document.getElementById("toggle-left-sidebar-btn");
                if (desktopBtn) {
                    desktopBtn.classList.toggle("is-active", !hidden);
                    desktopBtn.setAttribute("aria-pressed", String(!hidden));
                    desktopBtn.title = hidden ? "Show Course Modules menu" : "Hide Course Modules menu";
                    const lbl = desktopBtn.querySelector("span");
                    if (lbl) lbl.textContent = hidden ? "Show Menu" : "Hide Menu";
                }
            };

            // Add subtle collapse button in desktop sidebar header
            const sidebarHeader = sidebar.querySelector(":scope > div:first-child");
            if (sidebarHeader && !document.getElementById("collapse-left-sidebar-btn")) {
                const colBtn = document.createElement("button");
                colBtn.id = "collapse-left-sidebar-btn";
                colBtn.type = "button";
                colBtn.className = "hidden lg:inline-flex items-center justify-center p-1 rounded-lg text-slate-400 hover:text-primary dark:hover:text-amber-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer transition-colors";
                colBtn.title = "Hide Course Modules menu";
                colBtn.setAttribute("aria-label", "Hide Course Modules menu");
                colBtn.innerHTML = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 19l-7-7 7-7m8 14l-7-7 7-7"/></svg>`;
                colBtn.addEventListener("click", () => syncLeftState(true));
                sidebarHeader.appendChild(colBtn);
            }

            // Inject desktop toggle button in the top breadcrumb bar right beside mobile open-sidebar-btn
            if (drawerOpen && drawerOpen.parentNode && !document.getElementById("toggle-left-sidebar-btn")) {
                const leftBtn = document.createElement("button");
                leftBtn.id = "toggle-left-sidebar-btn";
                leftBtn.type = "button";
                leftBtn.className = "hidden lg:inline-flex sidebar-toggle-btn no-print";
                leftBtn.innerHTML = `<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2" stroke-width="2"/><line x1="9" y1="4" x2="9" y2="20" stroke-width="2"/></svg><span>Hide Menu</span>`;
                leftBtn.addEventListener("click", () => {
                    syncLeftState(!html.classList.contains("sidebar-left-hidden"));
                });
                drawerOpen.insertAdjacentElement("afterend", leftBtn);
            }

            let savedLeftHidden = false;
            try { savedLeftHidden = localStorage.getItem(LEFT_SIDEBAR_KEY) === "1"; } catch (e) {}
            syncLeftState(savedLeftHidden);
        }
    }

    /* 2. Reading Progress Bar + Back-to-Top */
    function initScrollChrome() {
        const bar = document.getElementById("reading-progress");
        const btt = document.createElement("button");
        btt.id = "back-to-top";
        btt.type = "button";
        btt.setAttribute("aria-label", "Back to top");
        btt.className = "p-3 rounded-full bg-primary hover:bg-secondary text-white hover:text-slate-950 shadow-lg border border-secondary/50 cursor-pointer";
        btt.innerHTML = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 15l7-7 7 7"/></svg>`;
        btt.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
        document.body.appendChild(btt);

        window.addEventListener("scroll", () => {
            const h = document.documentElement;
            const max = h.scrollHeight - h.clientHeight;
            if (bar) {
                const pct = max > 0 ? Math.min(100, (h.scrollTop / max) * 100) : 0;
                bar.style.width = pct + "%";
            }
            btt.classList.toggle("visible", h.scrollTop > 420);
        }, { passive: true });
    }

    /* 3. Copy-Code Buttons, Responsive Tables & Image Lightbox */
    function initRichContent() {
        document.querySelectorAll("article pre").forEach((pre) => {
            if (pre.closest(".code-block-wrapper")) return;
            const code = pre.querySelector("code");
            let lang = "code";
            if (code) {
                const m = (code.className || "").match(/language-([a-z0-9+#-]+)/i);
                if (m) lang = m[1];
                else if (code.textContent.includes("import ") || code.textContent.includes("def ")) lang = "python";
                else if (/^(pip|conda|sudo|git|ollama)\s/m.test(code.textContent.trim())) lang = "bash";
            }

            const wrapper = document.createElement("div");
            wrapper.className = "code-block-wrapper";

            const header = document.createElement("div");
            header.className = "code-block-header";
            header.innerHTML = `<span>${lang}</span><button type="button" class="copy-code-btn" aria-label="Copy code"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><span>Copy</span></button>`;

            pre.parentNode.insertBefore(wrapper, pre);
            wrapper.appendChild(header);
            wrapper.appendChild(pre);

            const copyBtn = header.querySelector(".copy-code-btn");
            copyBtn.addEventListener("click", async () => {
                const txt = code ? code.innerText : pre.innerText;
                try { await navigator.clipboard.writeText(txt); }
                catch (e) {
                    const ta = document.createElement("textarea");
                    ta.value = txt; document.body.appendChild(ta); ta.select();
                    document.execCommand("copy"); document.body.removeChild(ta);
                }
                const label = copyBtn.querySelector("span");
                copyBtn.classList.add("copied");
                label.textContent = "Copied!";
                setTimeout(() => { copyBtn.classList.remove("copied"); label.textContent = "Copy"; }, 1800);
            });
        });

        document.querySelectorAll("article table").forEach((tbl) => {
            if (tbl.closest(".table-scroll") || tbl.classList.contains("no-scroll-wrap")) return;
            const wrap = document.createElement("div");
            wrap.className = "table-scroll";
            tbl.parentNode.insertBefore(wrap, tbl);
            wrap.appendChild(tbl);
        });

        // Click-to-zoom Lightbox for diagrams/images
        const imgs = Array.from(document.querySelectorAll("article img:not(.no-zoom)"));
        if (imgs.length > 0) {
            const lb = document.createElement("div");
            lb.id = "img-lightbox";
            lb.innerHTML = `<img src="" alt="Zoomed diagram">`;
            document.body.appendChild(lb);
            const lbImg = lb.querySelector("img");
            lb.addEventListener("click", () => lb.classList.remove("open"));
            document.addEventListener("keydown", (e) => {
                if (e.key === "Escape") lb.classList.remove("open");
            });
            imgs.forEach((im) => {
                im.addEventListener("click", () => {
                    lbImg.src = im.src;
                    lbImg.alt = im.alt || "Diagram";
                    lb.classList.add("open");
                });
            });
        }
    }

    /* 4. Wire Open in Google Colab buttons */
    function initColabLinks() {
        const { githubRepo, branch } = window.EIARI4A_CONFIG;
        document.querySelectorAll("a[data-colab-path]").forEach((a) => {
            const relPath = a.getAttribute("data-colab-path").replace(/^\/+/, "");
            a.href = `https://colab.research.google.com/github/${githubRepo}/blob/${branch}/${relPath}`;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
        });
    }

    /* 5. Auto Sticky "On This Page" TOC + Reading Time */
    function initTocAndReadingTime() {
        const article = document.querySelector("article");
        if (!article) return;

        const rtEl = document.getElementById("reading-time");
        if (rtEl) {
            const words = (article.innerText || "").trim().split(/\s+/).filter(Boolean).length;
            const mins = Math.max(2, Math.round(words / 210));
            rtEl.textContent = `~${mins} min read`;
        }

        const tocList = document.getElementById("toc-list");
        const mobileTocList = document.getElementById("mobile-toc-list");
        const tocSidebar = document.getElementById("toc-sidebar");
        const mobileToc = document.getElementById("mobile-toc");
        if (!tocList) return;

        const headings = Array.from(article.querySelectorAll("h2, h3")).filter(
            (h) => h.textContent.trim().length > 0 && !h.closest(".no-toc")
        );

        if (headings.length < 2) {
            if (tocSidebar) tocSidebar.classList.add("hidden");
            if (mobileToc) mobileToc.classList.add("hidden");
            return;
        }

        const usedIds = new Set();
        headings.forEach((h, i) => {
            if (!h.id) {
                let slug = h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `sec-${i}`;
                let unique = slug, n = 2;
                while (usedIds.has(unique)) { unique = `${slug}-${n++}`; }
                h.id = unique;
            }
            usedIds.add(h.id);
        });

        const buildLinks = (container) => {
            if (!container) return;
            container.innerHTML = "";
            headings.forEach((h) => {
                const a = document.createElement("a");
                a.href = `#${h.id}`;
                a.textContent = h.textContent.trim();
                a.className = "toc-link" + (h.tagName === "H3" ? " toc-sub" : "");
                a.setAttribute("data-target", h.id);
                container.appendChild(a);
            });
        };
        buildLinks(tocList);
        buildLinks(mobileTocList);

        const links = Array.from(tocList.querySelectorAll("a"));
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    const id = entry.target.id;
                    links.forEach((l) => l.classList.toggle("active", l.getAttribute("data-target") === id));
                }
            });
        }, { rootMargin: "-90px 0px -70% 0px", threshold: 0.01 });
        headings.forEach((h) => observer.observe(h));

        // Right "On This Page" TOC Sidebar toggle (persisted in localStorage)
        if (tocSidebar) {
            const html = document.documentElement;
            if (tocSidebar.parentElement) {
                tocSidebar.parentElement.id = "toc-sidebar-layout";
            }

            const isRightVisible = () => {
                if (html.classList.contains("sidebar-right-hidden")) return false;
                if (html.classList.contains("sidebar-right-shown")) return true;
                return window.innerWidth >= 1536; // Tailwind 2xl default
            };

            const applyRightPref = (pref) => {
                // pref: "hide" | "show" | "" (default responsive)
                html.classList.toggle("sidebar-right-hidden", pref === "hide");
                html.classList.toggle("sidebar-right-shown", pref === "show");
                try {
                    if (pref) localStorage.setItem(RIGHT_TOC_KEY, pref);
                    else localStorage.removeItem(RIGHT_TOC_KEY);
                } catch (e) {}

                const rightBtn = document.getElementById("toggle-right-toc-btn");
                if (rightBtn) {
                    const visible = isRightVisible();
                    rightBtn.classList.toggle("is-active", visible);
                    rightBtn.setAttribute("aria-pressed", String(visible));
                    rightBtn.title = visible ? "Hide right On This Page menu" : "Show right On This Page menu";
                    const lbl = rightBtn.querySelector("span");
                    if (lbl) lbl.textContent = visible ? "Hide TOC" : "Show TOC";
                }
            };

            // Add collapse button inside the right TOC header
            const tocHeader = tocSidebar.querySelector(":scope > div:first-child");
            if (tocHeader && !document.getElementById("collapse-right-toc-btn")) {
                tocHeader.className = "flex items-center justify-between gap-2 mb-3";
                const titleText = tocHeader.textContent.trim();
                tocHeader.innerHTML = `<span class="text-xs font-bold uppercase tracking-wider text-slate-400">${titleText}</span>`;
                const closeTocBtn = document.createElement("button");
                closeTocBtn.id = "collapse-right-toc-btn";
                closeTocBtn.type = "button";
                closeTocBtn.className = "p-1 rounded-lg text-slate-400 hover:text-primary dark:hover:text-amber-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer transition-colors";
                closeTocBtn.title = "Hide On This Page menu";
                closeTocBtn.setAttribute("aria-label", "Hide On This Page menu");
                closeTocBtn.innerHTML = `<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 5l7 7-7 7M5 5l7 7-7 7"/></svg>`;
                closeTocBtn.addEventListener("click", () => applyRightPref("hide"));
                tocHeader.appendChild(closeTocBtn);
            }

            // Add desktop toggle button in the top-right action bar (beside Mark Complete / PDF)
            const doneBtn = document.getElementById("mark-done-btn");
            const actionBar = doneBtn ? doneBtn.parentElement : null;
            if (actionBar && !document.getElementById("toggle-right-toc-btn")) {
                const rightBtn = document.createElement("button");
                rightBtn.id = "toggle-right-toc-btn";
                rightBtn.type = "button";
                rightBtn.className = "hidden lg:inline-flex sidebar-toggle-btn no-print";
                rightBtn.innerHTML = `<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2" stroke-width="2"/><line x1="15" y1="4" x2="15" y2="20" stroke-width="2"/></svg><span>Hide TOC</span>`;
                rightBtn.addEventListener("click", () => {
                    applyRightPref(isRightVisible() ? "hide" : "show");
                });
                actionBar.appendChild(rightBtn);
            }

            let savedRightPref = "";
            try { savedRightPref = localStorage.getItem(RIGHT_TOC_KEY) || ""; } catch (e) {}
            applyRightPref(savedRightPref);
            window.addEventListener("resize", () => {
                const rightBtn = document.getElementById("toggle-right-toc-btn");
                if (!rightBtn) return;
                const visible = isRightVisible();
                rightBtn.classList.toggle("is-active", visible);
                const lbl = rightBtn.querySelector("span");
                if (lbl) lbl.textContent = visible ? "Hide TOC" : "Show TOC";
            });
        }
    }

    /* 6. Page Completion Toggle, Sidebar Dots & Dashboard Progress */
    function initProgress() {
        const set = getCompletedSet();
        // Sync sidebar completion dots
        document.querySelectorAll("[data-sidebar-done]").forEach((dot) => {
            const slug = dot.getAttribute("data-sidebar-done");
            dot.classList.toggle("bg-emerald-500", set.has(slug));
            dot.classList.toggle("bg-slate-300", !set.has(slug));
            dot.classList.toggle("dark:bg-slate-600", !set.has(slug));
        });

        const doneBtn = document.getElementById("mark-done-btn");
        if (doneBtn) {
            const pageId = doneBtn.getAttribute("data-page-id");
            const render = () => {
                const curSet = getCompletedSet();
                const done = curSet.has(pageId);
                doneBtn.innerHTML = done
                    ? `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg><span>Completed</span>`
                    : `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" stroke-width="2"/></svg><span>Mark Completed</span>`;
                doneBtn.className = done
                    ? "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                    : "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-secondary transition-colors cursor-pointer";
                document.querySelectorAll(`[data-sidebar-done="${pageId}"]`).forEach((dot) => {
                    dot.classList.toggle("bg-emerald-500", done);
                    dot.classList.toggle("bg-slate-300", !done);
                });
            };
            render();
            doneBtn.addEventListener("click", () => {
                const cur = getCompletedSet();
                if (cur.has(pageId)) cur.delete(pageId); else cur.add(pageId);
                saveCompletedSet(cur);
                render();
            });
        }

        const weekCheckboxes = document.querySelectorAll("[data-week-toggle]");
        if (weekCheckboxes.length > 0) {
            const scores = getQuizScores();
            const updateDashboard = () => {
                const cur = getCompletedSet();
                let doneCount = 0;
                weekCheckboxes.forEach((btn) => {
                    const slug = btn.getAttribute("data-week-toggle");
                    const isDone = cur.has(slug);
                    if (isDone) doneCount++;
                    btn.setAttribute("aria-pressed", isDone ? "true" : "false");
                    btn.innerHTML = isDone
                        ? `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg><span>Done</span>`
                        : `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" stroke-width="2"/></svg><span>Mark Done</span>`;
                    btn.className = isDone
                        ? "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 transition-colors cursor-pointer"
                        : "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300 border border-slate-200 dark:border-slate-600 hover:border-secondary transition-colors cursor-pointer";
                });
                const total = weekCheckboxes.length;
                const pct = Math.round((doneCount / total) * 100);
                const bar = document.getElementById("dashboard-progress-bar");
                const txt = document.getElementById("dashboard-progress-text");
                if (bar) bar.style.width = pct + "%";
                if (txt) txt.textContent = `${doneCount} / ${total} Modules (${pct}%)`;
            };
            weekCheckboxes.forEach((btn) => {
                btn.addEventListener("click", () => {
                    const slug = btn.getAttribute("data-week-toggle");
                    const cur = getCompletedSet();
                    if (cur.has(slug)) cur.delete(slug); else cur.add(slug);
                    saveCompletedSet(cur);
                    updateDashboard();
                });
            });
            document.querySelectorAll("[data-quiz-badge]").forEach((el) => {
                const slug = el.getAttribute("data-quiz-badge");
                if (scores[slug] !== undefined) {
                    el.textContent = `Quiz: ${scores[slug]}%`;
                    el.classList.remove("hidden");
                }
            });
            updateDashboard();
        }
    }

    /* 7. Command-Palette Course Search (Ctrl+K / /) */
    function initSearch() {
        const root = getRootPrefix();
        let modal = document.getElementById("search-modal");
        if (!modal) {
            modal = document.createElement("div");
            modal.id = "search-modal";
            modal.innerHTML = `
                <div class="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                    <div class="flex items-center px-4 py-3 border-b border-slate-200 dark:border-slate-700 gap-3">
                        <svg class="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                        <input id="search-input" type="text" placeholder="Search notes, labs, quizzes, glossary (e.g. backpropagation, Jetson, Assignment 1)..." class="flex-1 bg-transparent text-slate-900 dark:text-white outline-none text-sm md:text-base" autocomplete="off">
                        <kbd class="hidden sm:inline-block px-2 py-0.5 text-xs font-mono text-slate-500 bg-slate-100 dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600">ESC</kbd>
                    </div>
                    <div id="search-results" class="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 p-2"></div>
                    <div class="px-4 py-2 bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-500 dark:text-slate-400 flex justify-between">
                        <span>Use ↑ ↓ to navigate, Enter to open</span>
                        <span>EIARI4A 2027 Search</span>
                    </div>
                </div>`;
            document.body.appendChild(modal);
        }

        const input = document.getElementById("search-input");
        const resultsBox = document.getElementById("search-results");
        let indexData = null, activeIdx = 0, currentMatches = [];

        async function ensureIndex() {
            if (indexData) return indexData;
            try { const res = await fetch(root + "assets/search-index.json"); indexData = await res.json(); }
            catch (e) { indexData = []; }
            return indexData;
        }

        function renderResults(query) {
            const q = (query || "").trim().toLowerCase();
            if (!indexData) return;
            if (!q) {
                currentMatches = indexData.slice(0, 10);
            } else {
                const terms = q.split(/\s+/);
                currentMatches = indexData.map((item) => {
                    const hay = `${item.title} ${item.category} ${item.week || ""} ${item.text || ""}`.toLowerCase();
                    let score = 0;
                    for (const t of terms) {
                        if (!hay.includes(t)) return null;
                        if (item.title.toLowerCase().includes(t)) score += 6;
                        if ((item.week || "").toLowerCase().includes(t)) score += 3;
                        score += 1;
                    }
                    return { item, score };
                }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 15).map((x) => x.item);
            }
            activeIdx = 0;
            if (!currentMatches.length) {
                resultsBox.innerHTML = `<div class="p-6 text-center text-sm text-slate-500">No matches found for "<strong>${q}</strong>".</div>`;
                return;
            }
            resultsBox.innerHTML = currentMatches.map((m, i) => `
                <a href="${root}${m.url}" class="search-result-item flex items-start justify-between gap-3 p-3 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 no-underline transition-colors ${i === 0 ? "selected" : ""}">
                    <div class="min-w-0">
                        <div class="font-semibold text-sm text-slate-900 dark:text-white truncate">${m.title}</div>
                        <div class="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">${m.snippet || ""}</div>
                    </div>
                    <span class="flex-shrink-0 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/10 dark:bg-sky-500/20 text-primary dark:text-sky-300">${m.category}</span>
                </a>
            `).join("");
        }

        async function openSearch() {
            modal.classList.add("open");
            input.value = "";
            resultsBox.innerHTML = `<div class="p-4 text-center text-xs text-slate-400">Loading course index...</div>`;
            await ensureIndex();
            renderResults("");
            setTimeout(() => input.focus(), 20);
        }
        function closeSearch() { modal.classList.remove("open"); }

        document.querySelectorAll("[data-open-search]").forEach((btn) => btn.addEventListener("click", openSearch));
        modal.addEventListener("click", (e) => { if (e.target === modal) closeSearch(); });
        input.addEventListener("input", () => renderResults(input.value));

        document.addEventListener("keydown", (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
                e.preventDefault(); modal.classList.contains("open") ? closeSearch() : openSearch();
            } else if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName) && !document.activeElement.isContentEditable) {
                e.preventDefault(); openSearch();
            } else if (e.key === "Escape" && modal.classList.contains("open")) {
                closeSearch();
            } else if (modal.classList.contains("open")) {
                const items = resultsBox.querySelectorAll(".search-result-item");
                if (!items.length) return;
                if (e.key === "ArrowDown") {
                    e.preventDefault(); activeIdx = (activeIdx + 1) % items.length;
                    items.forEach((el, idx) => el.classList.toggle("selected", idx === activeIdx));
                    items[activeIdx].scrollIntoView({ block: "nearest" });
                } else if (e.key === "ArrowUp") {
                    e.preventDefault(); activeIdx = (activeIdx - 1 + items.length) % items.length;
                    items.forEach((el, idx) => el.classList.toggle("selected", idx === activeIdx));
                    items[activeIdx].scrollIntoView({ block: "nearest" });
                } else if (e.key === "Enter" && items[activeIdx]) {
                    e.preventDefault(); window.location.href = items[activeIdx].getAttribute("href");
                }
            }
        });
    }

    document.addEventListener("DOMContentLoaded", () => {
        initThemeAndMenus();
        initScrollChrome();
        initRichContent();
        initColabLinks();
        initTocAndReadingTime();
        initProgress();
        initSearch();
    });
})();
