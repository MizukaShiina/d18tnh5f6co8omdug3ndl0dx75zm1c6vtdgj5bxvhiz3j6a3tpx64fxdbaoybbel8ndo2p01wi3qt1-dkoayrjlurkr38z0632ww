
/* =========================================================
   1. TEMPORARY CLAIM DATA
   ========================================================= */

let CLAIM_REWARD = "Tier 1";
let CLAIM_ROW_ID = "TEMP-ROW-ID";
let CLAIM_DATA = {};

window.addEventListener("claim-ready", (event) => {

    const claimData = event.detail;

    // Replace hardcoded temporary values.
    CLAIM_DATA = claimData;
    CLAIM_ROW_ID = claimData.claim_row_id;
    CLAIM_REWARD = claimData.claim_reward;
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
            { label: "Steam", value: "Steam" }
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
const formFields = document.getElementById("formFields");
const submitBtn = document.getElementById("submitBtn");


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


/* =========================================================
   10. REWARD SELECTION
   ========================================================= */

function renderRewardControl() {

    // CASE 1: Incoming value is a tier.
    const tierRewards = TIER_REWARDS[CLAIM_REWARD];

    if (tierRewards) {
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

        return;
    }

    // CASE 2: Incoming value is an actual reward.
    const rewardLabel = REWARD_LABELS[CLAIM_REWARD];

    if (rewardLabel) {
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
    submitBtn.disabled = true;
}

rewardControl.addEventListener("change", event => {
    if (event.target.name !== "reward") {
        return;
    }

    const rewardKey = event.target.value;
    renderRewardFields(rewardKey);
    submitBtn.disabled = !rewardKey;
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

claimForm.addEventListener("submit", event => {
    event.preventDefault();

    // TODO: Connect the Activity submission handler here.
});


/* =========================================================
   13. INITIALIZATION
   ========================================================= */

formFields.hidden = true;
submitBtn.disabled = true;
renderRewardControl();
