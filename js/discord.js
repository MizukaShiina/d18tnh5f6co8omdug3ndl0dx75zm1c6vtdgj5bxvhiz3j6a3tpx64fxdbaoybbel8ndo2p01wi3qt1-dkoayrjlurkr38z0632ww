
import { DiscordSDK, RPCCloseCodes } from "@discord/embedded-app-sdk";

/* ============================================================
   CHUNK 1 — CONFIGURATION
   ============================================================ */

// Discord URL mapping: configure /mizu-api -> oauth.mizu.asia in the Developer Portal.
const API_BASE_URL = "/claim-api";

// Discord Application Client ID
const CLIENT_ID = "1497586423631581194";

/* ============================================================
   CHUNK 2 — INITIALIZATION
   ============================================================ */

const activityLoading = document.getElementById("activity-loading");
const activityLoadingTitle = document.getElementById("activity-loading-title");
const activityLoadingMessage = document.getElementById("activity-loading-message");

let activityInitialized = false;
const DISCORD_READY_TIMEOUT_MS = 15000;

function showActivityLoading(title, message) {
    activityLoading.classList.remove("is-error");
    activityLoading.setAttribute("role", "status");
    activityLoading.setAttribute("aria-live", "polite");
    activityLoading.setAttribute("aria-busy", "true");
    activityLoadingTitle.textContent = title;
    activityLoadingMessage.textContent = message;
    activityLoading.hidden = false;
}

function hideActivityLoading() {
    activityLoading.setAttribute("aria-busy", "false");
    activityLoading.hidden = true;
}

async function waitForDiscordReady(discordSdk) {
    let timeoutId;

    try {
        await Promise.race([
            discordSdk.ready(),
            new Promise((_, reject) => {
                timeoutId = window.setTimeout(
                    () => reject(new Error("Discord Activity handshake timed out.")),
                    DISCORD_READY_TIMEOUT_MS
                );
            })
        ]);
    } finally {
        window.clearTimeout(timeoutId);
    }
}

async function initializeActivity() {

    // Prevent accidental duplicate initialization.
    if (activityInitialized) return;
    activityInitialized = true;

    try {

        showActivityLoading(
            "Connecting to Discord",
            "Starting your secure session..."
        );

        const discordSdk = new DiscordSDK(CLIENT_ID);

        // Establish communication with the Discord client.
        await waitForDiscordReady(discordSdk);

        console.log("[Activity] Discord SDK ready.");

        // Continue to OAuth.
        await authenticateActivity(discordSdk);

    } catch (error) {

        console.error("[Activity] Initialization failed:", error);
        const message = error instanceof Error ? error.message : String(error);

        if (message.includes("frame_id query param is not defined")) {
            showActivityError(
                "Discord didn't provide the Activity frame ID. "
                + "Open this from inside Discord and check the Activity URL mapping."
            );
        } else if (message.includes("handshake timed out")) {
            showActivityError(
                "Discord didn't finish loading the Activity. "
                + "Close and reopen it; check the Activity URL mapping if this continues."
            );
        } else {
            showActivityError("Unable to initialize Discord Activity.");
        }

    }
}


/* ============================================================
   CHUNK 3 — DISCORD OAUTH AUTHORIZATION
   ============================================================ */

async function authenticateActivity(discordSdk) {

    try {

        showActivityLoading(
            "Authorizing with Discord",
            "Approve access if Discord asks you."
        );

        // Request authorization from Discord.
        const { code } = await discordSdk.commands.authorize({

            client_id: CLIENT_ID,
            response_type: "code",
            state: crypto.randomUUID(),
            prompt: "none",
            scope: ["identify"]

        });

        console.log("[Activity] Authorization code received.");

        // Send the authorization code to our backend.
        await connectToBackend(code, discordSdk);

    } catch (error) {

        console.error("[Activity] OAuth failed:", error);
        showActivityError("Discord authorization failed.");

    }

}


/* ============================================================
   CHUNK 4 — BACKEND CONNECTION
   ============================================================ */

async function connectToBackend(code, discordSdk) {

    try {

        showActivityLoading(
            "Preparing your claim",
            "Waiting for MizuBot to load your claim details..."
        );

        const activityId = discordSdk.instanceId;
        if (typeof activityId !== "string" || !activityId.trim()) {
            throw new Error("Discord did not provide an Activity instance ID.");
        }

        const response = await fetch(
            `${API_BASE_URL}/discord/activity/claim/auth`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    code: code,
                    activity_id: activityId
                })
            }
        );

        if (!response.ok) {
            throw new Error(`Backend returned ${response.status}`);
        }

        // Expected backend response:
        // {
        //     success: true,
        //     access_token: "...",
        //     claim: { ... }
        // }

        const result = await response.json();

        if (!result.success) {
            throw new Error(
                result.message || "Backend authentication failed."
            );
        }

        console.log("[Activity] Backend authentication successful.");

        // Continue with Discord SDK authentication.
        await authenticateDiscordUser(result, discordSdk, activityId);

    } catch (error) {

        console.error("[Activity] Backend connection failed:", error);
        showActivityError("Unable to connect to MizuBot.");

    }

}


/* ============================================================
   CHUNK 5 — DISCORD SDK AUTHENTICATION
   ============================================================ */

async function authenticateDiscordUser(result, discordSdk, activityId) {

    try {

        showActivityLoading(
            "Finishing sign-in",
            "Connecting your Discord account..."
        );

        const auth = await discordSdk.commands.authenticate({

            access_token: result.access_token

        });

        if (!auth || !auth.user) {
            throw new Error("Discord did not return a user.");
        }

        console.log(
            "[Activity] Authenticated user:",
            auth.user.username,
            auth.user.id
        );

        // We now have an authenticated Discord identity.
        // The backend has already verified the identity
        // and prepared the associated claim.

        initializeClaim(result.claim, result.access_token, activityId, discordSdk);

    } catch (error) {

        console.error("[Activity] Discord authentication failed:", error);
        showActivityError("Unable to authenticate Discord user.");

    }

}


/* ============================================================
   CHUNK 6 — HAND OFF TO THE CLAIM FORM
   ============================================================ */

function initializeClaim(claimData, accessToken, activityId, discordSdk) {

    if (!claimData) {
        showActivityError("No claim information was provided.");
        return;
    }

    if (
        typeof accessToken !== "string" ||
        !accessToken ||
        typeof activityId !== "string" ||
        !activityId.trim()
    ) {
        showActivityError("The secure claim session is incomplete.");
        return;
    }

    console.log("[Activity] Claim data received.");

    // Notify app.js that the claim is ready.
    window.dispatchEvent(
        new CustomEvent("claim-ready", {
            detail: {
                claim: claimData,
                accessToken,
                activityId,
                closeActivity: () => discordSdk.close(
                    RPCCloseCodes.CLOSE_NORMAL,
                    "Claim completed"
                )
            }
        })
    );
    hideActivityLoading();

}


/* ============================================================
   CHUNK 7 — ERROR HANDLING
   ============================================================ */

function showActivityError(message) {

    console.error("[Activity Error]", message);

    activityLoading.classList.add("is-error");
    activityLoading.setAttribute("role", "alert");
    activityLoading.setAttribute("aria-live", "assertive");
    activityLoading.setAttribute("aria-busy", "false");
    activityLoadingTitle.textContent = "Unable to load your claim";
    activityLoadingMessage.textContent = message;
    activityLoading.hidden = false;

}


/* ============================================================
   CHUNK 8 — STARTUP
   ============================================================ */

// This is the Activity entry point.
initializeActivity();
