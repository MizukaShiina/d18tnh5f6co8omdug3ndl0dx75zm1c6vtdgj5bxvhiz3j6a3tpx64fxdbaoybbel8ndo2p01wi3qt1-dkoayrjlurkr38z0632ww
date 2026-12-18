
/* =========================================================
   1. TEMPORARY CLAIM DATA
   ========================================================= */

let CLAIM_REWARD = "Tier 1";
let CLAIM_ROW_ID = "TEMP-ROW-ID";
let CLAIM_DATA = {};
let ACTIVE_REWARD = null;
let SAVED_ACCOUNT_OPTIONS = new Map();
let SUBMIT_ACCESS_TOKEN = null;
let SUBMIT_ACTIVITY_ID = null;
let CLOSE_ACTIVITY = null;
let submissionInProgress = false;
let claimSubmitted = false;
let closeCountdownTimer = null;
const SUBMIT_ENDPOINT = "/claim-api/discord/activity/claim/submit";

window.addEventListener("claim-ready", (event) => {

    const session = event.detail || {};
    const claimData = session.claim;
    if (
        !claimData ||
        typeof session.accessToken !== "string" ||
        typeof session.activityId !== "string" ||
        typeof session.closeActivity !== "function"
    ) {
        submitBtn.disabled = true;
        setSubmitStatus("The secure claim session is incomplete.", "error");
        return;
    }

    CLAIM_DATA = claimData;
    CLAIM_ROW_ID = claimData.claim_row_id ?? "";
    claimRowId.textContent = CLAIM_ROW_ID;
    CLAIM_REWARD = claimData.claim_reward;
    SUBMIT_ACCESS_TOKEN = session.accessToken;
    SUBMIT_ACTIVITY_ID = session.activityId;
    CLOSE_ACTIVITY = session.closeActivity;
    console.info(
        "[Activity][TEMP] Steam regions received:",
        claimData.steam_regions ?? []
    );

    // Initialize your existing renderer.
    renderRewardControl();

});

/* =========================================================
   2. GLOBAL FIELD DEFINITIONS
   ========================================================= */

const FIELDS = {
    game: {
        element_id: "claim-game",
        type: "select",
        label: "Game",
        placeholder: "Select a game",
        required: true,
        options: [
            { label: "Genshin Impact", value: "Genshin Impact" },
            { label: "Honkai: Star Rail", value: "Honkai: Star Rail" },
            { label: "Wuthering Waves", value: "Wuthering Waves" },
            { label: "Zenless Zone Zero", value: "Zenless Zone Zero" },
            { label: "Arknights: Endfield", value: "Arknights: Endfield" },
            { label: "Silver Palace", value: "Silver Palace" }
        ]
    },

    ign: {
        element_id: "claim-ign",
        type: "text",
        label: "In-game name",
        placeholder: "Enter your IGN",
        required: true
    },

    uid: {
        element_id: "claim-uid",
        type: "text",
        label: "Game UID",
        placeholder: "Enter your UID",
        required: true
    },

    server: {
        element_id: "claim-server",
        type: "select",
        label: "Server",
        placeholder: "Select your server",
        required: true,
        depends_on: "game",
        span: 1
    }
};


/* =========================================================
   3. REWARD FIELD COMPOSITION
   ========================================================= */

const REWARDS = {
    "Monthly Pass": [
        "game",
        "ign",
        "uid",
        "server"
    ],
    "Battle Pass": [
        "game",
        "ign",
        "uid",
        "server"
    ],
    "Steam5": [
        "game",
        "server"
    ],
    "Steam10": [
        "game",
        "server"
    ]
};


/* =========================================================
   4. TIER REWARD OPTIONS AND LABELS
   ========================================================= */

const TIER_REWARDS = {
    "Tier 1": ["Monthly Pass", "Steam5"],
    "Tier 2": ["Battle Pass", "Steam10"]
};

const REWARD_LABELS = {
    "Monthly Pass": "Monthly Pass",
    "Battle Pass": "Battle Pass",
    Steam5: "Steam $5 Equivalent",
    Steam10: "Steam $10 Equivalent"
};


/* =========================================================
   5. FIELD DEPENDENCY RULES
   ========================================================= */

