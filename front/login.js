let authMode = "signin"; // "signin" | "signup" | "forgot" | "recovery"

const authTabs = document.getElementById("auth-tabs");
const tabSignin = document.getElementById("tab-signin");
const tabSignup = document.getElementById("tab-signup");
const subtitle = document.getElementById("auth-subtitle");
const submitBtn = document.getElementById("btn-auth-submit");
const emailGroup = document.getElementById("email-group");
const emailInput = document.getElementById("auth-email");
const passwordGroup = document.getElementById("password-group");
const passwordInput = document.getElementById("auth-password");
const forgotPwBtn = document.getElementById("btn-forgot-pw");
const confirmGroup = document.getElementById("confirm-password-group");
const confirmInput = document.getElementById("auth-confirm-password");
const pwMatchHint = document.getElementById("pw-match-hint");
const backSigninBtn = document.getElementById("btn-back-signin");
const messageBox = document.getElementById("auth-message");
const authForm = document.getElementById("auth-form");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function showMessage(text, type = "error") {
  messageBox.textContent = text;
  messageBox.className = `auth-message ${type}`;
  messageBox.hidden = false;
}

function clearMessage() {
  messageBox.hidden = true;
  messageBox.textContent = "";
}

function setLoading(isLoading, loadingText = "Please wait...") {
  submitBtn.disabled = isLoading;
  if (isLoading) {
    submitBtn.dataset.originalText = submitBtn.textContent;
    submitBtn.textContent = loadingText;
  } else if (submitBtn.dataset.originalText) {
    submitBtn.textContent = submitBtn.dataset.originalText;
  }
}

function resetPasswordFields() {
  passwordInput.value = "";
  confirmInput.value = "";
  confirmInput.classList.remove("input-error", "input-valid");
  pwMatchHint.hidden = true;
  pwMatchHint.textContent = "";
}

function updatePasswordMatchHint() {
  const needsConfirm = authMode === "signup" || authMode === "recovery";
  if (!needsConfirm || !confirmInput.value) {
    confirmInput.classList.remove("input-error", "input-valid");
    pwMatchHint.hidden = true;
    return;
  }

  const matches = passwordInput.value === confirmInput.value;
  confirmInput.classList.toggle("input-valid", matches);
  confirmInput.classList.toggle("input-error", !matches);
  pwMatchHint.textContent = matches
    ? "Passwords match"
    : "Passwords do not match";
  pwMatchHint.className = `field-hint ${matches ? "success" : "error"}`;
  pwMatchHint.hidden = false;
}

function setMode(mode) {
  authMode = mode;
  clearMessage();
  resetPasswordFields();

  const isSignIn = mode === "signin";
  const isSignUp = mode === "signup";
  const isForgot = mode === "forgot";
  const isRecovery = mode === "recovery";

  authTabs.hidden = isForgot || isRecovery;
  tabSignin.classList.toggle("active", isSignIn);
  tabSignup.classList.toggle("active", isSignUp);
  tabSignin.setAttribute("aria-selected", String(isSignIn));
  tabSignup.setAttribute("aria-selected", String(isSignUp));

  emailGroup.hidden = isRecovery;
  passwordGroup.hidden = isForgot;
  forgotPwBtn.hidden = !isSignIn;
  confirmGroup.hidden = !(isSignUp || isRecovery);
  backSigninBtn.hidden = !(isForgot || isRecovery);

  if (isSignIn) {
    subtitle.textContent = "Sign in to access your saved calculation history";
    submitBtn.textContent = "Sign In";
    passwordInput.placeholder = "Enter your password";
    passwordInput.autocomplete = "current-password";
  } else if (isSignUp) {
    subtitle.textContent = "Create an account to save your last 5 LPP calculations";
    submitBtn.textContent = "Create Account";
    passwordInput.placeholder = "At least 6 characters";
    passwordInput.autocomplete = "new-password";
  } else if (isForgot) {
    subtitle.textContent = "Enter your email to receive a password reset link";
    submitBtn.textContent = "Send Reset Link";
  } else {
    subtitle.textContent = "Choose a new password for your Simplexify account";
    submitBtn.textContent = "Update Password";
    passwordInput.placeholder = "Enter new password (min 6 chars)";
    passwordInput.autocomplete = "new-password";
  }
}

tabSignin.addEventListener("click", () => setMode("signin"));
tabSignup.addEventListener("click", () => setMode("signup"));
forgotPwBtn.addEventListener("click", () => setMode("forgot"));
backSigninBtn.addEventListener("click", () => setMode("signin"));

