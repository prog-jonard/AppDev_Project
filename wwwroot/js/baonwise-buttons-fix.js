(function () {
    "use strict";

    function onReady(fn) {
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", fn);
        } else {
            fn();
        }
    }

    function safe(name, fn) {
        try {
            fn();
        } catch (err) {
            console.warn("[BaonWise Fix] " + name + ":", err);
        }
    }

    function setModalOpen(modalId, open) {
        var modal = document.getElementById(modalId);
        if (!modal) return;
        modal.hidden = false;
        modal.classList.toggle("is-open", Boolean(open));
        modal.setAttribute("aria-hidden", open ? "false" : "true");
    }

    onReady(function () {
        // 1. Theme Toggle (Light / Dark)
        safe("themeToggle", function () {
            var saved = localStorage.getItem("baonwise_theme_pref") || "light";
            var current = document.documentElement.getAttribute("data-theme") || saved;
            document.documentElement.setAttribute("data-theme", current);
            if (document.body) document.body.setAttribute("data-theme", current);

            document.querySelectorAll("#themeToggleBtn").forEach(function (btn) {
                btn.addEventListener("click", function (e) {
                    e.preventDefault();
                    var active = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
                    var next = active === "dark" ? "light" : "dark";
                    document.documentElement.setAttribute("data-theme", next);
                    if (document.body) document.body.setAttribute("data-theme", next);
                    localStorage.setItem("baonwise_theme_pref", next);
                    document.querySelectorAll('input[name="setThemeMode"]').forEach(function (r) {
                        r.checked = (r.value === next);
                    });
                });
            });

            document.querySelectorAll('input[name="setThemeMode"]').forEach(function (radio) {
                radio.addEventListener("change", function () {
                    if (!radio.checked) return;
                    var val = radio.value;
                    localStorage.setItem("baonwise_theme_pref", val);
                    var effective = val;
                    if (val === "system" && window.matchMedia) {
                        effective = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
                    }
                    document.documentElement.setAttribute("data-theme", effective);
                    if (document.body) document.body.setAttribute("data-theme", effective);
                });
            });
        });

        // 2. Notification Bell & Account Menu Dropdowns
        safe("dropdowns", function () {
            function bindDropdown(btnId, panelId) {
                var btn = document.getElementById(btnId);
                var panel = document.getElementById(panelId);
                if (!btn || !panel) return;

                btn.addEventListener("click", function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    var willOpen = panel.hidden;
                    document.querySelectorAll(".bw-dropdown-panel").forEach(function (p) {
                        p.hidden = true;
                    });
                    panel.hidden = !willOpen;
                    btn.setAttribute("aria-expanded", String(willOpen));
                });

                panel.addEventListener("click", function (e) {
                    e.stopPropagation();
                });
            }

            bindDropdown("notificationBellBtn", "notificationDropdownPanel");
            bindDropdown("accountMenuBtn", "accountDropdownPanel");

            document.addEventListener("click", function () {
                document.querySelectorAll(".bw-dropdown-panel").forEach(function (p) {
                    p.hidden = true;
                });
            });
        });

        // 3. Add Transaction Modal Open / Close
        safe("addTransactionModal", function () {
            document.querySelectorAll("#openAddTxModalBtn, .js-open-add-tx").forEach(function (btn) {
                btn.addEventListener("click", function (e) {
                    e.preventDefault();
                    var dateInput = document.getElementById("txDateInput");
                    if (dateInput && !dateInput.value) {
                        var now = new Date();
                        var iso = now.getFullYear() + "-" +
                            String(now.getMonth() + 1).padStart(2, "0") + "-" +
                            String(now.getDate()).padStart(2, "0");
                        dateInput.value = iso;
                    }
                    setModalOpen("addTxModalBackdrop", true);
                });
            });

            var closeBtn = document.getElementById("closeAddTxModalBtn");
            var cancelBtn = document.getElementById("cancelAddTxBtn");
            var backdrop = document.getElementById("addTxModalBackdrop");

            if (closeBtn) closeBtn.addEventListener("click", function () { setModalOpen("addTxModalBackdrop", false); });
            if (cancelBtn) cancelBtn.addEventListener("click", function () { setModalOpen("addTxModalBackdrop", false); });
            if (backdrop) {
                backdrop.addEventListener("click", function (e) {
                    if (e.target === backdrop) setModalOpen("addTxModalBackdrop", false);
                });
            }
        });

        // 4. Forgot Password Toggle on Login
        safe("forgotPassword", function () {
            var forgotBtn = document.getElementById("forgotPasswordBtn");
            var forgotBox = document.getElementById("forgotPasswordBox");
            var cancelForgot = document.getElementById("cancelForgotBtn");
            var sendReset = document.getElementById("sendResetLinkBtn");
            var loginEmail = document.getElementById("loginEmail");
            var forgotEmail = document.getElementById("forgotPasswordEmail");
            var forgotErr = document.getElementById("forgotPasswordError");
            var forgotOk = document.getElementById("forgotPasswordSuccess");

            if (forgotBtn && forgotBox) {
                forgotBtn.addEventListener("click", function (e) {
                    e.preventDefault();
                    forgotBox.hidden = !forgotBox.hidden;
                    if (!forgotBox.hidden && forgotEmail && loginEmail && loginEmail.value.trim()) {
                        forgotEmail.value = loginEmail.value.trim();
                    }
                });
            }
            if (cancelForgot && forgotBox) {
                cancelForgot.addEventListener("click", function (e) {
                    e.preventDefault();
                    forgotBox.hidden = true;
                });
            }
            if (sendReset) {
                sendReset.addEventListener("click", function (e) {
                    e.preventDefault();
                    var addr = ((forgotEmail && forgotEmail.value) || (loginEmail && loginEmail.value) || "").trim();
                    if (!addr || addr.indexOf("@") === -1) {
                        if (forgotErr) forgotErr.textContent = "Please enter a valid email address.";
                        if (forgotOk) forgotOk.hidden = true;
                        return;
                    }
                    if (forgotErr) forgotErr.textContent = "";
                    if (forgotOk) forgotOk.hidden = true;
                    sendReset.disabled = true;
                    var csrf = (document.querySelector('meta[name="csrf-token"]') || {}).content || "";
                    fetch("/Auth/ForgotPassword", {
                        method: "POST",
                        credentials: "same-origin",
                        headers: { "Content-Type": "application/json", "RequestVerificationToken": csrf },
                        body: JSON.stringify({ email: addr })
                    }).then(function (res) {
                        return res.json().catch(function () { return {}; }).then(function (data) {
                            if (!res.ok || !data.success) {
                                if (forgotErr) forgotErr.textContent = data.message || "Could not send the reset email.";
                                return;
                            }
                            if (forgotOk) {
                                forgotOk.textContent = data.message || "If that email is registered, a reset link is on its way.";
                                forgotOk.hidden = false;
                            }
                        });
                    }).catch(function () {
                        if (forgotErr) forgotErr.textContent = "Could not reach the server.";
                    }).finally(function () {
                        sendReset.disabled = false;
                    });
                });
            }
        });

        // 5. Profile Edit Button in Settings
        safe("profileEdit", function () {
            var editBtn = document.getElementById("setEditProfileBtn");
            var cancelBtn = document.getElementById("setCancelProfileBtn");
            var saveRow = document.getElementById("setProfileSaveRow");
            var fields = [
                "setFullName", "setPreferredName", "setEmail", "setMobileNumber",
                "setAccountType", "setSchool", "setCourse", "setYearLevel",
                "setOccupation", "setIncomeSource"
            ];

            function setEditing(editing) {
                fields.forEach(function (id) {
                    var el = document.getElementById(id);
                    if (el) el.disabled = !editing;
                });
                if (saveRow) saveRow.hidden = !editing;
            }

            if (editBtn) {
                editBtn.addEventListener("click", function (e) {
                    e.preventDefault();
                    setEditing(true);
                });
            }
            if (cancelBtn) {
                cancelBtn.addEventListener("click", function (e) {
                    e.preventDefault();
                    setEditing(false);
                });
            }
        });

        // Escape closes open modals & dropdowns
        document.addEventListener("keydown", function (e) {
            if (e.key === "Escape") {
                setModalOpen("addTxModalBackdrop", false);
                setModalOpen("bwConfirmModalBackdrop", false);
                document.querySelectorAll(".bw-dropdown-panel").forEach(function (p) {
                    p.hidden = true;
                });
            }
        });
    });
})();