const FIELD_RULES = {
    game: {
        "Genshin Impact": {
            server: [
                { label: "Asia", value: "asia" },
                { label: "America / NA", value: "america" },
                { label: "Europe / EU", value: "europe" },
                { label: "TW / HK / MO", value: "tw_hk_mo" }
            ]
        },

        "Honkai: Star Rail": {
            server: [
                { label: "Asia", value: "asia" },
                { label: "America / NA", value: "america" },
                { label: "Europe / EU", value: "europe" },
                { label: "TW / HK / MO", value: "tw_hk_mo" }
            ]
        },

        "Wuthering Waves": {
            server: [
                { label: "Asia", value: "asia" },
                { label: "Southeast Asia / SEA", value: "sea" },
                { label: "America / NA", value: "america" },
                { label: "Europe / EU", value: "europe" },
                { label: "HMT", value: "hmt" }
            ]
        },

        "Zenless Zone Zero": {
            server: [
                { label: "Asia", value: "asia" },
                { label: "America / NA", value: "america" },
                { label: "Europe / EU", value: "europe" },
                { label: "TW / HK / MO", value: "tw_hk_mo" }
            ]
        },

        "Arknights: Endfield": {
            server: [
                { label: "Asia", value: "asia" },
                { label: "NA / EU", value: "na/eu" }
            ]
        },

        "Silver Palace": {
            server: [
                { label: "Asia", value: "asia" },
                { label: "America / NA", value: "america" },
                { label: "Europe / EU", value: "europe" },
                { label: "TW / HK / MO", value: "tw_hk_mo" }
            ]
        },

        "Steam": {
            server: []
        }
    }
};


/* =========================================================
   6. DOM REFERENCES
   ========================================================= */

const claimForm = document.getElementById("claimForm");
const rewardControl = document.getElementById("rewardControl");
const savedAccountControl = document.getElementById("savedAccountControl");
const formFields = document.getElementById("formFields");
const submitBtn = document.getElementById("submitBtn");
const submitStatus = document.getElementById("submitStatus");
const claimRowId = document.getElementById("claimRowId");
const activityLoading = document.getElementById("activity-loading");
const activityLoadingSpinner = document.getElementById("activity-loading-spinner");
const activityLoadingTrack = document.querySelector(".loading-track");
const activityLoadingTitle = document.getElementById("activity-loading-title");
const activityLoadingMessage = document.getElementById("activity-loading-message");
const activityResultIcon = document.getElementById("activity-result-icon");
const activityResultCountdown = document.getElementById("activity-result-countdown");
const activityResultDismiss = document.getElementById("activity-result-dismiss");
const activityResultClose = document.getElementById("activity-result-close");

function setSubmitStatus(message, state) {
    submitStatus.textContent = message;
    submitStatus.dataset.state = state;
    submitStatus.hidden = !message;
    submitStatus.setAttribute(
        "role",
        state === "error" ? "alert" : "status"
    );
    submitStatus.setAttribute(
        "aria-live",
        state === "error" ? "assertive" : "polite"
    );
}

function dismissActivityResult() {
    if (closeCountdownTimer !== null) {
        window.clearInterval(closeCountdownTimer);
        closeCountdownTimer = null;
    }
    activityLoading.hidden = true;
    activityLoading.removeAttribute("aria-modal");
    activityLoading.classList.remove(
        "is-result",
        "is-result-success",
        "is-result-warning",
        "is-result-error"
    );
}

function closeActivityNow() {
    if (closeCountdownTimer !== null) {
        window.clearInterval(closeCountdownTimer);
        closeCountdownTimer = null;
    }
    CLOSE_ACTIVITY();
}

function showSubmissionProcessing() {
    activityLoading.classList.remove(
        "is-error",
        "is-result",
        "is-result-success",
        "is-result-warning",
        "is-result-error"
    );
    activityLoading.setAttribute("role", "status");
    activityLoading.setAttribute("aria-live", "polite");
    activityLoading.setAttribute("aria-busy", "true");
    activityLoading.removeAttribute("aria-modal");
    activityLoadingTitle.textContent = "Processing your claim";
    activityLoadingMessage.textContent =
        "We're checking your submission and setting up your private thread. "
        + "Please keep this Activity open.";
    activityLoadingSpinner.hidden = false;
    activityLoadingTrack.hidden = false;
    activityResultIcon.hidden = true;
    activityResultCountdown.hidden = true;
    activityResultDismiss.hidden = true;
    activityResultClose.hidden = true;
    activityLoading.hidden = false;
}

