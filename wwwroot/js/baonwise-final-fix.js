(function () {
    "use strict";

    var THEME_KEY = "baonwise_persistent_theme";
    var TX_KEY = "baonwise_transactions_v1";
    var PROFILE_KEY = "baonwise_student_profile_v1";
    var CURRENCY_KEY = "baonwise_currency_pref";
    var TX_UPDATED_EVENT = "baonwise:transactions-updated";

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

    function getTodayIso() {
        var d = new Date();
        return (
            d.getFullYear() + "-" +
            String(d.getMonth() + 1).padStart(2, "0") + "-" +
            String(d.getDate()).padStart(2, "0")
        );
    }

    function getDefaultTransactions() {
        var today = getTodayIso();
        return [
            { id: 1001, type: "income", description: "Weekly Baon", amount: 1500, category: "Weekly Baon / Allowance", date: today, notes: "Allowance" },
            { id: 1002, type: "expense", description: "Lunch & Rice Meals", amount: 145, category: "Food", date: today, notes: "Campus food" },
            { id: 1003, type: "expense", description: "Jeepney / LRT Fare", amount: 60, category: "Transportation", date: today, notes: "Pamasahe" },
            { id: 1004, type: "expense", description: "Iced Coffee & Snacks", amount: 95, category: "Coffee & Snacks", date: today, notes: "Afternoon snack" }
        ];
    }

    function readSavedProfile() {
        try {
            return JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}");
        } catch (e) {
            return {};
        }
    }

    function writeSavedProfile(obj) {
        try {
            localStorage.setItem(PROFILE_KEY, JSON.stringify(obj || {}));
        } catch (e) {
            // ignore
        }
    }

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
            if (!parent || parent.tagName === "SCRIPT" || parent.tagName === "STYLE" || parent.tagName === "SELECT" || parent.tagName === "OPTION") continue;
            var raw = node.nodeValue || "";
            if (raw.indexOf("₱") === -1 && raw.indexOf("P") === -1 && !node.bwBasePesoText) continue;
            if (!node.bwBasePesoText) {
                node.bwBasePesoText = raw;
            }
            if (code === "PHP") {
                node.nodeValue = node.bwBasePesoText;
            } else {
                node.nodeValue = node.bwBasePesoText.replace(/(-?)[₱P]([\d,]+(?:\.\d+)?)/g, function (_, neg, numStr) {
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
            ? '<svg class="bw-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/></svg>'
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
        var active = Boolean(isRevealed);
        var strokeW = active ? "3" : "2";
        btnEl.setAttribute("aria-pressed", String(active));
        btnEl.setAttribute("data-visible", String(active));
        btnEl.setAttribute("aria-label", active ? "Hide password" : "Show password");
        btnEl.title = active ? "Hide password" : "Show password";
        btnEl.classList.toggle("is-revealed", active);
        btnEl.style.opacity = active ? "1" : "0.85";
        btnEl.style.fontWeight = active ? "700" : "400";
        btnEl.innerHTML =
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="' + strokeW + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/>' +
            '<circle cx="12" cy="12" r="3"' + (active ? ' fill="currentColor"' : "") + "/>" +
            "</svg>";
    }

    function findPasswordInputForEyeBtn(btnEl) {
        if (!btnEl) return null;
        var targetId = btnEl.getAttribute("data-target") || btnEl.getAttribute("aria-controls") || btnEl.getAttribute("data-input");
        if (targetId) {
            var byId = document.getElementById(targetId);
            if (byId) return byId;
        }
        if (btnEl.previousElementSibling && btnEl.previousElementSibling.tagName === "INPUT") {
            return btnEl.previousElementSibling;
        }
        if (btnEl.parentElement) {
            var inParent = btnEl.parentElement.querySelector('input[type="password"], input[type="text"][data-bw-was-password="1"], input');
            if (inParent) return inParent;
        }
        var group = btnEl.closest(".bw-form-group, .form-group, .bw-input-wrap, .input-group, div");
        if (group) {
            var inGroup = group.querySelector('input[type="password"], input[type="text"][data-bw-was-password="1"]');
            if (inGroup) return inGroup;
        }
        return null;
    }

    function syncAllEyeButtons() {
        document.querySelectorAll(".js-toggle-password, .bw-password-eye-btn, .bw-input-action-btn, [data-toggle='password'], button[aria-label*='password' i], button[title*='password' i]").forEach(function (btn) {
            var inp = findPasswordInputForEyeBtn(btn);
            if (inp && inp.type === "password") {
                inp.dataset.bwWasPassword = "1";
            }
            var isShown = inp ? (inp.type === "text") : false;
            renderEyeWithoutSlash(btn, isShown);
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
            emptyDiv.style.cssText = "padding: 14px; font-size: 13px; opacity: 0.75; text-align: center;";
            emptyDiv.textContent = "No notifications in this tab yet.";
            listEl.appendChild(emptyDiv);
            return;
        }
        filtered.forEach(function (item) {
            var row = document.createElement("div");
            row.style.cssText = "padding: 10px 12px; border-bottom: 1px solid rgba(184, 107, 82, 0.18); font-size: 13px;";
            var strong = document.createElement("div");
            strong.style.fontWeight = "600";
            strong.textContent = item.title;
            var desc = document.createElement("div");
            desc.style.cssText = "opacity: 0.8; margin-top: 2px; font-size: 12px;";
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
        if (inputEl.tagName !== "SELECT") {
            inputEl.placeholder = newPlaceholder;
        }
        inputEl.title = newTitle;
        var group = inputEl.closest(".bw-form-group, .form-group");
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
                var grp = inp.closest(".bw-form-group, .form-group");
                if (grp) grp.style.display = "none";
            });
            return;
        }

        if (role === "Business Owner") {
            [orgInput, roleDetailInput].forEach(function (inp) {
                if (inp && inp.closest(".bw-form-group, .form-group")) {
                    inp.closest(".bw-form-group, .form-group").style.display = "";
                }
            });
            setLabelForInput(orgInput, "Business / Shop Name", "e.g. Jenelle's Cafe or Online Shop", "Enter your business or store name");
            setLabelForInput(roleDetailInput, "Business Type / Industry", "e.g. Food & Beverage, Retail, Services", "Enter your business category or industry");
            if (extraDetailInput) {
                var yrGroup = extraDetailInput.closest(".bw-form-group, .form-group");
                if (yrGroup) yrGroup.style.display = "none";
            }
        } else if (role === "Employee") {
            [orgInput, roleDetailInput].forEach(function (inp) {
                if (inp && inp.closest(".bw-form-group, .form-group")) {
                    inp.closest(".bw-form-group, .form-group").style.display = "";
                }
            });
            setLabelForInput(orgInput, "Company / Employer", "e.g. Company Name", "Enter your current company or employer");
            setLabelForInput(roleDetailInput, "Job Title / Department", "e.g. Analyst, Staff, Operations", "Enter your position or department");
            if (extraDetailInput) {
                var yrGroupEmp = extraDetailInput.closest(".bw-form-group, .form-group");
                if (yrGroupEmp) yrGroupEmp.style.display = "none";
            }
        } else {
            [orgInput, roleDetailInput, extraDetailInput].forEach(function (inp) {
                if (!inp) return;
                var grp = inp.closest(".bw-form-group, .form-group");
                if (grp) grp.style.display = "";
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
            setLabelForInput(extraDetailInput, "Year Level", "e.g. 2nd Year", "Enter your year level");
        }
    }

    function restoreSettingsProfileFieldsAndRemoveOr() {
        if (!document.body) return;

        document.querySelectorAll("span, p, div, label").forEach(function (el) {
            if (el.children.length !== 0) return;
            var rawTxt = (el.textContent || "").replace(/\s+/g, " ").trim();
            if (/^or$/i.test(rawTxt)) {
                var wrap = el.closest(".bw-auth-divider, .bw-or-row") || el;
                if (wrap && !wrap.querySelector("form, input, button, a")) {
                    wrap.style.setProperty("display", "none", "important");
                }
            } else if (/^section\s+[a-z0-9]+$/i.test(rawTxt)) {
                el.style.setProperty("display", "none", "important");
            }
        });

        var pageAttr = document.body.getAttribute("data-page") || "";
        if (pageAttr === "Settings" || /\/Home\/Settings/i.test(window.location.pathname)) {
            var accSelect = document.getElementById("setAccountType");
            if (accSelect && accSelect.tagName === "SELECT") {
                var savedProfile = readSavedProfile();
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

            var prof = readSavedProfile();
            try {
                var stateEl = document.getElementById("baonwiseInitialState");
                var student = stateEl ? (JSON.parse(stateEl.textContent).student || null) : null;
                if (student && student.email) {
                    prof = {
                        fullName: student.fullName || "",
                        preferredName: student.firstName || "",
                        email: student.email || "",
                        accountType: student.accountType || "Student",
                        school: student.school || "",
                        course: student.course || "",
                        yearLevel: student.yearLevel || "",
                        mobileNumber: student.mobileNumber || ""
                    };
                }
            } catch (e) { /* keep saved profile */ }
            function setField(id, value) {
                document.querySelectorAll("[id='" + id + "']").forEach(function (input) {
                    input.value = value || "";
                });
            }
            setField("setFullName", prof.fullName);
            setField("setPreferredName", prof.preferredName);
            setField("setEmail", prof.email);
            setField("setMobileNumber", prof.mobileNumber);
            setField("setAccountType", prof.accountType);
            setField("setSchool", prof.school);
            setField("setCourse", prof.course);
            setField("setYearLevel", prof.yearLevel);

            adaptSettingsFieldsToAccountType();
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

        var existing = readSavedProfile();
        var updated = Object.assign({}, existing, {
            preferredName: finalName || existing.preferredName || "",
            fullName: fullName || existing.fullName || "",
            lastName: lastName || existing.lastName || "",
            accountType: accType,
            email: emailEl ? emailEl.value.trim() : (existing.email || ""),
            school: schoolEl ? schoolEl.value.trim() : (existing.school || ""),
            course: courseEl ? courseEl.value.trim() : (existing.course || "")
        });

        writeSavedProfile(updated);
        applySavedProfileToHeader(updated);
    }

    function persistSettingsProfile() {
        var tokenEl = document.querySelector('input[name="__RequestVerificationToken"]');
        if (!tokenEl) return;
        function field(id) {
            var el = document.getElementById(id);
            return el ? el.value : "";
        }
        var days = Array.prototype.slice
            .call(document.querySelectorAll("#setSchoolDaysChips input[type=checkbox]:checked"))
            .map(function (c) { return parseInt(c.value, 10); })
            .filter(function (n) { return !Number.isNaN(n); });
        fetch("/Auth/UpdateProfile", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json", "RequestVerificationToken": tokenEl.value },
            body: JSON.stringify({
                preferredName: field("setPreferredName"),
                accountType: field("setAccountType") || "Student",
                school: field("setSchool"),
                course: field("setCourse"),
                yearLevel: field("setYearLevel"),
                occupation: field("setOccupation"),
                incomeSource: field("setIncomeSource"),
                incomeFrequency: field("setIncomeFrequency") || "weekly",
                currencyCode: field("globalCurrencySelect") || "PHP",
                weeklyAllowance: parseFloat(field("setWeeklyAllowance")) || 0,
                monthlyBudgetLimit: parseFloat(field("setMonthlyLimit")) || 0,
                schoolDays: days.length ? days : [1, 2, 3, 4, 5]
            })
        }).then(function (res) {
            if (res.ok) window.location.reload();
        }).catch(function () { /* profile stays on screen */ });
    }

    function bindProfilePhotoUpload() {
        var fileInputs = document.querySelectorAll('input[type="file"][accept*="image"], #profilePhotoInput, #avatarFileInput, #setAvatarInput');
        fileInputs.forEach(function (inp) {
            if (inp.dataset.bwPhotoBound === "1") return;
            inp.dataset.bwPhotoBound = "1";
            inp.addEventListener("change", function (e) {
                var file = e.target && e.target.files && e.target.files[0];
                if (!file) return;
                var reader = new FileReader();
                reader.onload = function (ev) {
                    var dataUrl = ev.target && ev.target.result;
                    if (!dataUrl) return;
                    var existing = readSavedProfile();
                    var updated = Object.assign({}, existing, { avatarDataUrl: dataUrl });
                    writeSavedProfile(updated);
                    applySavedProfileToHeader(updated);
                };
                reader.readAsDataURL(file);
            });
        });

        document.querySelectorAll("button, a, label").forEach(function (btn) {
            if (btn.dataset.bwRemoveBound === "1") return;
            var txt = (btn.textContent || "").trim().toLowerCase();
            if (txt === "remove" || /remove\s*photo|remove\s*avatar/i.test(txt)) {
                var inSettingsProfile = btn.closest(".bw-settings-profile-head, .bw-card, #setProfileForm");
                if (inSettingsProfile) {
                    btn.dataset.bwRemoveBound = "1";
                    btn.addEventListener("click", function () {
                        var existing = readSavedProfile();
                        delete existing.avatarDataUrl;
                        writeSavedProfile(existing);
                        applySavedProfileToHeader(existing);
                    });
                }
            }
        });
    }

    function normalizeTx(rawTx) {
        var item = rawTx || {};
        var rawType = String(item.type || item.Type || "expense").toLowerCase().trim();
        var txType = (rawType === "income" || rawType === "inflow" || rawType === "+") ? "income" : "expense";
        var amt = Math.abs(Number(item.amount !== undefined ? item.amount : item.Amount) || 0);

        return {
            id: item.id || item.Id || (Date.now() + Math.floor(Math.random() * 1000)),
            type: txType,
            description: String(item.description || item.Description || item.title || item.Title || "").trim(),
            amount: amt,
            category: String(item.category || item.Category || (txType === "income" ? "Weekly Baon / Allowance" : "Food")).trim(),
            date: String(item.date || item.Date || getTodayIso()).trim(),
            notes: String(item.notes || item.Notes || "").trim()
        };
    }

    function readServerTransactions() {
        var el = document.getElementById("baonwiseInitialState");
        if (!el) return null;
        try {
            var data = JSON.parse(el.textContent);
            if (!Array.isArray(data.allTransactions)) return null;
            return data.allTransactions.map(normalizeTx);
        } catch (e) {
            return null;
        }
    }

    function readTxList() {
        var serverList = readServerTransactions();
        if (serverList) {
            try { localStorage.setItem(TX_KEY, JSON.stringify(serverList)); } catch (e) { /* ignore */ }
            return serverList;
        }
        try {
            var raw = localStorage.getItem(TX_KEY);
            if (raw === null) {
                if (document.getElementById("baonwiseInitialState")) return [];
                var seeded = getDefaultTransactions();
                localStorage.setItem(TX_KEY, JSON.stringify(seeded));
                return seeded;
            }
            var arr = JSON.parse(raw);
            if (!Array.isArray(arr)) return [];
            return arr.map(normalizeTx);
        } catch (err) {
            return getDefaultTransactions();
        }
    }

    function writeTxList(arr) {
        var cleanArr = Array.isArray(arr) ? arr.map(normalizeTx) : [];
        try {
            localStorage.setItem(TX_KEY, JSON.stringify(cleanArr));
        } catch (err) {
            // ignore
        }
        try {
            window.dispatchEvent(new CustomEvent(TX_UPDATED_EVENT, { detail: { transactions: cleanArr } }));
        } catch (e) {
            // ignore
        }
    }

    function addTransactionRecord(txInput) {
        var record = normalizeTx(txInput);
        if (!record.description || !(record.amount > 0) || !record.date) return null;
        var list = readTxList();
        list.unshift(record);
        writeTxList(list);
        syncAllTransactionViews();
        return record;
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
            dateInput.value = getTodayIso();
        }
        fillCategoryDropdown(false);
        backdrop.hidden = false;
        backdrop.removeAttribute("hidden");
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

    function buildTxRowElement(tx) {
        var tr = document.createElement("tr");
        var isInc = tx.type === "income";
        tr.innerHTML =
            '<td><div class="bw-tx-title"></div><div class="bw-tx-note"></div></td>' +
            '<td><span class="bw-cat-chip"></span></td>' +
            '<td class="bw-muted-sm"></td>' +
            '<td><span class="bw-type-badge ' + (isInc ? "is-income" : "is-expense") + '">' + (isInc ? "Income" : "Expense") + "</span></td>" +
            '<td class="bw-text-right bw-tx-amount ' + (isInc ? "is-positive" : "is-negative") + '">' +
            (isInc ? "+" : "-") + convertAndFormatFromPhp(tx.amount) +
            "</td>";
        tr.children[0].querySelector(".bw-tx-title").textContent = tx.description;
        var noteEl = tr.children[0].querySelector(".bw-tx-note");
        if (tx.notes) {
            noteEl.textContent = tx.notes;
        } else {
            noteEl.remove();
        }
        tr.children[1].querySelector(".bw-cat-chip").textContent = tx.category;
        tr.children[2].textContent = tx.date;
        return tr;
    }

    function renderTxRows() {
        var list = readTxList();

        var homeTbody = document.getElementById("recentTransactionsTbody");
        var homeEmptyBox = document.getElementById("recentTransactionsEmpty");
        if (homeTbody) {
            if (!list.length) {
                homeTbody.innerHTML = "";
                if (homeEmptyBox) homeEmptyBox.hidden = false;
            } else {
                if (homeEmptyBox) homeEmptyBox.hidden = true;
                homeTbody.innerHTML = "";
                list.slice(0, 5).forEach(function (tx) {
                    homeTbody.appendChild(buildTxRowElement(tx));
                });
            }
        }

        var pageAttr = document.body ? document.body.getAttribute("data-page") : "";
        var isTxPage = pageAttr === "Transactions" || /\/Home\/Transactions/i.test(window.location.pathname);
        var txTbody =
            document.getElementById("transactionsTbody") ||
            document.getElementById("allTransactionsTbody") ||
            document.getElementById("txTableBody") ||
            (isTxPage ? document.querySelector("table.bw-table tbody, main table tbody") : null);

        if (txTbody && txTbody !== homeTbody) {
            var txEmptyBox =
                document.getElementById("transactionsEmpty") ||
                document.getElementById("txEmptyState") ||
                document.getElementById("recentTransactionsEmpty");

            if (!list.length) {
                txTbody.innerHTML = "";
                if (txEmptyBox) txEmptyBox.hidden = false;
            } else {
                if (txEmptyBox) txEmptyBox.hidden = true;
                txTbody.innerHTML = "";
                list.forEach(function (tx) {
                    txTbody.appendChild(buildTxRowElement(tx));
                });
            }
        }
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

        var rate = (CURRENCY_META[getSavedCurrency()] || CURRENCY_META.PHP).rateFromPhp;
        var txList = readTxList();
        var totalIncome = 0;
        var totalExpense = 0;
        var catTotals = {};
        var monthTotals = {};
        var weekTotals = { "Week 1": 0, "Week 2": 0, "Week 3": 0, "Week 4": 0 };

        txList.forEach(function (rawTx) {
            var tx = normalizeTx(rawTx);
            var amt = (Number(tx.amount) || 0) * rate;
            if (amt <= 0) return;
            if (tx.type === "income") {
                totalIncome += amt;
            } else {
                totalExpense += amt;
                var cat = tx.category || "Food";
                catTotals[cat] = (catTotals[cat] || 0) + amt;

                var dStr = String(tx.date || "");
                var mKey = dStr.length >= 7 ? dStr.slice(0, 7) : "Current Month";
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
                    backgroundColor: ["#3F8262", "#B86B52"],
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
        var palette = ["#B86B52", "#5E3E2F", "#D49A2A", "#3F8262", "#D98A73", "#8A624E", "#E3AC42", "#6E5A4F"];
        upsertChart("category", catCanvas, {
            type: "doughnut",
            data: {
                labels: hasCats ? catKeys : ["No expenses yet"],
                datasets: [{
                    data: hasCats ? catKeys.map(function (k) { return catTotals[k]; }) : [1],
                    backgroundColor: hasCats ? catKeys.map(function (_, i) { return palette[i % palette.length]; }) : ["#EAE0D5"],
                    borderColor: hasCats ? catKeys.map(function () { return "#FBF6F0"; }) : ["#DECDBE"],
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
                    borderColor: "#B86B52",
                    backgroundColor: "rgba(184, 107, 82, 0.18)",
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
                    backgroundColor: "#5E3E2F",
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

    function syncAllTransactionViews() {
        renderTxRows();
        applyCurrencyConversionToPage();
        renderAllAnalyticsGraphs();
    }

    function applySavedProfileToHeader(overrideObj) {
        try {
            var p = overrideObj || readSavedProfile();
            var serverName = "";
            try {
                var stateEl = document.getElementById("baonwiseInitialState");
                if (stateEl) serverName = ((JSON.parse(stateEl.textContent).student || {}).firstName || "").trim();
            } catch (e) { /* keep local name */ }
            var name = (serverName || p.preferredName || p.fullName || p.lastName || "").trim();
            var roleText = (p.accountType || "").trim();

            if (name) {
                document.querySelectorAll(".js-student-name, .bw-profile-name, .bw-settings-profile-name").forEach(function (el) {
                    el.textContent = name;
                });
                var greet = document.getElementById("welcomeGreeting");
                if (greet) greet.textContent = "Hi, " + name + "!";
            }

            document.querySelectorAll(".js-student-avatar, .bw-profile-avatar, .bw-settings-profile-head .bw-avatar, .bw-sidebar .bw-avatar").forEach(function (av) {
                if (p.avatarDataUrl) {
                    av.innerHTML = '<img src="' + p.avatarDataUrl + '" alt="' + (name || "Profile") + '" style="width:100%;height:100%;object-fit:cover;object-position:center;border-radius:inherit;display:block;" />';
                } else if (name) {
                    av.textContent = name.charAt(0).toUpperCase();
                }
            });

            if (roleText) {
                document.querySelectorAll(".js-student-role, .js-student-program, .bw-profile-role").forEach(function (el) {
                    el.textContent = roleText;
                });
            }
        } catch (err) {
            // ignore
        }
    }

    applyPersistentTheme(getSavedTheme());

    window.addEventListener("storage", function (e) {
        if (!e || e.key === TX_KEY) {
            syncAllTransactionViews();
        }
    });

    window.addEventListener(TX_UPDATED_EVENT, function () {
        syncAllTransactionViews();
    });

    document.addEventListener("click", function (e) {
        var eyeBtn = e.target.closest(".js-toggle-password, .bw-password-eye-btn, .bw-input-action-btn, [data-toggle='password'], button[aria-label*='password' i], button[title*='password' i]");
        if (eyeBtn) {
            var input = findPasswordInputForEyeBtn(eyeBtn);
            if (input) {
                e.preventDefault();
                e.stopImmediatePropagation();
                var revealNow = (input.type === "password");
                if (revealNow) {
                    input.dataset.bwWasPassword = "1";
                    input.type = "text";
                    input.setAttribute("type", "text");
                } else {
                    input.type = "password";
                    input.setAttribute("type", "password");
                }
                renderEyeWithoutSlash(eyeBtn, revealNow);
                return;
            }
        }

        var openTxBtn = e.target.closest("#openAddTxModalBtn, .js-open-add-tx-btn, [data-open-add-tx], button, a");
        if (openTxBtn && (
            openTxBtn.id === "openAddTxModalBtn" ||
            openTxBtn.classList.contains("js-open-add-tx-btn") ||
            openTxBtn.hasAttribute("data-open-add-tx") ||
            /^\+?\s*add\s+transaction$/i.test((openTxBtn.textContent || "").trim())
        )) {
            if (document.getElementById("addTxModalBackdrop")) {
                e.preventDefault();
                openTxModalSafe();
                return;
            }
        }

        var showChartsBtn = e.target.closest("#showChartsInsightsBtn, .js-show-charts-btn, a, button");
        if (showChartsBtn && /show\s+charts\s*&\s*insights/i.test((showChartsBtn.textContent || "").trim())) {
            e.preventDefault();
            window.location.href = "/Home/Analytics";
            return;
        }

        var notifTab = e.target.closest("#notifFilterTabs .bw-notif-tab");
        if (notifTab) {
            e.preventDefault();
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
            applyPersistentTheme(getSavedTheme() === "dark" ? "light" : "dark");
            return;
        }

        var closeTxBtn = e.target.closest("#closeAddTxModalBtn, #cancelAddTxBtn");
        if (closeTxBtn) {
            e.preventDefault();
            closeTxModalSafe();
            return;
        }

        var backdrop = e.target.closest("#addTxModalBackdrop");
        if (backdrop && e.target === backdrop) {
            closeTxModalSafe();
        }
    }, true);

    document.addEventListener("change", function (e) {
        if (e.target && e.target.type === "file" && /image/i.test(e.target.accept || "")) {
            var file = e.target.files && e.target.files[0];
            if (file) {
                var reader = new FileReader();
                reader.onload = function (ev) {
                    var dataUrl = ev.target && ev.target.result;
                    if (!dataUrl) return;
                    var existing = readSavedProfile();
                    var updated = Object.assign({}, existing, { avatarDataUrl: dataUrl });
                    writeSavedProfile(updated);
                    applySavedProfileToHeader(updated);
                };
                reader.readAsDataURL(file);
            }
        }

        var currSel = e.target.closest("#globalCurrencySelect");
        if (currSel) {
            try {
                localStorage.setItem(CURRENCY_KEY, currSel.value);
            } catch (err) {
                // ignore
            }
            syncAllTransactionViews();
            return;
        }
        if (e.target.id === "setAccountType") {
            adaptSettingsFieldsToAccountType();
            saveSettingsProfileNow();
            return;
        }
        if (e.target.closest("#setProfileForm input, #setProfileForm select")) {
            saveSettingsProfileNow();
            return;
        }
        if (e.target.closest('#addTransactionForm input[name="Type"]')) {
            fillCategoryDropdown(true);
        }
    });

    document.addEventListener("input", function (e) {
        if (e.target.closest("#setProfileForm input, #setProfileForm textarea")) {
            saveSettingsProfileNow();
        }
    });

    document.addEventListener("submit", function (e) {
        var settingsForm = e.target.closest("#setProfileForm");
        if (settingsForm) {
            e.preventDefault();
            saveSettingsProfileNow();
            persistSettingsProfile();
            return;
        }
        var form = e.target.closest("#addTransactionForm, #txForm, #addTxForm");
        if (!form) return;
        e.preventDefault();

        var descEl = document.getElementById("txDescriptionInput") || form.querySelector('input[name*="Description"], input[name*="Title"]');
        var amtEl = document.getElementById("txAmountInput") || form.querySelector('input[name*="Amount"], input[type="number"]');
        var catEl = document.getElementById("txCategorySelect") || form.querySelector('select[name*="Category"]');
        var dateEl = document.getElementById("txDateInput") || form.querySelector('input[name*="Date"], input[type="date"]');
        var notesEl = document.getElementById("txNotesInput") || form.querySelector('input[name*="Notes"], textarea[name*="Notes"]');
        var typeRadio = form.querySelector('input[name="Type"]:checked') || form.querySelector('select[name*="Type"]');

        var desc = (descEl ? descEl.value : "").trim();
        var amt = parseFloat(amtEl ? amtEl.value : "0");
        var cat = (catEl ? catEl.value : "").trim() || "Food";
        var dt = (dateEl ? dateEl.value : "").trim() || getTodayIso();
        var notes = (notesEl ? notesEl.value : "").trim();
        var txType = typeRadio ? typeRadio.value : "expense";

        if (!desc || !(amt > 0)) {
            var errEl = document.getElementById("txDescriptionError");
            if (errEl && !desc) errEl.textContent = "Ilagay ang description.";
            return;
        }

        addTransactionRecord({
            type: txType,
            description: desc,
            amount: amt,
            category: cat,
            date: dt,
            notes: notes
        });
        if (form.reset) form.reset();
        closeTxModalSafe();
    });

    document.addEventListener("DOMContentLoaded", function () {
        applyPersistentTheme(getSavedTheme());
        restoreSettingsProfileFieldsAndRemoveOr();
        bindProfilePhotoUpload();
        syncAllEyeButtons();
        setTimeout(syncAllEyeButtons, 150);
        renderNotificationFilterList(activeNotifFilter);
        fillCategoryDropdown(false);
        setTimeout(function () { fillCategoryDropdown(false); }, 100);
        applySavedProfileToHeader();
        syncAllTransactionViews();
    });
})();
