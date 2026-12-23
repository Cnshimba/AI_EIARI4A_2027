/* EIARI4A 2027 — Modern Interactive Quiz Engine (Contextualized Pyodide + 15/30 Mode) */
(function () {
    let questions = [];
    let currentIdx = 0;
    let userAnswers = {};
    let lastRunOutput = {};
    let submitted = false;
    let attempt = 1;
    const maxAttempts = 3;
    let pyodide = null;
    let pyodidePromise = null;
    let aceEditors = {};

    function shuffle(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function escapeHtml(s) {
        return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }

    function formatRichText(s) {
        return escapeHtml(s).replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 font-mono text-xs text-primary dark:text-amber-300">$1</code>');
    }

    function collectBuckets() {
        const data = window.EIARI4A_QUIZ_DATA || {};
        const code = Array.isArray(data.code) ? [...data.code] : [];
        const other = [];
        Object.keys(data).forEach((k) => {
            if (k !== "code" && Array.isArray(data[k])) other.push(...data[k]);
        });
        return { code, other, total: code.length + other.length };
    }

    function isAnswered(idx) {
        const q = questions[idx];
        const a = userAnswers[idx];
        if (q && q.type === "code") {
            if (lastRunOutput[idx] !== undefined) return true;
            const starter = String(q.starter_code || "").trim();
            return typeof a === "string" && a.trim().length > 0 && a.trim() !== starter;
        }
        if (a === undefined || a === null) return false;
        if (typeof a === "string") return a.trim().length > 0;
        if (Array.isArray(a)) return a.length > 0;
        if (typeof a === "object") {
            const vals = Object.values(a).filter((v) => String(v || "").trim().length > 0);
            return vals.length > 0;
        }
        return false;
    }

    function checkQuestion(q, ans, idx) {
        if (q.type === "scenario" || q.type === "mcq") {
            return ans === q.answer;
        }
        if (q.type === "fill_blank") {
            return String(ans || "").trim().toLowerCase() === String(q.answer || "").trim().toLowerCase();
        }
        if (q.type === "ordering") {
            return Array.isArray(ans) && Array.isArray(q.sequence) &&
                ans.length === q.sequence.length &&
                ans.every((v, i) => v === q.sequence[i]);
        }
        if (q.type === "matching") {
            if (!ans || !q.pairs) return false;
            return Object.keys(q.pairs).every((k) => ans[k] === q.pairs[k]);
        }
        if (q.type === "code") {
            const codeStr = String(ans || "");
            const starter = String(q.starter_code || "").trim();
            if (!codeStr.trim() || codeStr.trim() === starter) {
                if (q.expected_output && lastRunOutput[idx] && String(lastRunOutput[idx]).includes(String(q.expected_output))) {
                    return true;
                }
                return false;
            }
            if (q.expected_output && lastRunOutput[idx] !== undefined) {
                if (String(lastRunOutput[idx]).includes(String(q.expected_output))) return true;
            }
            if (Array.isArray(q.check_tokens) && q.check_tokens.length > 0) {
                const compactU = codeStr.replace(/\s+/g, "");
                const allPresent = q.check_tokens.every((tok) => compactU.includes(String(tok).replace(/\s+/g, "")));
                if (allPresent) return true;
            }
            if (q.answer) {
                const normU = codeStr.replace(/\s+/g, " ").trim();
                const normA = String(q.answer).replace(/\s+/g, " ").trim();
                return normU.includes(normA);
            }
            return false;
        }
        return false;
    }

    function updateStepper() {
        const box = document.getElementById("quiz-stepper");
        const bar = document.getElementById("quiz-progress-fill");
        const txt = document.getElementById("quiz-progress-label");
        if (!box) return;

        const answeredCnt = questions.filter((_, i) => isAnswered(i)).length;
        if (bar) bar.style.width = `${Math.round((answeredCnt / Math.max(questions.length, 1)) * 100)}%`;
        if (txt) txt.textContent = `Question ${currentIdx + 1} of ${questions.length} • ${answeredCnt} answered`;

        box.innerHTML = questions.map((q, i) => {
            let cls = "q-step-pill";
            if (i === currentIdx) cls += " current";
            if (submitted) {
                cls += checkQuestion(q, userAnswers[i], i) ? " is-correct" : " is-wrong";
            } else if (isAnswered(i)) {
                cls += " answered";
            }
            return `<button type="button" class="${cls}" data-jump="${i}">${i + 1}</button>`;
        }).join("");

        box.querySelectorAll("[data-jump]").forEach((b) => {
            b.addEventListener("click", () => {
                currentIdx = parseInt(b.dataset.jump, 10);
                showCard(currentIdx);
            });
        });
    }

    function showCard(idx) {
        document.querySelectorAll(".q-card").forEach((el, i) => {
            el.classList.toggle("hidden", i !== idx);
        });
        const prevBtn = document.getElementById("q-prev");
        const nextBtn = document.getElementById("q-next");
        const subBtn = document.getElementById("q-submit");
        if (prevBtn) prevBtn.disabled = idx === 0;
        if (nextBtn) nextBtn.classList.toggle("hidden", idx === questions.length - 1);
        if (subBtn) subBtn.classList.toggle("hidden", submitted || idx !== questions.length - 1);
        updateStepper();
        if (aceEditors[idx]) {
            setTimeout(() => aceEditors[idx].resize(), 20);
        }
    }

    function renderQuestions() {
        const area = document.getElementById("quiz-questions");
        area.innerHTML = "";
        aceEditors = {};

        questions.forEach((q, idx) => {
            const typeBadge = {
                scenario: "Multiple Choice",
                mcq: "Multiple Choice",
                fill_blank: "Fill in the Blank",
                matching: "Match Pairs",
                ordering: "Order Sequence",
                code: "Live Python Code (Pyodide)"
            }[q.type] || "Question";

            let bodyHtml = "";
            if (q.type === "scenario" || q.type === "mcq") {
                const opts = shuffle(q.options || []);
                bodyHtml = `<div class="space-y-2.5" data-opt-group="${idx}">` + opts.map((opt, oi) => `
                    <button type="button" data-opt-idx="${idx}" data-val="${escapeHtml(opt)}"
                        class="q-opt w-full text-left p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 hover:border-secondary transition-all flex items-start gap-3 cursor-pointer">
                        <span class="w-6 h-6 rounded-full border-2 border-slate-300 dark:border-slate-600 flex-shrink-0 flex items-center justify-center text-xs font-bold mt-0.5">${String.fromCharCode(65 + oi)}</span>
                        <span class="text-sm sm:text-base text-slate-800 dark:text-slate-100">${escapeHtml(opt)}</span>
                    </button>`).join("") + `</div>`;
            } else if (q.type === "fill_blank") {
                bodyHtml = `
                    <div class="mt-2">
                        <input type="text" data-fill="${idx}" placeholder="Type your answer here..."
                            class="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 focus:border-secondary outline-none text-slate-900 dark:text-white text-base">
                    </div>`;
            } else if (q.type === "ordering") {
                const items = shuffle(q.sequence || []);
                userAnswers[idx] = [...items];
                bodyHtml = `
                    <p class="text-xs text-slate-500 dark:text-slate-400 mb-2">Drag and drop items into the correct order (top to bottom):</p>
                    <ul id="order-list-${idx}" class="space-y-2 list-none p-0 m-0">
                        ${items.map((item) => `
                            <li class="sortable-item p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-secondary flex items-center gap-3 text-sm font-medium text-slate-800 dark:text-slate-100" data-val="${escapeHtml(item)}">
                                <span class="text-secondary font-bold">⋮⋮</span>
                                <span>${escapeHtml(item)}</span>
                            </li>`).join("")}
                    </ul>`;
            } else if (q.type === "matching") {
                const keys = Object.keys(q.pairs || {});
                const vals = shuffle(Object.values(q.pairs || {}));
                userAnswers[idx] = {};
                bodyHtml = `
                    <p class="text-xs text-slate-500 dark:text-slate-400 mb-3">Select the matching definition for each concept:</p>
                    <div class="space-y-3">
                        ${keys.map((k) => `
                            <div class="grid grid-cols-1 md:grid-cols-12 gap-2 items-center p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                                <div class="md:col-span-4 font-bold text-sm text-primary dark:text-sky-400">${escapeHtml(k)}</div>
                                <div class="md:col-span-8">
                                    <select data-match-idx="${idx}" data-match-key="${escapeHtml(k)}" class="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-xs sm:text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-secondary">
                                        <option value="">-- Choose match --</option>
                                        ${vals.map((v) => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("")}
                                    </select>
                                </div>
                            </div>`).join("")}
                    </div>`;
            } else if (q.type === "code") {
                const starter = q.starter_code || "# Write your Python code here\n";
                userAnswers[idx] = starter;
                const contextBlock = (q.context || q.task || q.expected_output) ? `
                    <div class="mb-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2.5 text-sm">
                        ${q.context ? `<div><span class="text-[11px] font-extrabold uppercase tracking-wider text-primary dark:text-sky-400 block mb-0.5">Engineering Scenario</span><p class="m-0 text-slate-700 dark:text-slate-300 leading-relaxed">${formatRichText(q.context)}</p></div>` : ""}
                        ${q.task ? `<div><span class="text-[11px] font-extrabold uppercase tracking-wider text-secondary block mb-0.5">Your Task</span><p class="m-0 text-slate-800 dark:text-slate-100 font-medium leading-relaxed">${formatRichText(q.task)}</p></div>` : ""}
                        ${q.expected_output ? `<div class="pt-1 flex flex-wrap items-center gap-2"><span class="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Expected Output:</span><code class="px-2.5 py-1 rounded-lg bg-slate-900 text-emerald-300 font-mono text-xs">${escapeHtml(q.expected_output)}</code></div>` : ""}
                    </div>` : "";
                const hintBtn = q.hint ? `<button type="button" id="hint-btn-${idx}" class="px-2.5 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-400/40 font-semibold cursor-pointer">Hint</button>` : "";
                const hintBox = q.hint ? `<div id="hint-box-${idx}" class="hidden mt-2.5 p-3 rounded-xl bg-amber-50 dark:bg-amber-900/25 border border-amber-200 dark:border-amber-700 text-xs sm:text-sm text-amber-900 dark:text-amber-200"><strong>Hint:</strong> ${formatRichText(q.hint)}</div>` : "";
                bodyHtml = `
                    ${contextBlock}
                    <div class="rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700">
                        <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-900 text-xs text-slate-300">
                            <span class="font-mono font-semibold text-amber-400">Python 3 (Pyodide In-Browser Runner)</span>
                            <div class="flex items-center gap-2">
                                ${hintBtn}
                                <button type="button" id="reset-btn-${idx}" class="px-2.5 py-1 rounded-md bg-slate-700 hover:bg-slate-600 text-slate-200 font-semibold cursor-pointer">↺ Reset</button>
                                <button type="button" id="run-btn-${idx}" class="px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer">▶ Run Code</button>
                            </div>
                        </div>
                        <div id="ace-${idx}" style="width:100%;height:240px;"></div>
                    </div>
                    ${hintBox}
                    <pre id="out-${idx}" class="hidden mt-3 p-3.5 rounded-xl bg-slate-950 text-emerald-300 text-xs font-mono whitespace-pre-wrap border border-slate-800"></pre>
                    <div id="out-check-${idx}" class="hidden mt-2 px-3 py-2 rounded-lg text-xs font-semibold"></div>`;
            }

            const card = document.createElement("div");
            card.className = "q-card hidden bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm";
            card.innerHTML = `
                <div class="flex items-center justify-between gap-2 mb-4">
                    <span class="px-2.5 py-1 rounded-full text-xs font-bold bg-primary/10 dark:bg-sky-500/20 text-primary dark:text-sky-300">Question ${idx + 1}</span>
                    <span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300">${typeBadge}</span>
                </div>
                <h3 class="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-snug mb-5">${escapeHtml(q.question)}</h3>
                ${bodyHtml}
                <div id="exp-${idx}" class="hidden mt-5 p-4 rounded-xl border text-sm"></div>
            `;
            area.appendChild(card);

            // Wire interactions
            if (q.type === "scenario" || q.type === "mcq") {
                card.querySelectorAll(".q-opt").forEach((btn) => {
                    btn.addEventListener("click", () => {
                        if (submitted) return;
                        userAnswers[idx] = btn.dataset.val;
                        card.querySelectorAll(".q-opt").forEach((b) => {
                            const sel = b === btn;
                            b.classList.toggle("border-secondary", sel);
                            b.classList.toggle("ring-2", sel);
                            b.classList.toggle("ring-amber-400/50", sel);
                            b.classList.toggle("bg-amber-50", sel);
                            b.classList.toggle("dark:bg-amber-900/20", sel);
                        });
                        updateStepper();
                    });
                });
            } else if (q.type === "fill_blank") {
                const inp = card.querySelector(`[data-fill="${idx}"]`);
                inp.addEventListener("input", () => { userAnswers[idx] = inp.value; updateStepper(); });
            } else if (q.type === "ordering" && window.Sortable) {
                const ul = document.getElementById(`order-list-${idx}`);
                Sortable.create(ul, {
                    animation: 150,
                    onEnd: () => {
                        userAnswers[idx] = Array.from(ul.children).map((li) => li.dataset.val);
                        updateStepper();
                    }
                });
            } else if (q.type === "matching") {
                card.querySelectorAll(`[data-match-idx="${idx}"]`).forEach((sel) => {
                    sel.addEventListener("change", () => {
                        userAnswers[idx][sel.dataset.matchKey] = sel.value;
                        updateStepper();
                    });
                });
            } else if (q.type === "code" && window.ace) {
                const ed = ace.edit(`ace-${idx}`);
                ed.setTheme("ace/theme/monokai");
                ed.session.setMode("ace/mode/python");
                ed.setValue(q.starter_code || "# Write your Python code here\n", -1);
                ed.setFontSize(14);
                ed.session.on("change", () => {
                    userAnswers[idx] = ed.getValue();
                    updateStepper();
                });
                aceEditors[idx] = ed;

                const runBtn = document.getElementById(`run-btn-${idx}`);
                runBtn.addEventListener("click", () => runPython(idx, ed.getValue(), runBtn, q));

                const resetBtn = document.getElementById(`reset-btn-${idx}`);
                if (resetBtn) {
                    resetBtn.addEventListener("click", () => {
                        ed.setValue(q.starter_code || "# Write your Python code here\n", -1);
                        userAnswers[idx] = ed.getValue();
                        delete lastRunOutput[idx];
                        const chk = document.getElementById(`out-check-${idx}`);
                        if (chk) chk.classList.add("hidden");
                        updateStepper();
                    });
                }

                const hintBtnEl = document.getElementById(`hint-btn-${idx}`);
                const hintBoxEl = document.getElementById(`hint-box-${idx}`);
                if (hintBtnEl && hintBoxEl) {
                    hintBtnEl.addEventListener("click", () => hintBoxEl.classList.toggle("hidden"));
                }
            }
        });
    }

    async function ensurePyodide() {
        if (pyodide) return pyodide;
        if (!pyodidePromise) {
            pyodidePromise = (async () => {
                if (typeof loadPyodide === "undefined") {
                    await new Promise((resolve, reject) => {
                        const s = document.createElement("script");
                        s.src = "https://cdn.jsdelivr.net/pyodide/v0.25.0/full/pyodide.js";
                        s.onload = resolve; s.onerror = reject;
                        document.head.appendChild(s);
                    });
                }
                pyodide = await loadPyodide();
                return pyodide;
            })();
        }
        return pyodidePromise;
    }

    async function runPython(idx, code, btn, q) {
        const out = document.getElementById(`out-${idx}`);
        const chk = document.getElementById(`out-check-${idx}`);
        out.classList.remove("hidden");
        out.textContent = "Loading Python engine (Pyodide — first run loads NumPy/Pandas/Scikit-Learn as needed)...";
        if (chk) chk.classList.add("hidden");
        btn.disabled = true;
        btn.textContent = "Running...";
        let captured = "";
        try {
            const py = await ensurePyodide();
            out.textContent = "";
            py.setStdout({ batched: (m) => { captured += m + "\n"; out.textContent += m + "\n"; } });
            py.setStderr({ batched: (m) => { out.textContent += "[Error] " + m + "\n"; } });
            await py.loadPackagesFromImports(code);
            await py.runPythonAsync(code);
            lastRunOutput[idx] = captured.trim();
            if (!out.textContent.trim()) out.textContent = "(Executed cleanly with no stdout output)";

            if (chk && q && q.expected_output) {
                chk.classList.remove("hidden");
                if (captured.includes(q.expected_output)) {
                    chk.className = "mt-2 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200";
                    chk.textContent = `✓ Live check passed! Output matches expected result (${q.expected_output}).`;
                } else {
                    chk.className = "mt-2 px-3 py-2 rounded-lg text-xs font-semibold bg-amber-50 dark:bg-amber-900/25 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200";
                    chk.textContent = `Output does not yet match expected (${q.expected_output}). Adjust your code and click Run Code again.`;
                }
            }
            updateStepper();
        } catch (err) {
            out.textContent += "\nError: " + err;
            lastRunOutput[idx] = "";
        } finally {
            btn.disabled = false;
            btn.textContent = "▶ Run Code";
        }
    }

    function startQuiz() {
        const countSel = document.getElementById("quiz-count");
        const desired = parseInt(countSel ? countSel.value : "15", 10);
        const { code, other } = collectBuckets();
        const shuffledCode = shuffle(code);
        const shuffledOther = shuffle(other);
        const wantCode = Math.min(shuffledCode.length, desired >= 25 ? 3 : 2);
        const pickedCode = shuffledCode.slice(0, wantCode);
        const pickedOther = shuffledOther.slice(0, Math.max(0, desired - pickedCode.length));
        questions = shuffle([...pickedOther, ...pickedCode]);
        currentIdx = 0;
        userAnswers = {};
        lastRunOutput = {};
        submitted = false;

        document.getElementById("quiz-setup").classList.add("hidden");
        document.getElementById("quiz-results").classList.add("hidden");
        document.getElementById("quiz-stage").classList.remove("hidden");
        renderQuestions();
        showCard(0);
    }

    function submitQuiz() {
        submitted = true;
        let correct = 0;
        questions.forEach((q, i) => {
            const ok = checkQuestion(q, userAnswers[i], i);
            if (ok) correct++;
            const exp = document.getElementById(`exp-${i}`);
            if (exp) {
                exp.classList.remove("hidden");
                exp.className = ok
                    ? "mt-5 p-4 rounded-xl border text-sm bg-emerald-50 dark:bg-emerald-900/20 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200"
                    : "mt-5 p-4 rounded-xl border text-sm bg-rose-50 dark:bg-rose-900/20 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200";
                let ansHint = "";
                if (q.type === "code" && q.answer) {
                    ansHint = `<div class="mt-3"><div class="text-xs font-bold uppercase tracking-wider opacity-80 mb-1">Model Python Solution</div><pre class="p-3 rounded-lg bg-slate-950 text-emerald-300 text-xs font-mono overflow-x-auto m-0">${escapeHtml(q.answer)}</pre></div>`;
                } else if (!ok && q.type === "ordering" && Array.isArray(q.sequence)) {
                    ansHint = `<div class="mt-2 text-xs"><strong>Correct Order:</strong> ${q.sequence.map((s, si) => `${si + 1}. ${escapeHtml(s)}`).join(" → ")}</div>`;
                } else if (!ok && q.type === "matching" && q.pairs) {
                    ansHint = `<div class="mt-2 text-xs space-y-0.5"><strong>Correct Pairs:</strong>` + Object.entries(q.pairs).map(([k, v]) => `<div>• <strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}</div>`).join("") + `</div>`;
                } else if (!ok && q.answer) {
                    ansHint = `<div class="mt-1 font-mono text-xs"><strong>Expected:</strong> ${escapeHtml(q.answer)}</div>`;
                }
                exp.innerHTML = `<div class="font-bold mb-1">${ok ? "✓ Correct!" : "✗ Not quite"}</div><div>${formatRichText(q.explanation || "")}</div>${ansHint}`;
            }
        });

        const pct = Math.round((correct / Math.max(questions.length, 1)) * 100);
        const slug = document.body.getAttribute("data-week-slug") || "";
        if (slug && window.eiari4aSaveQuizScore) window.eiari4aSaveQuizScore(slug, pct);

        const resBox = document.getElementById("quiz-results");
        resBox.classList.remove("hidden");
        document.getElementById("res-score").textContent = `${pct}%`;
        document.getElementById("res-fraction").textContent = `${correct} out of ${questions.length} correct • Attempt ${attempt} of ${maxAttempts}`;
        document.getElementById("res-verdict").textContent =
            pct >= 85 ? "Distinction Level — Excellent Mastery!" :
            pct >= 70 ? "Passed — Great Progress!" :
            pct >= 50 ? "Borderline — Review the Explanations Below" : "Needs Revision — Review Notes & Retry";

        const retryBtn = document.getElementById("q-retry");
        if (retryBtn) retryBtn.classList.toggle("hidden", attempt >= maxAttempts);
        document.getElementById("q-submit").classList.add("hidden");
        updateStepper();
        resBox.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    document.addEventListener("DOMContentLoaded", () => {
        const { code, total } = collectBuckets();
        const totalEl = document.getElementById("quiz-pool-size");
        if (totalEl) totalEl.textContent = `${total} curated questions (${code.length} Pyodide coding labs)`;

        const startBtn = document.getElementById("q-start");
        if (startBtn) startBtn.addEventListener("click", startQuiz);

        const prevBtn = document.getElementById("q-prev");
        const nextBtn = document.getElementById("q-next");
        const subBtn = document.getElementById("q-submit");
        const retryBtn = document.getElementById("q-retry");

        if (prevBtn) prevBtn.addEventListener("click", () => { if (currentIdx > 0) showCard(--currentIdx); });
        if (nextBtn) nextBtn.addEventListener("click", () => { if (currentIdx < questions.length - 1) showCard(++currentIdx); });
        if (subBtn) subBtn.addEventListener("click", submitQuiz);
        if (retryBtn) retryBtn.addEventListener("click", () => { attempt++; startQuiz(); });
    });
})();