function showSubmissionResult(message, options = {}) {
    const {
        title,
        state = "error",
        autoClose = false
    } = options;

    if (closeCountdownTimer !== null) {
        window.clearInterval(closeCountdownTimer);
        closeCountdownTimer = null;
    }

    activityLoading.classList.remove(
        "is-error",
        "is-result-success",
        "is-result-warning",
        "is-result-error"
    );
    activityLoading.classList.add("is-result", `is-result-${state}`);
    activityLoading.setAttribute("role", "dialog");
    activityLoading.setAttribute("aria-modal", "true");
    activityLoading.setAttribute("aria-live", "assertive");
    activityLoading.setAttribute("aria-busy", "false");
    activityLoadingTitle.textContent = title;
    activityLoadingMessage.textContent = message;
    activityLoadingSpinner.hidden = true;
    activityLoadingTrack.hidden = true;
    activityResultIcon.textContent = state === "success" ? "✓" : "!";
    activityResultIcon.hidden = false;
    activityResultCountdown.hidden = !autoClose;
    activityResultDismiss.hidden = autoClose;
    activityResultClose.hidden = false;
    activityLoading.hidden = false;

    if (!autoClose) {
        activityResultDismiss.focus();
        return;
    }

    let remainingSeconds = 5;
    const updateCountdown = () => {
        activityResultCountdown.textContent =
            `Closing Activity in ${remainingSeconds} seconds...`;
    };
    updateCountdown();
    activityResultClose.focus();

    closeCountdownTimer = window.setInterval(() => {
        remainingSeconds -= 1;
        if (remainingSeconds <= 0) {
            closeActivityNow();
            return;
        }
        updateCountdown();
    }, 1000);
}

activityResultDismiss.addEventListener("click", dismissActivityResult);
activityResultClose.addEventListener("click", closeActivityNow);


/* =========================================================
   7. HELPERS
   ========================================================= */

// Escape config values before inserting them into HTML.
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}


// Get the options available for a dependent field.
function getFieldOptions(fieldKey, selectedValues) {
    const field = FIELDS[fieldKey];

    if (fieldKey === "server" && selectedValues.game === "Steam") {
        const regions = Array.isArray(CLAIM_DATA.steam_regions)
            ? CLAIM_DATA.steam_regions
                .filter(region =>
                    region &&
                    (typeof region.id === "string" || typeof region.id === "number") &&
                    typeof region.target === "string" &&
                    String(region.id).trim() &&
                    region.target.trim()
                )
                .map(region => ({
                    label: region.target,
                    value: String(region.id)
                }))
            : [];
        console.info(
            "[Activity][TEMP] Steam selector options:",
            regions
        );
        return regions;
    }

    if (!field.depends_on) {
        return field.options || [];
    }

    const parentValue = selectedValues[field.depends_on];

    return FIELD_RULES[field.depends_on]?.[parentValue]?.[fieldKey] || [];
}


/* =========================================================
   8. FIELD RENDERER
   ========================================================= */

function renderField(fieldKey, selectedValues = {}) {
    const field = FIELDS[fieldKey];

    if (!field) {
        console.warn(`Unknown field: ${fieldKey}`);
        return "";
    }

    // Dependent fields only appear when their parent has a value.
    if (
        field.depends_on &&
        !selectedValues[field.depends_on]
    ) {
        return "";
    }

    const elementId = escapeHTML(field.element_id);
    const label = escapeHTML(field.label);
    const placeholder = escapeHTML(field.placeholder || "");
    const required = field.required ? "required" : "";
    const span = field.span === 2 ? "full-width" : "";
    const inputName = (
        fieldKey === "server" && selectedValues.game === "Steam"
    ) ? "store_product_id" : fieldKey;

    let control = "";

    switch (field.type) {

        case "text":
            control = `
                <input
                    id="${elementId}"
                    name="${escapeHTML(inputName)}"
                    type="text"
                    class="field-control"
                    value="${escapeHTML(selectedValues[fieldKey] || "")}"
                    placeholder="${placeholder}"
                    ${required}
                >
            `;
            break;


        case "select": {
            const options = getFieldOptions(fieldKey, selectedValues);

            control = `
                <select
                    id="${elementId}"
                    name="${escapeHTML(inputName)}"
                    class="field-control"
                    ${required}
                >
                    <option value="" disabled selected>
                        ${options.length
                    ? placeholder || "Select an option"
                    : fieldKey === "server" && selectedValues.game === "Steam"
                        ? "No Steam regions available"
                        : placeholder || "Select an option"}
                    </option>

                    ${options.map(option => {
                            const value = typeof option === "string" ? option : option.value;
                            const optionLabel = typeof option === "string" ? option : option.label;
                            const selected = selectedValues[inputName] === value ? "selected" : "";

                            return `
                            <option value="${escapeHTML(value)}" ${selected}>
                                ${escapeHTML(optionLabel)}
                            </option>
                        `;
                        }).join("")}
                </select>
            `;

            if (fieldKey === "game" && selectedValues.game === "Steam") {
                control = control.replace("<select", "<select disabled");
                control += '<input type="hidden" name="game" value="steam">';
            }
            break;
        }


        default:
            console.warn(`Unsupported field type: ${field.type}`);
            return "";
    }

    return `
        <div class="field ${span}">
            <label class="field-label" for="${elementId}">
                ${label}
            </label>

            ${control}
        </div>
    `;
}