passwordInput.addEventListener("input", updatePasswordMatchHint);
confirmInput.addEventListener("input", updatePasswordMatchHint);

document.querySelectorAll(".pw-toggle").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = document.getElementById(btn.dataset.target);
    const isHidden = target.type === "password";
    target.type = isHidden ? "text" : "password";
    btn.textContent = isHidden ? "Hide" : "Show";
    btn.setAttribute(
      "aria-label",
      isHidden ? "Hide password" : "Show password",
    );
  });
});

// Show auth redirect errors (e.g., expired confirmation/reset links) cleanly
const hashParams = new URLSearchParams(window.location.hash.substring(1));
const authError = hashParams.get("error_description");
if (authError) {
  showMessage(authError.replace(/\+/g, " "));
}

// Detect password recovery links automatically when arriving from reset email
window.sb.auth.onAuthStateChange((event) => {
  if (event === "PASSWORD_RECOVERY") {
    setMode("recovery");
    showMessage("Reset link verified. Enter your new password below.", "success");
  }
});

// If already signed in (and not resetting password), send straight to workspace
(async function checkExistingSession() {
  const isRecoveryLink =
    window.location.hash.includes("type=recovery") ||
    window.location.search.includes("type=recovery");
  if (isRecoveryLink) return;

  const { data } = await window.sb.auth.getSession();
  if (data?.session) {
    window.location.href = "index.html";
  }
})();

authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMessage();

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const confirmPassword = confirmInput.value;

  // 1. Complete Password Recovery
  if (authMode === "recovery") {
    if (password.length < 6) {
      showMessage("New password must be at least 6 characters.");
      passwordInput.focus();
      return;
    }
    if (password !== confirmPassword) {
      updatePasswordMatchHint();
      showMessage("Passwords do not match.");
      confirmInput.focus();
      return;
    }

    setLoading(true, "Updating password...");
    const { error } = await window.sb.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      showMessage(error.message);
      return;
    }

    showMessage("Password updated! Redirecting to Simplexify...", "success");
    setTimeout(() => {
      window.location.href = "index.html";
    }, 1200);
    return;
  }

  // Validate email for Sign In, Sign Up, Forgot Password
  if (!email || !EMAIL_REGEX.test(email)) {
    showMessage("Please enter a valid email address.");
    emailInput.focus();
    return;
  }

  // 2. Forgot Password
  if (authMode === "forgot") {
    setLoading(true, "Sending reset link...");
    const redirectUrl = `${window.location.origin}${window.location.pathname}`;
    const { error } = await window.sb.auth.resetPasswordForEmail(email, {
      redirectTo: redirectUrl,
    });
    setLoading(false);

    if (error) {
      showMessage(error.message);
      return;
    }

    showMessage(
      `Password reset link sent to ${email}. Check your inbox (and spam folder).`,
      "success",
    );
    return;
  }

  // Validate password for Sign In & Sign Up
  if (!password) {
    showMessage("Please enter your password.");
    passwordInput.focus();
    return;
  }
  if (password.length < 6) {
    showMessage("Password must be at least 6 characters.");
    passwordInput.focus();
    return;
  }

  // 3. Create Account
  if (authMode === "signup") {
    if (!confirmPassword) {
      showMessage("Please confirm your password.");
      confirmInput.focus();
      return;
    }
    if (password !== confirmPassword) {
      updatePasswordMatchHint();
      showMessage("Passwords do not match.");
      confirmInput.focus();
      return;
    }

    setLoading(true, "Creating account...");
    const redirectUrl = `${window.location.origin}${window.location.pathname}`;
    const { data, error } = await window.sb.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
      },
    });
    setLoading(false);

    if (error) {
      showMessage(error.message);
      return;
    }

    // If "Confirm email" is OFF, Supabase returns a session immediately
    if (data?.session) {
      showMessage("Account created! Redirecting to Simplexify...", "success");
      setTimeout(() => {
        window.location.href = "index.html";
      }, 900);
    } else {
      showMessage(
        `Account created! Check ${email} for a confirmation link, then sign in.`,
        "success",
      );
    }
    return;
  }

  // 4. Sign In
  setLoading(true, "Signing in...");
  const { error } = await window.sb.auth.signInWithPassword({
    email,
    password,
  });
  setLoading(false);

  if (error) {
    showMessage(error.message);
    return;
  }

  window.location.href = "index.html";
});