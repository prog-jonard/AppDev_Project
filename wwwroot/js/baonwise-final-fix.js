(function () {
    "use strict";

    var THEME_KEY = "baonwise_persistent_theme";
    var TX_KEY = "baonwise_transactions_v1";
    var PROFILE_KEY = "baonwise_student_profile_v1";
    var CURRENCY_KEY = "baonwise_currency_pref";

    var CURRENCY_META = {
        PHP: { symbol: "₱", rateFromPhp: 1, locale: "en-PH" },
        USD: { symbol: "$", rateFromPhp: 0.0172, locale: "en-US" },
        EUR: { symbol: "€", rateFromPhp: 0.0158, locale: "de-DE" },
        GBP: { symbol: "£", rateFromPhp: 0.0135, locale: "en-GB" },
        JPY: { symbol: "¥", rateFromPhp: 2.62, locale: "ja-JP" },
        CAD: { symbol: "C$", rateFromPhp: 0.0241, locale: "en-CA" },
        AUD: { symbol: "A$", rateFromPhp: 0.0265, locale: "en-AU" }
    };

    var ACCOUNT_TYPES = [
        "Student",
        "Working Student",
        "Business Owner",
        "Employee",
        "Freelancer",
        "Prefer not to say"
    ];

    var EXPENSE_CATS = [
        "Food",
        "Transportation",
        "School Supplies",
        "Coffee & Snacks",
        "Load & Bills",
        "Entertainment",
        "Shopping",
        "Health",
        "Other Expense"
    ];

    var INCOME_CATS = [
        "Weekly Baon / Allowance",
        "Monthly Allowance",
        "Part-time / Side Hustle",
        "Gift / Bonus",
        "Other Income"
    ];

    var SAMPLE_NOTIFS = [
        { id: 1, category: "budget", unread: true, title: "Daily Baon Check", text: "Keep track of your food and pamasahe expenses today." },
        { id: 2, category: "savings", unread: true, title: "Savings Goal Progress", text: "Add a small amount to your savings whenever you have extra baon." },
        { id: 3, category: "reminders", unread: false, title: "Weekly Budget Review", text: "Review your weekly allowance before starting a new week." },
        { id: 4, category: "account", unread: false, title: "Profile Ready", text: "Update your preferred name and role anytime in Settings." }
    ];

    var activeNotifFilter = "all";
    var chartsMap = {};

    function getSavedCurrency() {
        try {
            var code = localStorage.getItem(CURRENCY_KEY) || "PHP";
            return CURRENCY_META[code] ? code : "PHP";
        } catch (e) {
            return "PHP";
        }
    }

    function convertAndFormatFromPhp(phpAmount) {
        var code = getSavedCurrency();
        var meta = CURRENCY_META[code] || CURRENCY_META.PHP;
        var num = Number(phpAmount) || 0;
        var sign = num < 0 ? "-" : "";
        var converted = Math.abs(num) * meta.rateFromPhp;
        var decimals = code === "JPY" ? 0 : 2;
        return sign + meta.symbol + converted.toLocaleString(meta.locale, {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        });
    }

    function applyCurrencyConversionToPage() {
        var code = getSavedCurrency();
        var select = document.getElementById("globalCurrencySelect");
        if (select && select.value !== code) {
            select.value = code;
        }

        if (!document.body) return;
        var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
        var node;
        while ((node = walker.nextNode())) {
            var parent = node.parentElement;
            if (!parent || parent.tagName === "SCRIPT" || parent.tagName === "STYLE") continue;
            var raw = node.nodeValue || "";
            if (raw.indexOf("₱") === -1 && !node.__bwBasePesoText) continue;

            if (!node.__bwBasePesoText) {
                node.__bwBasePesoText = raw;
            }

            if (code === "PHP") {
                node.nodeValue = node.__bwBasePesoText;
            } else {
                node.nodeValue = node.__bwBasePesoText.replace(/(-?)₱([\d,]+(?:\.\d+)?)/g, function (_, neg, numStr) {
                    var baseVal = parseFloat(String(numStr).replace(/,/g, "")) || 0;
                    var signed = neg === "-" ? -baseVal : baseVal;
                    return convertAndFormatFromPhp(signed);
                });
            }
        }
    }

    function getSavedTheme() {
        try {
            return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
        } catch (e) {
            return "light";
        }
    }

    function updateThemeButtonIcon(mode) {
        var btn = document.getElementById("themeToggleBtn");
        if (!btn) return;
        var isDark = mode === "dark";

        var sunSpan = btn.querySelector(".bw-theme-icon-sun");
        var moonSpan = btn.querySelector(".bw-theme-icon-moon");

        if (sunSpan && moonSpan) {
            sunSpan.style.display = isDark ? "none" : "inline-flex";
            moonSpan.style.display = isDark ? "inline-flex" : "none";
            return;
        }

        btn.innerHTML = isDark
            ? '<svg class="bw-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>'
            : '<svg class="bw-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
    }

    function applyPersistentTheme(mode) {
        var target = mode === "dark" ? "dark" : "light";
        try {
            localStorage.setItem(THEME_KEY, target);
        } catch (e) {
            // ignore
        }

        document.documentElement.setAttribute("data-theme", target);
        document.documentElement.setAttribute("data-bw-mode", target);

        if (document.body) {
            document.body.setAttribute("data-theme", target);
            document.body.classList.toggle("bw-force-dark", target === "dark");
            document.body.classList.toggle("bw-force-light", target === "light");
        }

        updateThemeButtonIcon(target);
    }

    function renderEyeWithoutSlash(btnEl, isRevealed) {
        if (!btnEl) return;
        btnEl.setAttribute("aria-pressed", String(isRevealed));
        btnEl.setAttribute("data-visible", String(isRevealed));
        btnEl.style.opacity = isRevealed ? "1" : "0.75";
        btnEl.innerHTML =
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/>' +
            '<circle cx="12" cy="12" r="3"/>' +
            "</svg>";
    }

    function initEyeButtonsDefaultNoSlash() {
        document.querySelectorAll(".js-toggle-password, .bw-password-eye-btn, .bw-input-action-btn").forEach(function (btn) {
            renderEyeWithoutSlash(btn, false);
        });
    }

    function renderNotificationFilterList(filterName) {
        activeNotifFilter = filterName || "all";
        var listEl = document.getElementById("notificationList");
        if (!listEl) return;

        var filtered = SAMPLE_NOTIFS.filter(function (item) {
            if (activeNotifFilter === "all") return true;
            if (activeNotifFilter === "unread") return item.unread;
            return item.category === activeNotifFilter;
        });

        listEl.innerHTML = "";
        if (!filtered.length) {
            var emptyDiv = document.createElement("div");
            emptyDiv.style.cssText = "padding:14px;font-size:13px;opacity:0.75;text-align:center;";
            emptyDiv.textContent = "No notifications in this tab yet.";
            listEl.appendChild(emptyDiv);
            return;
        }

        filtered.forEach(function (item) {
            var row = document.createElement("div");
            row.style.cssText = "padding:10px 12px;border-bottom:1px solid rgba(148,163,184,0.18);font-size:13px;";
            var strong = document.createElement("div");
            strong.style.fontWeight = "600";
            strong.textContent = item.title;
            var desc = document.createElement("div");
            desc.style.cssText = "opacity:0.8;margin-top:2px;font-size:12px;";
            desc.textContent = item.text;
            row.appendChild(strong);
            row.appendChild(desc);
            listEl.appendChild(row);
        });

        var countText = document.getElementById("notifCountText");
        var unreadCount = SAMPLE_NOTIFS.filter(function (n) { return n.unread; }).length;
        if (countText) countText.textContent = unreadCount + " unread";
    }

    function setLabelForInput(inputEl, newText, newPlaceholder, newTitle) {
        if (!inputEl) return;
        inputEl.placeholder = newPlaceholder;
        inputEl.title = newTitle;
        var group = inputEl.closest(".bw-form-group, .form-group, div");
        if (group) {
            group.title = newTitle;
            var lbl = group.querySelector("label");
            if (lbl) {
                lbl.textContent = newText;
                lbl.title = newTitle;
            }
        }
    }

    function adaptSettingsFieldsToAccountType() {
        var accSelect = document.getElementById("setAccountType");
        if (!accSelect) return;

        var role = (accSelect.value || "Student").trim();
        var orgInput = document.getElementById("setSchool");
        var roleDetailInput = document.getElementById("setCourse");
        var extraDetailInput = document.getElementById("setYearLevel");

        if (role === "Prefer not to say") {
            [orgInput, roleDetailInput, extraDetailInput].forEach(function (inp) {
                if (!inp) return;
                var grp = inp.closest(".bw-form-group, .form-group, div");
                if (grp) grp.classList.add("bw-hidden-cleanup");
            });
            return;
        }

        if (role === "Business Owner") {
            if (orgInput && orgInput.closest(".bw-form-group, .form-group, div")) {
                orgInput.closest(".bw-form-group, .form-group, div").classList.remove("bw-hidden-cleanup");
            }
            if (roleDetailInput && roleDetailInput.closest(".bw-form-group, .form-group, div")) {
                roleDetailInput.closest(".bw-form-group, .form-group, div").classList.remove("bw-hidden-cleanup");
            }
            setLabelForInput(
                orgInput,
                "Business / Shop Name",
                "e.g. Jenelle's Cafe or Online Shop",
                "Enter your business or store name"
            );
            setLabelForInput(
                roleDetailInput,
                "Business Type / Industry",
                "e.g. Food & Beverage, Retail, Services",
                "Enter your business category or industry"
            );
            if (extraDetailInput) {
                var yrGroup = extraDetailInput.closest(".bw-form-group, .form-group, div");
                if (yrGroup) yrGroup.classList.add("bw-hidden-cleanup");
            }
        } else if (role === "Employee") {
            if (orgInput && orgInput.closest(".bw-form-group, .form-group, div")) {
                orgInput.closest(".bw-form-group, .form-group, div").classList.remove("bw-hidden-cleanup");
            }
            if (roleDetailInput && roleDetailInput.closest(".bw-form-group, .form-group, div")) {
                roleDetailInput.closest(".bw-form-group, .form-group, div").classList.remove("bw-hidden-cleanup");
            }
            setLabelForInput(
                orgInput,
                "Company / Employer",
                "e.g. Company Name",
                "Enter your current company or employer"
            );
            setLabelForInput(
                roleDetailInput,
                "Job Title / Department",
                "e.g. Analyst, Staff, Operations",
                "Enter your position or department"
            );
            if (extraDetailInput) {
                var yrGroupEmp = extraDetailInput.closest(".bw-form-group, .form-group, div");
                if (yrGroupEmp) yrGroupEmp.classList.add("bw-hidden-cleanup");
            }
        } else {
            [orgInput, roleDetailInput, extraDetailInput].forEach(function (inp) {
                if (!inp) return;
                var grp = inp.closest(".bw-form-group, .form-group, div");
                if (grp) grp.classList.remove("bw-hidden-cleanup");
            });
            setLabelForInput(
                orgInput,
                role === "Freelancer" ? "Client / Workspace" : "School / University",
                role === "Freelancer" ? "e.g. Independent / Remote Clients" : "e.g. Polytechnic University of the Philippines",
                "Enter your school, university, or workspace"
            );
            setLabelForInput(
                roleDetailInput,
                role === "Freelancer" ? "Specialty / Service" : "Program / Course",
                role === "Freelancer" ? "e.g. Web Design, VA, Creative" : "e.g. BS Computer Science",
                "Enter your course or specialty"
            );
            setLabelForInput(
                extraDetailInput,
                "Year Level",
                "e.g. 2nd Year",
                "Enter your year level"
            );
        }
    }

    function restoreSettingsProfileFieldsAndRemoveOr() {
        if (!document.body) return;

        document.querySelectorAll("a, button, p, div, span, label, h1, h2, h3, h4").forEach(function (el) {
            if (el.children.length === 0) {
                var txt = (el.textContent || "").trim();
                if (/^or$/i.test(txt) || /continue\s+to\s+workspace/i.test(txt)) {
                    var wrap = el.closest(".bw-auth-divider, .bw-workspace-quick, .bw-auth-alt, .bw-or-row") || el;
                    wrap.classList.add("bw-hidden-cleanup");
                } else if (txt.indexOf("—") !== -1) {
                    el.textContent = txt.replace(/\s*—\s*/g, ", ");
                }
            }
        });

        var pageAttr = document.body.getAttribute("data-page") || "";

        if (pageAttr === "Settings" || /\/Home\/Settings/i.test(window.location.pathname)) {
            // Remove top banner/header section above Settings cards
            document.querySelectorAll(".bw-page-hero, .bw-top-banner, .bw-settings-hero, .bw-banner-card, .bw-account-banner").forEach(function (topSec) {
                topSec.classList.add("bw-hidden-cleanup");
            });

            var mainContainer = document.querySelector("main .bw-container, main .container, main") || document.body;
            if (mainContainer && mainContainer.firstElementChild) {
                var firstChild = mainContainer.firstElementChild;
                if (!firstChild.querySelector("#setProfileForm") && firstChild.children.length > 0 && firstChild.offsetHeight > 0 && firstChild.offsetHeight <= 190 && !/settings/i.test((firstChild.querySelector("h1")?.textContent || ""))) {
                    firstChild.classList.add("bw-hidden-cleanup");
                }
            }

            var idsToRestore = [
                "setProfileForm", "setFullName", "setLastName", "setPreferredName",
                "setEmail", "setMobileNumber", "setAccountType", "setSchool",
                "setCourse", "setYearLevel", "setOccupation", "setIncomeSource", "setProfileSaveRow"
            ];
            idsToRestore.forEach(function (id) {
                var el = document.getElementById(id);
                if (!el) return;
                el.classList.remove("bw-hidden-cleanup");
                el.style.display = "";
                if (el.tagName === "INPUT" || el.tagName === "SELECT" || el.tagName === "TEXTAREA") {
                    el.disabled = false;
                    el.readOnly = false;
                    el.removeAttribute("disabled");
                    el.removeAttribute("readonly");
                }
            });

            var accSelect = document.getElementById("setAccountType");
            if (accSelect && accSelect.tagName === "SELECT") {
                var savedProfile = {};
                try {
                    savedProfile = JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}");
                } catch (e) {
                    savedProfile = {};
                }
                var currentAccType = savedProfile.accountType || accSelect.value || "Student";
                accSelect.innerHTML = "";
                ACCOUNT_TYPES.forEach(function (roleName) {
                    var opt = document.createElement("option");
                    opt.value = roleName;
                    opt.textContent = roleName;
                    accSelect.appendChild(opt);
                });
                accSelect.value = ACCOUNT_TYPES.indexOf(currentAccType) !== -1 ? currentAccType : "Student";
            }

            var fullNameEl = document.getElementById("setFullName");
            if (fullNameEl && !document.getElementById("setLastName")) {
                var lastWrap = document.createElement("div");
                lastWrap.className = "bw-form-group";
                lastWrap.style.marginTop = "12px";
                lastWrap.innerHTML =
                    '<label for="setLastName" class="bw-label">Last Name</label>' +
                    '<input type="text" id="setLastName" name="LastName" class="bw-input" placeholder="e.g. Villanueva" />';
                var parentBox = fullNameEl.closest(".bw-form-group") || fullNameEl.parentElement;
                if (parentBox && parentBox.parentNode) {
                    parentBox.parentNode.insertBefore(lastWrap, parentBox.nextSibling);
                }
            }

            try {
                var prof = JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}");
                if (prof.fullName && document.getElementById("setFullName")) document.getElementById("setFullName").value = prof.fullName;
                if (prof.lastName && document.getElementById("setLastName")) document.getElementById("setLastName").value = prof.lastName;
                if (prof.preferredName && document.getElementById("setPreferredName")) document.getElementById("setPreferredName").value = prof.preferredName;
                if (prof.accountType && document.getElementById("setAccountType")) document.getElementById("setAccountType").value = prof.accountType;
                if (prof.school && document.getElementById("setSchool")) document.getElementById("setSchool").value = prof.school;
                if (prof.course && document.getElementById("setCourse")) document.getElementById("setCourse").value = prof.course;
            } catch (e) {
                // ignore
            }

            adaptSettingsFieldsToAccountType();
        }

        if (pageAttr === "Home" || window.location.pathname === "/" || /\/Home\/Index/i.test(window.location.pathname)) {
            var headings = Array.prototype.slice.call(document.querySelectorAll("h1, h2, h3, h4"));
            for (var i = 0; i < headings.length; i++) {
                if (/charts\s*&\s*detailed\s*insights/i.test((headings[i].textContent || "").trim())) {
                    var sectionBox = headings[i].closest("section, .bw-section, .bw-card") || headings[i].parentElement;
                    if (sectionBox) {
                        sectionBox.querySelectorAll(".bw-kpi-card, .bw-stat-card, .bw-grid-4, .bw-cards-row, .bw-summary-grid").forEach(function (dup) {
                            if (!dup.querySelector("#showChartsInsightsBtn") && !/show\s+charts\s*&\s*insights/i.test(dup.textContent || "")) {
                                dup.classList.add("bw-hidden-cleanup");
                            }
                        });
                    }
                    var sib = sectionBox ? sectionBox.nextElementSibling : null;
                    while (sib) {
                        var hasBtn = sib.querySelector && (sib.querySelector("#showChartsInsightsBtn") || /show\s+charts\s*&\s*insights/i.test(sib.textContent || ""));
                        if (!hasBtn && /weekly\s+allowance|monthly\s+income/i.test(sib.textContent || "")) {
                            sib.classList.add("bw-hidden-cleanup");
                        }
                        sib = sib.nextElementSibling;
                    }
                    break;
                }
            }
        }
    }

    function saveSettingsProfileNow() {
        var prefEl = document.getElementById("setPreferredName");
        var fullEl = document.getElementById("setFullName");
        var lastEl = document.getElementById("setLastName");
        var accEl = document.getElementById("setAccountType");
        var emailEl = document.getElementById("setEmail");
        var schoolEl = document.getElementById("setSchool");
        var courseEl = document.getElementById("setCourse");

        var prefName = (prefEl ? prefEl.value : "").trim();
        var fullName = (fullEl ? fullEl.value : "").trim();
        var lastName = (lastEl ? lastEl.value : "").trim();
        var accType = (accEl ? accEl.value : "").trim() || "Student";
        var finalName = prefName || fullName || lastName;

        var existing = {};
        try {
            existing = JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}");
        } catch (err) {
            existing = {};
        }

        var updated = Object.assign({}, existing, {
            preferredName: finalName || existing.preferredName || "Jenelle",
            fullName: fullName || existing.fullName || "",
            lastName: lastName || existing.lastName || "",
            accountType: accType,
            email: emailEl ? emailEl.value.trim() : (existing.email || ""),
            school: schoolEl ? schoolEl.value.trim() : (existing.school || ""),
            course: courseEl ? courseEl.value.trim() : (existing.course || "")
        });

        try {
            localStorage.setItem(PROFILE_KEY, JSON.stringify(updated));
        } catch (err) {
            // ignore
        }

        applySavedProfileToHeader(updated);
    }

    function fillCategoryDropdown(forceDefault) {
        var select = document.getElementById("txCategorySelect");
        if (!select) return;

        var checkedType = document.querySelector('#addTransactionForm input[name="Type"]:checked');
        var txType = checkedType ? checkedType.value : "expense";
        var cats = txType === "income" ? INCOME_CATS : EXPENSE_CATS;
        var prevVal = select.value;

        select.innerHTML = "";
        cats.forEach(function (name) {
            var opt = document.createElement("option");
            opt.value = name;
            opt.textContent = name;
            select.appendChild(opt);
        });

        if (!forceDefault && prevVal && cats.indexOf(prevVal) !== -1) {
            select.value = prevVal;
        } else {
            select.value = cats[0];
        }
    }

    function openTxModalSafe() {
        var backdrop = document.getElementById("addTxModalBackdrop");
        if (!backdrop) return;

        var dateInput = document.getElementById("txDateInput");
        if (dateInput && !dateInput.value) {
            var d = new Date();
            dateInput.value = d.getFullYear() + "-" +
                String(d.getMonth() + 1).padStart(2, "0") + "-" +
                String(d.getDate()).padStart(2, "0");
        }

        fillCategoryDropdown(false);
        setTimeout(function () { fillCategoryDropdown(false); }, 50);

        backdrop.hidden = false;
        backdrop.style.display = "flex";
        backdrop.classList.add("is-open");
        backdrop.setAttribute("aria-hidden", "false");
    }

    function closeTxModalSafe() {
        var backdrop = document.getElementById("addTxModalBackdrop");
        if (!backdrop) return;
        backdrop.classList.remove("is-open");
        backdrop.setAttribute("aria-hidden", "true");
        backdrop.style.display = "none";
        backdrop.hidden = true;
    }

    function readTxList() {
        try {
            var raw = localStorage.getItem(TX_KEY);
            var arr = raw ? JSON.parse(raw) : [];
            return Array.isArray(arr) ? arr : [];
        } catch (err) {
            return [];
        }
    }

    function writeTxList(arr) {
        try {
            localStorage.setItem(TX_KEY, JSON.stringify(arr));
        } catch (err) {
            // ignore
        }
    }

    function renderTxRows() {
        var list = readTxList();
        if (!list.length) return;

        var tbody = document.getElementById("recentTransactionsTbody");
        var emptyBox = document.getElementById("recentTransactionsEmpty");
        if (!tbody) return;

        tbody.innerHTML = "";
        if (emptyBox) emptyBox.hidden = true;

        list.slice(0, 5).forEach(function (tx) {
            var tr = document.createElement("tr");
            var isInc = tx.type === "income";
            var amtNum = Number(tx.amount) || 0;
            tr.innerHTML =
                '<td><div class="bw-tx-title"></div></td>' +
                '<td><span class="bw-cat-chip"></span></td>' +
                '<td class="bw-muted-sm"></td>' +
                '<td><span class="bw-type-badge ' + (isInc ? "is-income" : "is-expense") + '">' + (isInc ? "Income" : "Expense") + "</span></td>" +
                '<td class="bw-text-right bw-tx-amount ' + (isInc ? "is-positive" : "is-negative") + '">' +
                (isInc ? "+" : "-") + convertAndFormatFromPhp(amtNum) + "</td>";

            tr.children[0].querySelector(".bw-tx-title").textContent = tx.description || "";
            tr.children[1].querySelector(".bw-cat-chip").textContent = tx.category || "Food";
            tr.children[2].textContent = tx.date || "";
            tbody.appendChild(tr);
        });
    }

    function ensureCanvasInCardByHeading(headingPhrase, canvasId) {
        var headings = document.querySelectorAll("h1, h2, h3, h4");
        for (var i = 0; i < headings.length; i++) {
            var h = headings[i];
            if ((h.textContent || "").toLowerCase().indexOf(headingPhrase.toLowerCase()) !== -1) {
                var card = h.closest(".bw-card, .card, section, article") || h.parentElement;
                if (!card) return null;
                var existingCanvas = document.getElementById(canvasId);
                if (existingCanvas) return existingCanvas;

                var wrap = document.createElement("div");
                wrap.className = "bw-compact-chart-box";
                var canvas = document.createElement("canvas");
                canvas.id = canvasId;
                wrap.appendChild(canvas);
                card.appendChild(wrap);
                return canvas;
            }
        }
        return null;
    }

    function upsertChart(key, canvas, config) {
        if (!canvas || typeof window.Chart !== "function") return;
        if (chartsMap[key]) {
            chartsMap[key].data = config.data;
            chartsMap[key].options = config.options;
            chartsMap[key].update();
            return;
        }
        chartsMap[key] = new window.Chart(canvas.getContext("2d"), config);
    }

    function renderAllAnalyticsGraphs() {
        var pageAttr = document.body ? document.body.getAttribute("data-page") : "";
        var isAnalytics = pageAttr === "Analytics" || /\/Home\/Analytics/i.test(window.location.pathname);
        if (!isAnalytics || typeof window.Chart !== "function") return;

        var rate = CURRENCY_META[getSavedCurrency()].rateFromPhp;
        var txList = readTxList();
        var totalIncome = 0;
        var totalExpense = 0;
        var catTotals = {};
        var monthTotals = {};
        var weekTotals = { "Week 1": 0, "Week 2": 0, "Week 3": 0, "Week 4": 0 };

        txList.forEach(function (tx) {
            var amt = (Number(tx.amount) || 0) * rate;
            if (amt <= 0) return;
            if (tx.type === "income") {
                totalIncome += amt;
            } else {
                totalExpense += amt;
                var cat = tx.category || "Food";
                catTotals[cat] = (catTotals[cat] || 0) + amt;

                var dStr = String(tx.date || "");
                var mKey = dStr.length >= 7 ? dStr.slice(0, 7) : "Current";
                monthTotals[mKey] = (monthTotals[mKey] || 0) + amt;

                var dayNum = parseInt(dStr.slice(8, 10), 10) || 1;
                var wKey = dayNum <= 7 ? "Week 1" : dayNum <= 14 ? "Week 2" : dayNum <= 21 ? "Week 3" : "Week 4";
                weekTotals[wKey] = (weekTotals[wKey] || 0) + amt;
            }
        });

        var incExpCanvas = ensureCanvasInCardByHeading("Income vs Expenses", "bwChartIncomeVsExpense");
        upsertChart("incExp", incExpCanvas, {
            type: "bar",
            data: {
                labels: ["Income", "Expenses"],
                datasets: [{
                    label: "Amount",
                    data: [totalIncome, totalExpense],
                    backgroundColor: ["#2e7d5b", "#c96a4b"],
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } }
            }
        });

        var catCanvas = ensureCanvasInCardByHeading("Spending by Category", "bwChartSpendingCategory");
        var catKeys = Object.keys(catTotals);
        var hasCats = catKeys.length > 0;
        var palette = ["#c96a4b", "#456882", "#2e7d5b", "#d97706", "#6366f1", "#b06c82", "#0f766e", "#64748b"];

        upsertChart("category", catCanvas, {
            type: "doughnut",
            data: {
                labels: hasCats ? catKeys : ["No expenses yet"],
                datasets: [{
                    data: hasCats ? catKeys.map(function (k) { return catTotals[k]; }) : [1],
                    backgroundColor: hasCats ? catKeys.map(function (_, i) { return palette[i % palette.length]; }) : ["#ffffff"],
                    borderColor: hasCats ? catKeys.map(function () { return "#ffffff"; }) : ["#cbd5e1"],
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: "60%",
                animation: { animateRotate: true, animateScale: true, duration: 700 },
                plugins: { legend: { position: "bottom" } }
            }
        });

        var weekCanvas = ensureCanvasInCardByHeading("Weekly Spending Trend", "bwChartWeeklyTrend");
        var weekKeys = ["Week 1", "Week 2", "Week 3", "Week 4"];
        upsertChart("weekly", weekCanvas, {
            type: "line",
            data: {
                labels: weekKeys,
                datasets: [{
                    label: "Weekly Expenses",
                    data: weekKeys.map(function (w) { return weekTotals[w]; }),
                    borderColor: "#456882",
                    backgroundColor: "rgba(69, 104, 130, 0.18)",
                    fill: true,
                    tension: 0.35
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } }
            }
        });

        var monthCanvas = ensureCanvasInCardByHeading("Monthly Spending Trend", "bwChartMonthlyTrend");
        var monthKeys = Object.keys(monthTotals);
        upsertChart("monthly", monthCanvas, {
            type: "bar",
            data: {
                labels: monthKeys.length ? monthKeys : ["Current Month"],
                datasets: [{
                    label: "Monthly Expenses",
                    data: monthKeys.length ? monthKeys.map(function (m) { return monthTotals[m]; }) : [totalExpense],
                    backgroundColor: "#6366f1",
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } }
            }
        });
    }

    function applySavedProfileToHeader(overrideObj) {
        try {
            var p = overrideObj || JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}");
            var name = (p.preferredName || p.fullName || p.lastName || "").trim();
            var roleText = (p.accountType || "").trim();
            if (!name && !roleText) return;

            if (name) {
                document.querySelectorAll(".js-student-name").forEach(function (el) {
                    el.textContent = name;
                });
                document.querySelectorAll(".js-student-avatar").forEach(function (av) {
                    if (p.avatarDataUrl) {
                        av.innerHTML = '<img src="' + p.avatarDataUrl + '" alt="' + name + '" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;" />';
                    } else {
                        av.textContent = name.charAt(0).toUpperCase();
                    }
                });
                var greet = document.getElementById("welcomeGreeting");
                if (greet) greet.textContent = "Hi, " + name + "!";
            }

            if (roleText) {
                document.querySelectorAll(".js-student-role, .js-student-program").forEach(function (el) {
                    el.textContent = roleText;
                });
            }
        } catch (err) {
            // ignore
        }
    }

    applyPersistentTheme(getSavedTheme());

    document.addEventListener("click", function (e) {
        var showChartsBtn = e.target.closest("#showChartsInsightsBtn, .js-show-charts-btn, a, button");
        if (showChartsBtn && /show\s+charts\s*&\s*insights/i.test((showChartsBtn.textContent || "").trim())) {
            e.preventDefault();
            e.stopImmediatePropagation();
            window.location.href = "/Home/Analytics";
            return;
        }

        var notifTab = e.target.closest("#notifFilterTabs .bw-notif-tab");
        if (notifTab) {
            e.preventDefault();
            e.stopImmediatePropagation();
            document.querySelectorAll("#notifFilterTabs .bw-notif-tab").forEach(function (t) {
                t.classList.remove("is-active");
                t.setAttribute("aria-selected", "false");
            });
            notifTab.classList.add("is-active");
            notifTab.setAttribute("aria-selected", "true");
            renderNotificationFilterList(notifTab.getAttribute("data-filter") || "all");
            return;
        }

        var bellBtn = e.target.closest("#notificationBellBtn");
        if (bellBtn) {
            e.preventDefault();
            e.stopImmediatePropagation();
            var panel = document.getElementById("notificationDropdownPanel");
            if (panel) {
                var willOpen = panel.hidden;
                panel.hidden = !willOpen;
                bellBtn.setAttribute("aria-expanded", String(willOpen));
                renderNotificationFilterList(activeNotifFilter);
            }
            return;
        }

        var themeBtn = e.target.closest("#themeToggleBtn");
        if (themeBtn) {
            e.preventDefault();
            e.stopImmediatePropagation();
            applyPersistentTheme(getSavedTheme() === "dark" ? "light" : "dark");
            return;
        }

        var eyeBtn = e.target.closest(".js-toggle-password, .bw-password-eye-btn, .bw-input-action-btn");
        if (eyeBtn) {
            e.preventDefault();
            e.stopImmediatePropagation();
            var targetId = eyeBtn.getAttribute("data-target");
            var input = targetId ? document.getElementById(targetId) : null;
            if (!input && eyeBtn.parentElement) {
                input = eyeBtn.parentElement.querySelector("input");
            }
            if (!input && eyeBtn.closest(".bw-form-group")) {
                input = eyeBtn.closest(".bw-form-group").querySelector("input");
            }
            if (input) {
                var makeVisible = input.type === "password";
                input.type = makeVisible ? "text" : "password";
                renderEyeWithoutSlash(eyeBtn, makeVisible);
            }
            return;
        }

        var openTxBtn = e.target.closest("#openAddTxModalBtn");
        if (openTxBtn) {
            e.preventDefault();
            e.stopImmediatePropagation();
            openTxModalSafe();
            return;
        }

        var closeTxBtn = e.target.closest("#closeAddTxModalBtn, #cancelAddTxBtn");
        if (closeTxBtn) {
            e.preventDefault();
            e.stopImmediatePropagation();
            closeTxModalSafe();
            return;
        }

        var backdrop = e.target.closest("#addTxModalBackdrop");
        if (backdrop && e.target === backdrop) {
            closeTxModalSafe();
        }
    }, true);

    document.addEventListener("change", function (e) {
        var currSel = e.target.closest("#globalCurrencySelect");
        if (currSel) {
            try {
                localStorage.setItem(CURRENCY_KEY, currSel.value);
            } catch (err) {
                // ignore
            }
            applyCurrencyConversionToPage();
            renderTxRows();
            renderAllAnalyticsGraphs();
            return;
        }

        if (e.target.id === "setAccountType") {
            adaptSettingsFieldsToAccountType();
            saveSettingsProfileNow();
            return;
        }

        if (e.target.closest('#setProfileForm input, #setProfileForm select')) {
            saveSettingsProfileNow();
            return;
        }

        if (e.target.closest('#addTransactionForm input[name="Type"]')) {
            fillCategoryDropdown(true);
        }
    }, true);

    document.addEventListener("input", function (e) {
        if (e.target.closest('#setProfileForm input, #setProfileForm textarea')) {
            saveSettingsProfileNow();
        }
    }, true);

    document.addEventListener("submit", function (e) {
        var settingsForm = e.target.closest("#setProfileForm");
        if (settingsForm) {
            e.preventDefault();
            e.stopImmediatePropagation();
            saveSettingsProfileNow();
            return;
        }

        var form = e.target.closest("#addTransactionForm");
        if (!form) return;

        e.preventDefault();
        e.stopImmediatePropagation();

        var descEl = document.getElementById("txDescriptionInput");
        var amtEl = document.getElementById("txAmountInput");
        var catEl = document.getElementById("txCategorySelect");
        var dateEl = document.getElementById("txDateInput");
        var notesEl = document.getElementById("txNotesInput");
        var typeRadio = form.querySelector('input[name="Type"]:checked');

        var desc = (descEl ? descEl.value : "").trim();
        var amt = parseFloat(amtEl ? amtEl.value : "0");
        var cat = (catEl ? catEl.value : "").trim() || "Food";
        var dt = (dateEl ? dateEl.value : "").trim();
        var notes = (notesEl ? notesEl.value : "").trim();
        var txType = typeRadio ? typeRadio.value : "expense";

        if (!desc || !(amt > 0) || !dt) {
            var errEl = document.getElementById("txDescriptionError");
            if (errEl && !desc) errEl.textContent = "Ilagay ang description.";
            return;
        }

        var currentList = readTxList();
        currentList.unshift({
            id: Date.now(),
            type: txType,
            description: desc,
            amount: amt,
            category: cat,
            date: dt,
            notes: notes
        });
        writeTxList(currentList);
        renderTxRows();
        applyCurrencyConversionToPage();
        renderAllAnalyticsGraphs();
        closeTxModalSafe();
    }, true);

    document.addEventListener("DOMContentLoaded", function () {
        applyPersistentTheme(getSavedTheme());
        restoreSettingsProfileFieldsAndRemoveOr();
        initEyeButtonsDefaultNoSlash();
        renderNotificationFilterList(activeNotifFilter);
        fillCategoryDropdown(false);
        setTimeout(function () { fillCategoryDropdown(false); }, 100);
        renderTxRows();
        applySavedProfileToHeader();
        applyCurrencyConversionToPage();
        renderAllAnalyticsGraphs();
    });
})();