/* =========================================================
   9. FORM RENDERER
   ========================================================= */

function renderRewardFields(rewardKey, selectedValues = {}) {
    const fieldList = REWARDS[rewardKey];

    if (!fieldList) {
        formFields.innerHTML = "";
        formFields.hidden = true;
        return;
    }

    if (rewardKey === "Steam5" || rewardKey === "Steam10") {
        selectedValues.game = "Steam";
    }

    const html = fieldList.map(fieldKey => {
        return renderField(fieldKey, selectedValues);
    }).join("");

    formFields.innerHTML = html;
    formFields.hidden = false;
}

function getSavedAccountOptions(rewardKey) {
    const savedAccounts = CLAIM_DATA.saved_accounts;
    if (!savedAccounts || typeof savedAccounts !== "object") {
        return [];
    }

    if (rewardKey === "Monthly Pass" || rewardKey === "Battle Pass") {
        const gameColumns = [
            ["genshinimpact", "Genshin Impact"],
            ["honkaistarrail", "Honkai: Star Rail"],
            ["wutheringwaves", "Wuthering Waves"],
            ["zenlesszonezero", "Zenless Zone Zero"],
            ["arknightsendfield", "Arknights: Endfield"],
            ["silverpalace", "Silver Palace"]
        ];
        const allowedGames = Array.isArray(CLAIM_DATA.games)
            ? new Set(CLAIM_DATA.games.map(game => String(game).toLowerCase()))
            : null;

        return gameColumns.flatMap(([column, game]) => {
            if (
                allowedGames &&
                !allowedGames.has(game.toLowerCase())
            ) {
                return [];
            }

            const savedValue = savedAccounts[column];
            if (typeof savedValue !== "string") {
                return [];
            }

            const [uid, serverValue] = savedValue.split(",", 2).map(
                value => value.trim()
            );
            if (!uid || !serverValue) {
                return [];
            }

            const server = (
                FIELD_RULES.game[game]?.server || []
            ).find(option =>
                option.value.toLowerCase() === serverValue.toLowerCase()
            );
            if (!server) {
                return [];
            }

            const key = `game:${column}`;
            SAVED_ACCOUNT_OPTIONS.set(key, {
                values: {
                    game,
                    uid,
                    server: server.value
                },
                fields: ["game", "uid", "server"]
            });
            return [{
                key,
                label: `${game} | ${server.label} | UID ${uid}`
            }];
        });
    }

    if (rewardKey === "Steam5" || rewardKey === "Steam10") {
        const savedRegion = savedAccounts.steam;
        if (typeof savedRegion !== "string" || !savedRegion.trim()) {
            return [];
        }

        return (Array.isArray(CLAIM_DATA.steam_regions)
            ? CLAIM_DATA.steam_regions
            : []
        ).flatMap(region => {
            if (
                !region ||
                (typeof region.id !== "string" &&
                    typeof region.id !== "number") ||
                typeof region.target !== "string" ||
                !String(region.id).trim() ||
                region.target.trim().toLowerCase() !==
                savedRegion.trim().toLowerCase()
            ) {
                return [];
            }

            const key = `steam:${region.id}`;
            SAVED_ACCOUNT_OPTIONS.set(key, {
                values: {
                    game: "Steam",
                    store_product_id: String(region.id)
                },
                fields: ["store_product_id"]
            });
            return [{
                key,
                label: `Steam | ${region.target}`
            }];
        });
    }

    return [];
}

