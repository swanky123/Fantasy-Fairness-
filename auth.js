(function () {
  "use strict";

  const main = document.querySelector("main");

  if (!main) {
    console.error("Fantasy Fairness: main page was not found.");
    return;
  }

  // Account panel styling
  const style = document.createElement("style");

  style.textContent = `
    #ff-account-panel {
      margin-bottom: 20px;
      border: 1px solid var(--line);
      background: linear-gradient(145deg, #17253b, #101a2b);
    }

    #ff-account-panel .ff-account-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
      margin-top: 14px;
    }

    #ff-account-panel .ff-account-box {
      padding: 14px;
      border: 1px solid var(--line);
      border-radius: 10px;
      background: #0d1828;
    }

    #ff-account-panel h3 {
      margin: 0 0 10px;
    }

    #ff-account-panel .ff-account-box form {
      display: grid;
      gap: 9px;
    }

    #ff-account-panel .ff-account-box label {
      font-size: 12px;
      color: var(--muted);
    }

    #ff-account-panel .ff-account-box input {
      margin-top: 4px;
    }

    #ff-account-panel .ff-account-message {
      margin-top: 12px;
      font-size: 13px;
      color: var(--gold);
    }

    #ff-account-panel .ff-signed-in {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 12px;
    }

    #ff-account-panel [hidden] {
      display: none !important;
    }

    @media (max-width: 650px) {
      #ff-account-panel .ff-account-grid {
        grid-template-columns: 1fr;
      }
    }
  `;

  document.head.appendChild(style);

  // Build the account panel without replacing the existing website.
  const panel = document.createElement("section");

  panel.id = "ff-account-panel";
  panel.className = "card";

  panel.innerHTML = `
    <div class="row">
      <div>
        <div class="eyebrow">Your Fantasy Fairness account</div>
        <h2 style="margin:5px 0">Account Center</h2>
        <div class="small">
          Create an account or sign in to Fantasy Fairness.
        </div>
      </div>
      <span class="pill" id="ff-account-status">Connecting...</span>
    </div>

    <div id="ff-account-signed-out" hidden>
      <div class="ff-account-grid">

        <div class="ff-account-box">
          <h3>Log In</h3>

          <form id="ff-login-form">
            <label>
              Email
              <input
                type="email"
                name="email"
                autocomplete="email"
                placeholder="Your email"
                required
              >
            </label>

            <label>
              Password
              <input
                type="password"
                name="password"
                autocomplete="current-password"
                placeholder="Your password"
                required
              >
            </label>

            <button class="btn" type="submit">
              Log In
            </button>
          </form>
        </div>

        <div class="ff-account-box">
          <h3>Create Account</h3>

          <form id="ff-signup-form">
            <label>
              Display Name
              <input
                type="text"
                name="displayName"
                autocomplete="name"
                placeholder="Your name"
                maxlength="60"
                required
              >
            </label>

            <label>
              Email
              <input
                type="email"
                name="email"
                autocomplete="email"
                placeholder="Your email"
                required
              >
            </label>

            <label>
              Password
              <input
                type="password"
                name="password"
                autocomplete="new-password"
                placeholder="At least 8 characters"
                minlength="8"
                required
              >
            </label>

            <label>
              Confirm Password
              <input
                type="password"
                name="confirmPassword"
                autocomplete="new-password"
                placeholder="Enter password again"
                minlength="8"
                required
              >
            </label>

            <button class="btn" type="submit">
              Create Account
            </button>
          </form>
        </div>

      </div>
    </div>

    <div id="ff-account-signed-in" hidden>
      <div class="ff-signed-in">
        <div>
          <div class="good"><b>You are signed in!</b></div>
          <div id="ff-account-identity" class="small"></div>
        </div>

        <button class="btn secondary" id="ff-logout-button" type="button">
          Log Out
        </button>
      </div>
    </div>

    <div
      id="ff-account-message"
      class="ff-account-message"
      role="status"
      aria-live="polite"
    ></div>
  `;

  main.insertBefore(panel, main.firstChild);

  const byId = function (id) {
    return document.getElementById(id);
  };

  const message = byId("ff-account-message");
  const status = byId("ff-account-status");

  function showMessage(text, isError) {
    message.textContent = text;
    message.style.color = isError ? "var(--red)" : "var(--gold)";
  }

  function setBusy(form, busy) {
    const buttons = form.querySelectorAll("button");

    buttons.forEach(function (button) {
      button.disabled = busy;
      button.textContent = busy ? "Please wait..." :
        button.dataset.originalText;
    });
  }

  document.querySelectorAll(
    "#ff-login-form button, #ff-signup-form button"
  ).forEach(function (button) {
    button.dataset.originalText = button.textContent.trim();
  });

  function renderAccount(session) {
    const signedIn = Boolean(session && session.user);

    byId("ff-account-signed-out").hidden = signedIn;
    byId("ff-account-signed-in").hidden = !signedIn;

    if (signedIn) {
      const user = session.user;
      const displayName =
        user.user_metadata &&
        user.user_metadata.display_name;

      byId("ff-account-identity").textContent =
        (displayName ? displayName + " · " : "") + user.email;

      status.textContent = "Signed in";
      status.className = "pill good";
    } else {
      status.textContent = "Signed out";
      status.className = "pill";
    }
  }

  async function startAccountSystem() {
    try {
      // Get the public connection information from Vercel.
      const response = await fetch("/api/supabase-config", {
        method: "GET",
        cache: "no-store"
      });

      const config = await response.json();

      if (!response.ok || !config.success) {
        throw new Error(
          config.message || "Could not load Supabase configuration."
        );
      }

      if (!window.supabase ||
          typeof window.supabase.createClient !== "function") {
        throw new Error("The Supabase library did not load.");
      }

      // Create the Supabase browser client.
      const client = window.supabase.createClient(
        config.url,
        config.publishableKey,
        {
          auth: {
            autoRefreshToken: true,
            persistSession: true,
            detectSessionInUrl: true
          }
        }
      );

      // Keep this available for the next Fantasy Fairness features.
      window.ffSupabase = client;

      // Log in
      byId("ff-login-form").addEventListener("submit", async function (event) {
        event.preventDefault();

        const form = event.currentTarget;
        const email = form.elements.email.value.trim();
        const password = form.elements.password.value;

        setBusy(form, true);
        showMessage("Logging in...", false);

        try {
          const result = await client.auth.signInWithPassword({
            email: email,
            password: password
          });

          if (result.error) throw result.error;

          showMessage("You are logged in!", false);
          form.reset();

        } catch (error) {
          showMessage(error.message || "Login failed.", true);
        } finally {
          setBusy(form, false);
        }
      });

      // Create account
      byId("ff-signup-form").addEventListener("submit", async function (event) {
        event.preventDefault();

        const form = event.currentTarget;

        const displayName =
          form.elements.displayName.value.trim();

        const email =
          form.elements.email.value.trim();

        const password =
          form.elements.password.value;

        const confirmPassword =
          form.elements.confirmPassword.value;

        if (password !== confirmPassword) {
          showMessage("Your passwords do not match.", true);
          return;
        }

        if (displayName.length < 2) {
          showMessage("Please enter a display name with at least 2 characters.", true);
          return;
        }

        setBusy(form, true);
        showMessage("Creating your account...", false);

        try {
          const result = await client.auth.signUp({
            email: email,
            password: password,
            options: {
              data: {
                display_name: displayName
              },
              emailRedirectTo: window.location.origin
            }
          });

          if (result.error) throw result.error;

          form.reset();

          if (result.data.session) {
            showMessage("Your account has been created and you are signed in.", false);
          } else {
            showMessage(
              "Account created! Check your email for a confirmation link, then log in.",
              false
            );
          }

        } catch (error) {
          showMessage(
            error.message || "Could not create your account.",
            true
          );
        } finally {
          setBusy(form, false);
        }
      });

      // Log out
      byId("ff-logout-button").addEventListener("click", async function () {
        showMessage("Logging out...", false);

        const result = await client.auth.signOut();

        if (result.error) {
          showMessage(result.error.message, true);
        } else {
          showMessage("You have been logged out.", false);
        }
      });

      // Update the page when login status changes.
      client.auth.onAuthStateChange(function (_event, session) {
        renderAccount(session);
      });

      // Check whether the user is already logged in.
      const sessionResult = await client.auth.getSession();

      if (sessionResult.error) {
        throw sessionResult.error;
      }

      renderAccount(sessionResult.data.session);

      status.textContent = "Connected";
      status.className = "pill good";

    } catch (error) {
      status.textContent = "Connection error";
      status.className = "pill bad";

      showMessage(
        error.message || "Could not connect to Supabase.",
        true
      );

      console.error("Fantasy Fairness account error:", error);
    }
  }

  startAccountSystem();
})();
