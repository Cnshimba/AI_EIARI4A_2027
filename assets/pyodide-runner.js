/* EIARI4A 2027 — In-Browser Live Python (Pyodide) Runner for Student Notes & Lab Guides */
(function () {
    const PYODIDE_CDN = "https://cdn.jsdelivr.net/pyodide/v0.25.0/full/pyodide.js";

    let pyodide = null;
    let pyodidePromise = null;
    let mplHookInstalled = false;
    let urlShimInstalled = false;
    let seabornInstalled = false;
    let runCounter = 0;
    const fetchedUrls = new Map();
    const fetchedLocalFiles = new Set();

    // Detect snippets that require GPU / TensorFlow / PyTorch / Local OS / Edge Hardware
    const EDGE_PATTERNS = [
        /\bimport\s+(cv2|mediapipe|ultralytics|whisper|speech_recognition|pyaudio|RPi|Jetson|serial|machine|scapy|pysimverse|rclpy)\b/,
        /\bfrom\s+(ultralytics|mediapipe|scapy|picamera2|rclpy)\b/,
        /\b(cv2\.|YOLO\(|multi_hand_landmarks|nvarguscamerasrc|gst-launch|localhost:11434|11434\/api|pysimverse)\b/,
        /\bimport\s+requests\b/
    ];
    const COLAB_PATTERNS = [
        /\b(import|from)\s+(tensorflow|keras|torch|torchvision|transformers|datasets|peft|trl|diffusers|huggingface_hub)\b/,
        /\b(tf\.|keras\.|models\.Sequential|layers\.[A-Z][A-Za-z0-9_]*|TFLiteConverter|Interpreter\(|pad_sequences\(|vectorize_layer|model\.compile\(|model\.evaluate\(|history\.history|epochs\s*=)/,
        /['"](?:[^'"]+\.(?:tflite|h5|pt|wav|jpg|jpeg|png)|vut_prospectus_text\.txt)['"]/
    ];

    function classifyNonPyodide(pre, codeEl, code) {
        const attr = (pre.getAttribute("data-no-run") || codeEl.getAttribute("data-no-run") || "").trim().toLowerCase();
        if (attr) return attr;
        if (EDGE_PATTERNS.some((re) => re.test(code))) return "hardware";
        if (COLAB_PATTERNS.some((re) => re.test(code))) return "colab";
        return null;
    }

    function updateKernelStatus(state, detail) {
        const dot = document.getElementById("py-kernel-dot");
        const text = document.getElementById("py-kernel-status");
        const resetBtn = document.getElementById("py-kernel-reset");
        if (dot) {
            dot.className = "w-2.5 h-2.5 rounded-full flex-shrink-0 " + (
                state === "ready" ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" :
                state === "loading" ? "bg-amber-400 animate-pulse" :
                state === "error" ? "bg-rose-500" :
                "bg-slate-400"
            );
        }
        if (text) {
            text.textContent = detail || (
                state === "ready" ? "Python 3 Ready (Shared Notebook Kernel)" :
                state === "loading" ? "Loading Python engine & libraries..." :
                state === "error" ? "Python failed to load — check internet connection" :
                "Lazy-loaded on first Run (zero page-load delay)"
            );
        }
        if (resetBtn) {
            resetBtn.classList.toggle("hidden", state !== "ready");
        }
        document.querySelectorAll(".py-status-dot").forEach((el) => {
            el.classList.toggle("ready", state === "ready");
            el.classList.toggle("loading", state === "loading");
        });
    }

    async function ensurePyodide() {
        if (pyodide) return pyodide;
        if (!pyodidePromise) {
            updateKernelStatus("loading", "Booting Pyodide Python 3 engine (first run only)...");
            pyodidePromise = (async () => {
                if (typeof loadPyodide === "undefined") {
                    await new Promise((resolve, reject) => {
                        const s = document.createElement("script");
                        s.src = PYODIDE_CDN;
                        s.onload = resolve;
                        s.onerror = () => reject(new Error("Could not load Pyodide from CDN."));
                        document.head.appendChild(s);
                    });
                }
                pyodide = await loadPyodide();
                updateKernelStatus("ready", "Python 3 Ready (Shared Notebook Kernel)");
                return pyodide;
            })().catch((err) => {
                pyodidePromise = null;
                updateKernelStatus("error", "Pyodide load error: " + err.message);
                throw err;
            });
        }
        return pyodidePromise;
    }

    async function installMatplotlibHookIfNeeded(py, combinedCode) {
        if (mplHookInstalled) return;
        if (!/\b(matplotlib|plt|seaborn|sns)\b/.test(combinedCode)) return;
        await py.runPythonAsync(`
import io, base64
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as _plt

__eiari4a_plots = []

def __eiari4a_show(*args, **kwargs):
    for fig_num in _plt.get_fignums():
        fig = _plt.figure(fig_num)
        buf = io.BytesIO()
        fig.savefig(buf, format="png", dpi=125, bbox_inches="tight", facecolor="white")
        buf.seek(0)
        __eiari4a_plots.append(base64.b64encode(buf.read()).decode("ascii"))
    _plt.close("all")

_plt.show = __eiari4a_show
`);
        mplHookInstalled = true;
    }

    async function installSeabornIfNeeded(py, combinedCode, outStdout) {
        if (seabornInstalled) return;
        if (!/\b(import\s+seaborn|from\s+seaborn)\b/.test(combinedCode)) return;
        if (outStdout) outStdout.textContent = "Installing Seaborn in browser (first run only)...";
        await py.loadPackage("micropip");
        await py.runPythonAsync(`
import micropip
await micropip.install("seaborn")
`);
        seabornInstalled = true;
    }

    async function prefetchReferencedData(py, combinedCode, outStdout) {
        // 1. Pre-fetch remote HTTP(S) CSV/TXT/JSON datasets asynchronously via browser fetch()
        const urlRe = /['"](https?:\/\/[^'"]+\.(?:csv|txt|tsv|json))['"]/gi;
        const urls = new Set();
        let m;
        while ((m = urlRe.exec(combinedCode)) !== null) {
            urls.add(m[1]);
        }

        if (urls.size > 0) {
            if (!urlShimInstalled) {
                await py.runPythonAsync(`__eiari4a_url_map = {}`);
            }
            for (const url of urls) {
                if (!fetchedUrls.has(url)) {
                    if (outStdout) outStdout.textContent = `Fetching dataset: ${url.split("/").pop()}...`;
                    try {
                        const resp = await fetch(url);
                        if (resp.ok) {
                            const buf = new Uint8Array(await resp.arrayBuffer());
                            const localPath = `/tmp/__url_${fetchedUrls.size}_${url.split("/").pop().replace(/[^a-zA-Z0-9._-]/g, "_")}`;
                            py.FS.writeFile(localPath, buf);
                            fetchedUrls.set(url, localPath);
                        }
                    } catch (e) {
                        // Ignore fetch errors; Python will surface a clear error if required
                    }
                }
            }
            // Register URL -> virtual file map and patch pandas.read_csv if pandas is used
            const entries = Array.from(fetchedUrls.entries());
            if (entries.length > 0) {
                const mapJson = JSON.stringify(Object.fromEntries(entries));
                await py.runPythonAsync(`
import json as _json
__eiari4a_url_map.update(_json.loads(${JSON.stringify(mapJson)}))
try:
    import pandas as _pd
    if not getattr(_pd.read_csv, "_eiari4a_patched", False):
        _orig_read_csv = _pd.read_csv
        def _eiari4a_read_csv(filepath_or_buffer, *args, **kwargs):
            if isinstance(filepath_or_buffer, str) and filepath_or_buffer in __eiari4a_url_map:
                filepath_or_buffer = __eiari4a_url_map[filepath_or_buffer]
            return _orig_read_csv(filepath_or_buffer, *args, **kwargs)
        _eiari4a_read_csv._eiari4a_patched = True
        _pd.read_csv = _eiari4a_read_csv
except Exception:
    pass
`);
                urlShimInstalled = true;
            }
        }

        // 2. Pre-fetch local relative datasets (e.g. Week_2_Lab_Data.csv, lr2_data.txt, semester_project_data.csv)
        const localRe = /['"]([A-Za-z0-9_.\-/]+\.(?:csv|txt|tsv|json))['"]/gi;
        while ((m = localRe.exec(combinedCode)) !== null) {
            const fname = m[1];
            if (/^https?:/i.test(fname) || fname.startsWith("/") || fetchedLocalFiles.has(fname)) continue;
            try {
                const resp = await fetch(fname);
                if (resp.ok) {
                    const buf = new Uint8Array(await resp.arrayBuffer());
                    const parts = fname.split("/");
                    if (parts.length > 1) {
                        let cur = "";
                        for (let i = 0; i < parts.length - 1; i++) {
                            cur = cur ? `${cur}/${parts[i]}` : parts[i];
                            try { py.FS.mkdir(cur); } catch (e) {}
                        }
                    }
                    py.FS.writeFile(fname, buf);
                    fetchedLocalFiles.add(fname);
                }
            } catch (e) {
                // Ignore non-existent relative strings (e.g. output file names to be created)
            }
        }
    }

    function autoSizeTextarea(ta) {
        ta.style.height = "auto";
        ta.style.height = Math.max(96, ta.scrollHeight + 4) + "px";
    }

    function decodeSetupAttr(raw) {
        if (!raw) return "";
        return raw.replace(/\\n/g, "\n");
    }

    function ensureBanner(liveCount) {
        if (liveCount <= 0) return;
        if (document.getElementById("pyodide-banner")) return;
        const article = document.querySelector("article");
        if (!article) return;

        const banner = document.createElement("div");
        banner.id = "pyodide-banner";
        banner.className = "not-prose mb-6 px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 flex flex-wrap items-center justify-between gap-3";
        banner.innerHTML = `
            <div class="flex items-center gap-2.5 min-w-0">
                <span id="py-kernel-dot" class="w-2.5 h-2.5 rounded-full bg-slate-400 flex-shrink-0"></span>
                <div class="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-snug">
                    <strong class="text-emerald-800 dark:text-emerald-300">Interactive Python (Pyodide):</strong>
                    Click <span class="font-semibold text-emerald-700 dark:text-emerald-300">▶ Run</span> or <span class="font-semibold">✎ Edit</span> on any <code class="px-1 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold">LIVE</code> block below to run Python right in your browser.
                    <span id="py-kernel-status" class="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Lazy-loaded on first Run (zero page-load delay)</span>
                </div>
            </div>
            <button id="py-kernel-reset" type="button" class="hidden px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-secondary cursor-pointer transition-colors">↺ Reset Kernel</button>
        `;

        // Insert right after the leading top hero / Colab download card(s) only —
        // stop at the first content element so later `div.not-prose` diagrams or glossaries never pull the banner down.
        let anchor = null;
        for (const child of Array.from(article.children)) {
            if (child.tagName === "DIV" && child.classList.contains("not-prose")) {
                anchor = child;
            } else {
                break;
            }
        }
        if (anchor) {
            anchor.insertAdjacentElement("afterend", banner);
        } else {
            article.insertAdjacentElement("afterbegin", banner);
        }
    }

    function enhancePythonBlock(wrapper, idx) {
        if (wrapper.dataset.pyEnhanced === "true") return false;
        const pre = wrapper.querySelector("pre");
        const codeEl = pre ? pre.querySelector("code") : null;
        if (!pre || !codeEl) return false;

        const header = wrapper.querySelector(".code-block-header");
        if (!header) return false;

        const langSpan = header.querySelector("span");
        const langText = (langSpan ? langSpan.textContent : "").trim().toLowerCase();
        const isPython = langText === "python" || langText === "py" ||
            (codeEl.className || "").toLowerCase().includes("language-python");
        if (!isPython) return false;

        wrapper.dataset.pyEnhanced = "true";
        const originalCode = (codeEl.textContent || "").replace(/\r\n/g, "\n").replace(/\n$/, "");

        // Check if this snippet requires GPU / Colab / Edge Hardware instead of browser Pyodide
        const nonPyReason = classifyNonPyodide(pre, codeEl, originalCode);
        if (nonPyReason) {
            if (langSpan) {
                const isHw = nonPyReason === "hardware" || nonPyReason === "edge";
                const pillCls = isHw ? "py-edge-pill" : "py-colab-pill";
                const pillText = isHw ? "EDGE / LOCAL" : "COLAB / GPU";
                langSpan.className = "py-lang-label";
                langSpan.innerHTML = `<span>PYTHON</span><span class="${pillCls}" title="Run this snippet in Google Colab or on your local/edge Python environment">${pillText}</span>`;
            }
            return false;
        }

        const setupCode = decodeSetupAttr(pre.getAttribute("data-py-setup") || codeEl.getAttribute("data-py-setup") || "");
        const isExercise = pre.getAttribute("data-py-exercise") === "true" || codeEl.getAttribute("data-py-exercise") === "true";
        const expectedOut = decodeSetupAttr(pre.getAttribute("data-py-expected") || codeEl.getAttribute("data-py-expected") || "");
        const requirePlot = (pre.getAttribute("data-py-require-plot") || codeEl.getAttribute("data-py-require-plot") || "") === "true";
        const hintText = decodeSetupAttr(pre.getAttribute("data-py-hint") || codeEl.getAttribute("data-py-hint") || "");
        const solutionCode = decodeSetupAttr(pre.getAttribute("data-py-solution") || codeEl.getAttribute("data-py-solution") || "");

        let currentCode = originalCode;
        let isEditing = false;

        if (isExercise) {
            wrapper.classList.add("py-exercise-wrapper");
        }

        if (langSpan) {
            langSpan.className = "py-lang-label";
            langSpan.innerHTML = isExercise
                ? `<span class="py-status-dot" aria-hidden="true"></span><span>PYTHON</span><span class="py-exercise-pill">EXERCISE</span>`
                : `<span class="py-status-dot" aria-hidden="true"></span><span>PYTHON</span><span class="py-live-pill">LIVE</span>`;
        }

        const existingCopy = header.querySelector(".copy-code-btn");
        const actions = document.createElement("div");
        actions.className = "py-code-actions";

        let hintBtn = null;
        let solBtn = null;
        if (isExercise && hintText) {
            hintBtn = document.createElement("button");
            hintBtn.type = "button";
            hintBtn.className = "py-action-btn py-hint-btn";
            hintBtn.title = "Toggle hint";
            hintBtn.innerHTML = `<span>💡 Hint</span>`;
            actions.appendChild(hintBtn);
        }
        if (isExercise && solutionCode) {
            solBtn = document.createElement("button");
            solBtn.type = "button";
            solBtn.className = "py-action-btn py-sol-btn";
            solBtn.title = "Reveal model solution";
            solBtn.innerHTML = `<span>Solution</span>`;
            actions.appendChild(solBtn);
        }

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "py-action-btn py-edit-btn" + (isExercise ? " hidden" : "");
        editBtn.title = "Edit code (Ctrl+Enter to run)";
        editBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg><span>Edit</span>`;

        const resetBtn = document.createElement("button");
        resetBtn.type = "button";
        resetBtn.className = "py-action-btn py-reset-btn" + (isExercise ? "" : " hidden");
        resetBtn.title = "Reset to starter code";
        resetBtn.innerHTML = `<span>↺ Reset</span>`;

        const runBtn = document.createElement("button");
        runBtn.type = "button";
        runBtn.className = "py-run-btn";
        runBtn.title = isExercise ? "Run and check your solution (Ctrl+Enter)" : "Run Python in browser (Ctrl+Enter)";
        runBtn.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg><span>${isExercise ? "Run & Check" : "Run"}</span>`;

        actions.appendChild(editBtn);
        actions.appendChild(resetBtn);
        if (existingCopy) actions.appendChild(existingCopy);
        actions.appendChild(runBtn);
        header.appendChild(actions);

        const editorWrap = document.createElement("div");
        editorWrap.className = "py-editor-wrap hidden";
        const textarea = document.createElement("textarea");
        textarea.className = "py-code-textarea";
        textarea.spellcheck = false;
        textarea.autocomplete = "off";
        textarea.autocapitalize = "off";
        textarea.setAttribute("aria-label", `Python code editor cell ${idx + 1}`);
        textarea.value = originalCode;
        const hintBar = document.createElement("div");
        hintBar.className = "py-editor-hint";
        hintBar.innerHTML = isExercise
            ? `<span>Interactive Exercise • Replace <code># TODO</code> with your code, then press <kbd>Ctrl</kbd>+<kbd>Enter</kbd> or click <strong>Run &amp; Check</strong> • <kbd>Tab</kbd> indents 4 spaces</span>`
            : `<span>Editing live Python • Press <kbd>Ctrl</kbd>+<kbd>Enter</kbd> to run • <kbd>Tab</kbd> indents 4 spaces</span>`;
        editorWrap.appendChild(textarea);
        editorWrap.appendChild(hintBar);
        pre.insertAdjacentElement("afterend", editorWrap);

        // Optional Hint & Solution drawers for exercise cards
        let hintDrawer = null;
        if (isExercise && hintText) {
            hintDrawer = document.createElement("div");
            hintDrawer.className = "py-hint-drawer hidden";
            hintDrawer.innerHTML = `<strong>Hint:</strong> `;
            const span = document.createElement("span");
            span.textContent = hintText;
            hintDrawer.appendChild(span);
            editorWrap.insertAdjacentElement("afterend", hintDrawer);
            hintBtn.addEventListener("click", () => {
                hintDrawer.classList.toggle("hidden");
                hintBtn.classList.toggle("active", !hintDrawer.classList.contains("hidden"));
            });
        }

        let solDrawer = null;
        if (isExercise && solutionCode) {
            solDrawer = document.createElement("div");
            solDrawer.className = "py-sol-drawer hidden";
            solDrawer.innerHTML = `
                <div class="py-sol-header">
                    <span>Model Solution</span>
                    <button type="button" class="py-load-sol-btn">Load into Editor</button>
                </div>
                <pre class="py-sol-pre"></pre>
            `;
            solDrawer.querySelector(".py-sol-pre").textContent = solutionCode;
            const anchor = hintDrawer || editorWrap;
            anchor.insertAdjacentElement("afterend", solDrawer);
            solBtn.addEventListener("click", () => {
                solDrawer.classList.toggle("hidden");
                solBtn.classList.toggle("active", !solDrawer.classList.contains("hidden"));
            });
            solDrawer.querySelector(".py-load-sol-btn").addEventListener("click", () => {
                currentCode = solutionCode;
                textarea.value = solutionCode;
                codeEl.textContent = solutionCode;
                autoSizeTextarea(textarea);
                solDrawer.classList.add("hidden");
                solBtn.classList.remove("active");
            });
        }

        const outPanel = document.createElement("div");
        outPanel.className = "py-output-panel hidden";
        outPanel.innerHTML = `
            <div class="py-output-header">
                <span class="py-output-title">Output</span>
                <div class="py-output-meta">
                    <span class="py-output-timing"></span>
                    <button type="button" class="py-clear-btn">Clear</button>
                </div>
            </div>
            <pre class="py-output-stdout"></pre>
            <div class="py-plot-area hidden"></div>
            <div class="py-check-banner hidden"></div>
        `;
        wrapper.appendChild(outPanel);

        const outStdout = outPanel.querySelector(".py-output-stdout");
        const outPlots = outPanel.querySelector(".py-plot-area");
        const outTiming = outPanel.querySelector(".py-output-timing");
        const checkBanner = outPanel.querySelector(".py-check-banner");
        const clearBtn = outPanel.querySelector(".py-clear-btn");

        function syncCodeElement() {
            codeEl.textContent = currentCode;
            codeEl.removeAttribute("data-highlighted");
            if (window.hljs && typeof window.hljs.highlightElement === "function") {
                window.hljs.highlightElement(codeEl);
            }
            if (!isExercise) {
                resetBtn.classList.toggle("hidden", currentCode === originalCode);
            }
        }

        function setEditing(editing) {
            isEditing = editing;
            if (editing) {
                textarea.value = currentCode;
                pre.classList.add("hidden");
                editorWrap.classList.remove("hidden");
                editBtn.classList.add("active");
                editBtn.querySelector("span").textContent = "Done";
                autoSizeTextarea(textarea);
                if (!isExercise) textarea.focus();
            } else {
                currentCode = textarea.value;
                syncCodeElement();
                editorWrap.classList.add("hidden");
                pre.classList.remove("hidden");
                editBtn.classList.remove("active");
                editBtn.querySelector("span").textContent = "Edit";
            }
        }

        // Exercises open directly in editable mode for zero-friction typing!
        if (isExercise) {
            setEditing(true);
            setTimeout(() => autoSizeTextarea(textarea), 50);
        }

        editBtn.addEventListener("click", () => setEditing(!isEditing));

        textarea.addEventListener("input", () => {
            currentCode = textarea.value;
            codeEl.textContent = currentCode;
            if (!isExercise) {
                resetBtn.classList.toggle("hidden", currentCode === originalCode);
            }
            autoSizeTextarea(textarea);
        });

        textarea.addEventListener("keydown", (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                executeCell();
            } else if (e.key === "Tab") {
                e.preventDefault();
                const start = textarea.selectionStart;
                const end = textarea.selectionEnd;
                textarea.value = textarea.value.substring(0, start) + "    " + textarea.value.substring(end);
                textarea.selectionStart = textarea.selectionEnd = start + 4;
                currentCode = textarea.value;
                if (!isExercise) {
                    resetBtn.classList.toggle("hidden", currentCode === originalCode);
                }
            }
        });

        resetBtn.addEventListener("click", () => {
            currentCode = originalCode;
            textarea.value = originalCode;
            syncCodeElement();
            if (isEditing) autoSizeTextarea(textarea);
            if (checkBanner) checkBanner.classList.add("hidden");
        });

        clearBtn.addEventListener("click", () => {
            outPanel.classList.add("hidden");
            outStdout.textContent = "";
            outPlots.innerHTML = "";
            outPlots.classList.add("hidden");
            if (checkBanner) checkBanner.classList.add("hidden");
        });

        async function executeCell() {
            const codeToRun = isEditing ? textarea.value : currentCode;
            currentCode = codeToRun;

            outPanel.classList.remove("hidden");
            outPanel.classList.remove("has-error");
            outPlots.innerHTML = "";
            outPlots.classList.add("hidden");
            if (checkBanner) checkBanner.classList.add("hidden");
            outTiming.textContent = "";
            outStdout.classList.remove("hidden");
            outStdout.textContent = pyodide
                ? "Running..."
                : "Loading Python (Pyodide) & scientific libraries (first run takes a few seconds)...";

            runBtn.disabled = true;
            runBtn.classList.add("running");
            runBtn.querySelector("span").textContent = "Running...";

            const t0 = performance.now();
            try {
                const py = await ensurePyodide();
                const combined = (setupCode ? setupCode + "\n" : "") + codeToRun;

                if (/\b(import|from)\s+/.test(combined)) {
                    outStdout.textContent = "Checking & loading Python packages...";
                    const nonSeabornCode = combined.replace(/^\s*(import\s+seaborn.*|from\s+seaborn.*)$/gm, "");
                    if (/\b(import|from)\s+/.test(nonSeabornCode)) {
                        await py.loadPackagesFromImports(nonSeabornCode);
                    }
                    await installSeabornIfNeeded(py, combined, outStdout);
                }

                await installMatplotlibHookIfNeeded(py, combined);
                await prefetchReferencedData(py, combined, outStdout);

                if (mplHookInstalled) {
                    await py.runPythonAsync("__eiari4a_plots.clear()");
                }

                if (setupCode) {
                    py.setStdout({ batched: () => {} });
                    py.setStderr({ batched: () => {} });
                    await py.runPythonAsync(setupCode);
                }

                let stdoutText = "";
                let stderrText = "";
                py.setStdout({ batched: (msg) => { stdoutText += msg + "\n"; } });
                py.setStderr({ batched: (msg) => { stderrText += msg + "\n"; } });

                await py.runPythonAsync(codeToRun);

                runCounter += 1;
                const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
                outTiming.textContent = `[${runCounter}] ${elapsed}s`;

                let plots = [];
                if (mplHookInstalled) {
                    const pyPlots = py.globals.get("__eiari4a_plots");
                    if (pyPlots) {
                        plots = pyPlots.toJs();
                        pyPlots.destroy();
                    }
                }

                if (plots.length > 0) {
                    outPlots.classList.remove("hidden");
                    plots.forEach((b64, pIdx) => {
                        const img = document.createElement("img");
                        img.src = "data:image/png;base64," + b64;
                        img.alt = `Python matplotlib output ${pIdx + 1}`;
                        img.className = "py-plot-img";
                        img.addEventListener("click", () => {
                            const lb = document.getElementById("img-lightbox");
                            if (lb) {
                                const lbImg = lb.querySelector("img");
                                if (lbImg) { lbImg.src = img.src; lbImg.alt = img.alt; }
                                lb.classList.add("open");
                            }
                        });
                        outPlots.appendChild(img);
                    });
                }

                const combinedOut = (stdoutText + (stderrText ? "\n" + stderrText : "")).trim();
                if (combinedOut) {
                    outStdout.textContent = combinedOut;
                    outStdout.classList.remove("hidden");
                } else if (plots.length > 0) {
                    outStdout.textContent = "";
                    outStdout.classList.add("hidden");
                } else {
                    outStdout.textContent = "(Executed cleanly — no printed output)";
                    outStdout.classList.remove("hidden");
                }

                // Auto-check interactive exercises
                if (isExercise && checkBanner && (expectedOut || requirePlot)) {
                    const outMatch = !expectedOut || combinedOut.replace(/\s+/g, " ").includes(expectedOut.replace(/\s+/g, " "));
                    const plotMatch = !requirePlot || plots.length > 0;
                    const passed = outMatch && plotMatch;
                    checkBanner.className = "py-check-banner " + (passed ? "passed" : "retry");
                    checkBanner.textContent = passed
                        ? "✓ Exercise Passed! Your solution produced the expected result."
                        : (requirePlot && !plotMatch
                            ? "Plot not detected yet — make sure you call plt.show() after plotting, or click Hint."
                            : "Not quite yet — review your printed output or click 💡 Hint for guidance.");
                }
            } catch (err) {
                outPanel.classList.add("has-error");
                outStdout.classList.remove("hidden");
                outStdout.textContent = String(err);
                const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
                outTiming.textContent = `Error • ${elapsed}s`;
                if (isExercise && checkBanner) {
                    checkBanner.className = "py-check-banner retry";
                    checkBanner.textContent = "Fix the Python error above and click Run & Check again (or click 💡 Hint).";
                }
            } finally {
                runBtn.disabled = false;
                runBtn.classList.remove("running");
                runBtn.querySelector("span").textContent = isExercise ? "Run & Check" : "Run";
            }
        }

        runBtn.addEventListener("click", executeCell);
        return true;
    }

    async function resetKernel() {
        if (!pyodide) return;
        const resetBtn = document.getElementById("py-kernel-reset");
        if (resetBtn) {
            resetBtn.disabled = true;
            resetBtn.textContent = "Resetting...";
        }
        try {
            await pyodide.runPythonAsync(`
_keep = {"__builtins__", "__name__", "__doc__", "__package__", "__loader__", "__spec__", "__eiari4a_plots", "__eiari4a_show", "__eiari4a_url_map", "_plt", "_pd", "_orig_read_csv", "_eiari4a_read_csv", "_json", "io", "base64", "matplotlib"}
for _k in list(globals().keys()):
    if _k not in _keep:
        del globals()[_k]
del _k, _keep
`);
            runCounter = 0;
            updateKernelStatus("ready", "Kernel reset — clean Python 3 state");
        } finally {
            if (resetBtn) {
                resetBtn.disabled = false;
                resetBtn.textContent = "↺ Reset Kernel";
            }
        }
    }

    function initPyodideRunner() {
        const wrappers = document.querySelectorAll(".code-block-wrapper");
        let liveCount = 0;
        wrappers.forEach((w, idx) => {
            if (enhancePythonBlock(w, idx)) liveCount += 1;
        });

        ensureBanner(liveCount);

        const resetBtn = document.getElementById("py-kernel-reset");
        if (resetBtn) {
            resetBtn.addEventListener("click", resetKernel);
        }
    }

    document.addEventListener("DOMContentLoaded", () => {
        setTimeout(initPyodideRunner, 0);
    });
})();