function renderSavedAccountControl(rewardKey) {
    SAVED_ACCOUNT_OPTIONS = new Map();
    const options = getSavedAccountOptions(rewardKey);

    if (!options.length) {
        savedAccountControl.hidden = true;
        savedAccountControl.innerHTML = "";
        return;
    }

    savedAccountControl.hidden = false;
    savedAccountControl.innerHTML = `
        <label for="savedAccountSelect">SAVED ACCOUNT</label>
        <select id="savedAccountSelect" name="saved_account">
            <option value="manual" selected>Enter manually</option>
            ${options.map(option => `
                <option value="${escapeHTML(option.key)}">
                    ${escapeHTML(option.label)}
                </option>
            `).join("")}
        </select>
        <p class="saved-account-hint">
            Choosing a saved account fills and locks its fields. Select
            “Enter manually” to edit them.
        </p>
    `;
}

function lockSavedAccountFields(fieldNames) {
    for (const fieldName of fieldNames) {
        const control = Array.from(
            formFields.querySelectorAll("input, select")
        ).find(field => field.name === fieldName);

        if (!control) {
            continue;
        }

        if (control.tagName === "SELECT") {
            if (control.disabled) {
                continue;
            }

            control.disabled = true;
            const hiddenValue = document.createElement("input");
            hiddenValue.type = "hidden";
            hiddenValue.name = fieldName;
            hiddenValue.value = control.value;
            control.insertAdjacentElement("afterend", hiddenValue);
        } else {
            control.readOnly = true;
        }
    }
}


/* =========================================================
   10. REWARD SELECTION
   ========================================================= */

function renderRewardControl() {

    // CASE 1: Incoming value is a tier.
    const tierRewards = TIER_REWARDS[CLAIM_REWARD];

    if (tierRewards) {
        ACTIVE_REWARD = null;
        rewardControl.innerHTML = `
            <select id="reward" name="reward" required>
                <option value="">Choose a reward</option>
                ${tierRewards.map(rewardKey => `
                    <option value="${escapeHTML(rewardKey)}">
                        ${escapeHTML(REWARD_LABELS[rewardKey] || rewardKey)}
                    </option>
                `).join("")}
            </select>
        `;
        renderSavedAccountControl(null);
        formFields.innerHTML = "";
        formFields.hidden = true;
        submitBtn.disabled = true;
        return;
    }

    // CASE 2: Incoming value is an actual reward.
    const rewardLabel = REWARD_LABELS[CLAIM_REWARD];

    if (rewardLabel) {
        ACTIVE_REWARD = CLAIM_REWARD;
        rewardControl.innerHTML = `
            <input
                type="text"
                value="${escapeHTML(rewardLabel)}"
                readonly
            >
            <input
                type="hidden"
                id="reward"
                name="reward"
                value="${escapeHTML(CLAIM_REWARD)}"
            >
        `;

        renderRewardFields(CLAIM_REWARD);
        renderSavedAccountControl(CLAIM_REWARD);
        submitBtn.disabled = false;

        return;
    }

    // CASE 3: Incoming value is invalid.
    rewardControl.innerHTML = `
        <p class="reward-error" role="alert">
            The reward sent to the form is invalid (${escapeHTML(CLAIM_REWARD)}).
            Contact staff and provide row ID:
            ${escapeHTML(CLAIM_ROW_ID)}
        </p>
    `;

    formFields.innerHTML = "";
    formFields.hidden = true;
    renderSavedAccountControl(null);
    submitBtn.disabled = true;
}

rewardControl.addEventListener("change", event => {
    if (event.target.name !== "reward") {
        return;
    }

    const rewardKey = event.target.value;
    ACTIVE_REWARD = rewardKey || null;
    renderRewardFields(rewardKey);
    renderSavedAccountControl(rewardKey);
    submitBtn.disabled = !rewardKey;
});

