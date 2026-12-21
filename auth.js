(function () {
  "use strict";

  const main = document.querySelector("main");

  if (!main) {
    console.error("Fantasy Fairness: main page was not found.");
    return;
  }

  if (document.getElementById("ff-account-panel")) return;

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
    #ff-account-panel h3 { margin: 0 0 10px; }
    #ff-account-panel .ff-account-box form {
      display: grid;
      gap: 9px;
    }
    #ff-account-panel .ff-account-box label {
      display: block;
      font-size: 12px;
      color: var(--muted);
    }
    #ff-account-panel .ff-account-box input { margin-top: 4px; }
    #ff-account-panel .ff-account-message {
      margin-top: 12px;
      font-size: 13px;
      overflow-wrap: anywhere;
    }
    #ff-account-panel .ff-signed-in {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 12px;
    }
    #ff-account-panel [hidden] { display: none !important; }
    #ff-account-panel button:disabled { opacity: .65; cursor: wait; }
    @media (max-width: 650px) {
      #ff-account-panel .ff-account-grid { grid-template-columns: 1fr; }
    }
  `;
  document.head.appendChild(style);

  const panel = document.createElement("section");
  panel.id = "ff-account-panel";
  panel.className = "card";

  panel.innerHTML = `
    <div class="row">
      <div>
        <div class="eyebrow">Your Fantasy Fairness account</div>
        <h2 style="margin:5px 0">Account Center</h2>
        <div class="small">Create an account or sign in to Fantasy Fairness.</div>
      </div>
      <span class="pill" id="ff-account-status" role="status">Connecting...</span>
    </div>

    <div id="ff-account-signed-out" hidden>
      <div class="ff-account-grid">
        <div class="ff-account-box">
          <h3>Log In</h3>
          <form id="ff-login-form">
            <label>Email
              <input type="email" name="email" autocomplete="email"
                placeholder="Your email" maxlength="254" required>
            </label>
            <label>Password
              <input type="password" name="password" autocomplete="current-password"
                placeholder="Your password" required>
            </label>
            <button class="btn" type="submit">Log In</button>
          </form>
          <button class="btn secondary" id="ff-forgot-password" type="button"
            style="margin-top:10px">Forgot Password?</button>
        </div>

        <div class="ff-account-box">
          <h3>Create Account</h3>
          <form id="ff-signup-form">
            <label>Display Name
              <input type="text" name="displayName" autocomplete="name"
                placeholder="Your name" maxlength="60" minlength="2" required>
            </label>
            <label>Email
              <input type="email" name="email" autocomplete="email"
                placeholder="Your email" maxlength="254" required>
            </label>
            <label>Password
              <input type="password" name="password" autocomplete="new-password"
                placeholder="At least 8 characters" minlength="8" required>
            </label>
            <label>Confirm Password
              <input type="password" name="confirmPassword" autocomplete="new-password"
                placeholder="Enter password again" minlength="8" required>
            </label>
            <button class="btn" type="submit">Create Account</button>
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
        <button class="btn secondary" id="ff-logout-button" type="button">Log Out</button>
      </div>
    </div>

    <div id="ff-password-recovery" class="ff-account-box" hidden style="margin-top:14px">
      <h3>Choose a New Password</h3>
      <form id="ff-password-recovery-form">
        <label>New Password
          <input type="password" name="password" autocomplete="new-password"
            minlength="8" placeholder="At least 8 characters" required>
        </label>
        <label>Confirm New Password
          <input type="password" name="confirmPassword" autocomplete="new-password"
            minlength="8" placeholder="Enter password again" required>
        </label>
        <button class="btn" type="submit">Save New Password</button>
      </form>
    </div>

    <div id="ff-account-message" class="ff-account-message"
      role="status" aria-live="polite"></div>
  `;

  main.insertBefore(panel, main.firstChild);

  const byId = (id) => document.getElementById(id);
  const message = byId("ff-account-message");
  const status = byId("ff-account-status");

  function showMessage(text, isError) {
    message.textContent = text || "";
    message.style.color = isError ? "var(--red)" : "var(--gold)";
  }

  function setFormBusy(form, busy) {
    form.querySelectorAll("button").forEach((button) => {
      if (busy) {
        if (!button.dataset.originalText) {
          button.dataset.originalText = button.textContent.trim();
        }
        button.disabled = true;
        button.textContent = "Please wait...";
      } else {
        button.disabled = false;
        button.textContent = button.dataset.originalText || button.textContent;
      }
    });
  }

  function renderAccount(session) {
    const signedIn = Boolean(session && session.user);
    byId("ff-account-signed-out").hidden = signedIn;
    byId("ff-account-signed-in").hidden = !signedIn;

    if (signedIn) {
      const user = session.user;
      const displayName = user.user_metadata && user.user_metadata.display_name;
      byId("ff-account-identity").textContent =
        (displayName ? displayName + " · " : "") + (user.email || "");
      status.textContent = "Signed in";
      status.className = "pill good";
    } else {
      status.textContent = "Signed out";
      status.className = "pill";
    }
  }

  function friendlyError(error, fallback) {
    const text = error && error.message ? error.message : "";

    if (/invalid login credentials/i.test(text)) {
      return "The email or password is incorrect. Please try again.";
    }
    if (/email not confirmed/i.test(text)) {
      return "Please confirm your email address using the link we sent you.";
    }
    if (/user already registered/i.test(text)) {
      return "An account with this email already exists. Try logging in.";
    }
    if (/password should be at least|password.*characters/i.test(text)) {
      return "Your password must be at least 8 characters.";
    }
    if (/rate limit|too many requests/i.test(text)) {
      return "Too many attempts. Please wait a little while and try again.";
    }

    return text || fallback;
  }

  async function startAccountSystem() {
    try {
      const response = await fetch("/api/supabase-config", {
        method: "GET",
        cache: "no-store",
        headers: { "Accept": "application/json" }
      });

      let config;
      try {
        config = await response.json();
      } catch (_) {
        throw new Error("The account configuration returned an invalid response.");
      }

      if (!response.ok || !config || !config.success) {
        throw new Error(
          (config && config.message) || "Could not load the account configuration."
        );
      }

      if (!config.url || !config.key) {
        throw new Error("The account configuration is missing its public connection details.");
      }

      if (!window.supabase ||
          typeof window.supabase.createClient !== "function") {
        throw new Error("The Supabase library did not load. Refresh the page and try again.");
      }

      const client = window.supabase.createClient(config.url, config.key, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true
        }
      });

      window.ffSupabase = client;

      byId("ff-login-form").addEventListener("submit", async (event) => {
        event.preventDefault();

        const form = event.currentTarget;
        const email = form.elements.email.value.trim();
        const password = form.elements.password.value;

        setFormBusy(form, true);
        showMessage("Logging in...", false);

        try {
          const result = await client.auth.signInWithPassword({ email, password });
          if (result.error) throw result.error;

          showMessage("You are logged in!", false);
          form.reset();
        } catch (error) {
          showMessage(friendlyError(error, "Login failed."), true);
        } finally {
          setFormBusy(form, false);
        }
      });

      byId("ff-signup-form").addEventListener("submit", async (event) => {
        event.preventDefault();

        const form = event.currentTarget;
        const displayName = form.elements.displayName.value.trim();
        const email = form.elements.email.value.trim();
        const password = form.elements.password.value;
        const confirmPassword = form.elements.confirmPassword.value;

        if (displayName.length < 2) {
          showMessage("Please enter a display name with at least 2 characters.", true);
          return;
        }
        if (password.length < 8) {
          showMessage("Your password must be at least 8 characters.", true);
          return;
        }
        if (password !== confirmPassword) {
          showMessage("Your passwords do not match.", true);
          return;
        }

        setFormBusy(form, true);
        showMessage("Creating your account...", false);

        try {
          const result = await client.auth.signUp({
            email,
            password,
            options: {
              data: { display_name: displayName },
              emailRedirectTo: window.location.origin
            }
          });

          if (result.error) throw result.error;

          form.reset();

          if (result.data && result.data.session) {
            showMessage("Your account has been created and you are signed in.", false);
          } else {
            showMessage(
              "Account created! Check your email for a confirmation link, then log in.",
              false
            );
          }
        } catch (error) {
          showMessage(friendlyError(error, "Could not create your account."), true);
        } finally {
          setFormBusy(form, false);
        }
      });

      byId("ff-forgot-password").addEventListener("click", async () => {
        const email = byId("ff-login-form").elements.email.value.trim();

        if (!email) {
          showMessage("Enter your email in the Log In box first, then select Forgot Password.", true);
          byId("ff-login-form").elements.email.focus();
          return;
        }

        const button = byId("ff-forgot-password");
        button.disabled = true;
        button.textContent = "Sending...";
        showMessage("Requesting a password reset...", false);

        try {
          const result = await client.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.origin
          });

          if (result.error) throw result.error;

          showMessage(
            "If an account exists for that email, a password-reset link will be sent. Check your inbox and spam folder.",
            false
          );
        } catch (error) {
          showMessage(friendlyError(error, "Could not request a password reset."), true);
        } finally {
          button.disabled = false;
          button.textContent = "Forgot Password?";
        }
      });

      byId("ff-password-recovery-form").addEventListener("submit", async (event) => {
        event.preventDefault();

        const form = event.currentTarget;
        const password = form.elements.password.value;
        const confirmPassword = form.elements.confirmPassword.value;

        if (password.length < 8) {
          showMessage("Your password must be at least 8 characters.", true);
          return;
        }

        if (password !== confirmPassword) {
          showMessage("Your passwords do not match.", true);
          return;
        }

        setFormBusy(form, true);
        showMessage("Updating your password...", false);

        try {
          const result = await client.auth.updateUser({ password });
          if (result.error) throw result.error;

          form.reset();
          byId("ff-password-recovery").hidden = true;
          showMessage("Your password has been updated successfully.", false);
        } catch (error) {
          showMessage(friendlyError(error, "Could not update your password."), true);
        } finally {
          setFormBusy(form, false);
        }
      });

      byId("ff-logout-button").addEventListener("click", async () => {
        const button = byId("ff-logout-button");
        button.disabled = true;
        showMessage("Logging out...", false);

        try {
          const result = await client.auth.signOut();
          if (result.error) throw result.error;

          showMessage("You have been logged out.", false);
        } catch (error) {
          showMessage(friendlyError(error, "Could not log out."), true);
        } finally {
          button.disabled = false;
        }
      });

      client.auth.onAuthStateChange((event, session) => {
        renderAccount(session);

        if (event === "PASSWORD_RECOVERY") {
          byId("ff-password-recovery").hidden = false;
          showMessage("Enter and save your new password below.", false);
        }

        document.dispatchEvent(new CustomEvent("ff:auth-state-changed", {
          detail: { session }
        }));
      });

      const sessionResult = await client.auth.getSession();
      if (sessionResult.error) throw sessionResult.error;

      renderAccount(sessionResult.data.session);

      status.textContent = "Connected";
      status.className = "pill good";

      document.dispatchEvent(new CustomEvent("ff:auth-ready", {
        detail: { client, session: sessionResult.data.session }
      }));

    } catch (error) {
      window.ffSupabase = null;
      status.textContent = "Connection error";
      status.className = "pill bad";

      showMessage(
        friendlyError(error, "Could not connect to the account service. Refresh the page and try again."),
        true
      );

      console.error("Fantasy Fairness account error:", error);
    }
  }

  startAccountSystem();
})();