savedAccountControl.addEventListener("change", event => {
    if (event.target.name !== "saved_account" || !ACTIVE_REWARD) {
        return;
    }

    const savedAccount = SAVED_ACCOUNT_OPTIONS.get(event.target.value);
    if (!savedAccount) {
        renderRewardFields(ACTIVE_REWARD);
        return;
    }

    renderRewardFields(ACTIVE_REWARD, savedAccount.values);
    lockSavedAccountFields(savedAccount.fields);
});


/* =========================================================
   11. FIELD DEPENDENCY LISTENER
   ========================================================= */

claimForm.addEventListener("change", event => {
    const changedField = event.target;

    const fieldKey = changedField.name;

    // Only rerender when the changed field has dependency rules.
    if (!FIELD_RULES[fieldKey]) {
        return;
    }

    // Preserve current values before rebuilding the form.
    const selectedValues = {};

    const currentData = new FormData(claimForm);

    for (const [key, value] of currentData.entries()) {
        selectedValues[key] = value;
    }

    // Clear dependent values when their parent changes.
    const selectedReward = claimForm.elements.namedItem("reward")?.value;

    for (const fieldKey of REWARDS[selectedReward] || []) {
        const field = FIELDS[fieldKey];

        if (field?.depends_on === changedField.name) {
            delete selectedValues[fieldKey];
        }
    }

    renderRewardFields(selectedReward, selectedValues);

    // Restore values for fields that were not removed.
    for (const [key, value] of Object.entries(selectedValues)) {
        const field = FIELDS[key];

        if (!field || field.depends_on) {
            continue;
        }

        const element = document.getElementById(field.element_id);

        if (element) {
            element.value = value;
        }
    }
});


/* =========================================================
   12. FORM SUBMISSION
   ========================================================= */

claimForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (submissionInProgress || claimSubmitted) {
        return;
    }
    if (!SUBMIT_ACCESS_TOKEN || !SUBMIT_ACTIVITY_ID) {
        setSubmitStatus("The secure claim session is unavailable.", "error");
        return;
    }

    const formData = new FormData(claimForm);
    formData.delete("saved_account");
    const submission = Object.fromEntries(formData.entries());

    submissionInProgress = true;
    submitBtn.disabled = true;
    setSubmitStatus("Checking your claim with MizuBot...", "info");
    showSubmissionProcessing();

    try {
        const response = await fetch(SUBMIT_ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${SUBMIT_ACCESS_TOKEN}`
            },
            body: JSON.stringify({
                activity_id: SUBMIT_ACTIVITY_ID,
                submission
            })
        });

        let result;
        try {
            result = await response.json();
        } catch {
            throw new Error("MizuBot returned an invalid response.");
        }
        if (!result || typeof result !== "object" || Array.isArray(result)) {
            throw new Error("MizuBot returned an invalid response.");
        }

        if (
            response.status === 501 &&
            result.message === (
                "Submission was validated, but claim processing is not enabled yet."
            )
        ) {
            setSubmitStatus(
                "Validation passed. Claim processing isn't enabled yet, "
                + "so nothing was saved.",
                "info"
            );
            showSubmissionResult(
                "Validation passed, but nothing was saved yet.",
                {
                    title: "Claim processing unavailable",
                    state: "warning"
                }
            );
            return;
        }

        if (!response.ok || result.success !== true) {
            throw new Error(
                result.message || `Claim submission failed (${response.status}).`
            );
        }

        claimSubmitted = true;
        SUBMIT_ACCESS_TOKEN = null;
        const closeActivity = result.close_activity !== false;
        setSubmitStatus(
            result.message || "Your claim was submitted.",
            "success"
        );
        showSubmissionResult(
            result.message || "Your claim was submitted.",
            {
                title: closeActivity
                    ? "Claim submitted"
                    : "Claim needs attention",
                state: closeActivity ? "success" : "warning",
                autoClose: closeActivity
            }
        );
    } catch (error) {
        console.error("[Activity] Claim submission failed:", error);
        const message = error instanceof Error
            ? error.message
            : "Could not submit your claim.";
        setSubmitStatus(
            message,
            "error"
        );
        showSubmissionResult(
            message,
            {
                title: "Claim not completed",
                state: "error"
            }
        );
    } finally {
        submissionInProgress = false;
        submitBtn.disabled = claimSubmitted;
    }
});


/* =========================================================
   13. INITIALIZATION
   ========================================================= */

formFields.hidden = true;
submitBtn.disabled = true;
renderRewardControl();
