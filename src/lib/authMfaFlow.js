const unavailable = () => new Error("Social sign-in is not available. Use email and password.");

export class MfaError extends Error {
  constructor(message, status, retryAfter) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }

  get mustSignInAgain() {
    return this.status === 401;
  }
}

export function mfaSession() {
  const reject = () => Promise.reject(new MfaError("Two-factor authentication is not used in this app.", 400));
  return {
    verify: reject,
    sendSignInCode: reject,
    setupAuthenticator: reject,
    confirmAuthenticator: reject,
    sendPhoneCode: reject,
    confirmPhone: reject,
    status: reject,
    sendProofCode: reject,
    removeMethod: reject,
    forgetDevices: reject,
  };
}

export function signInToManageMfa() {
  return Promise.reject(new MfaError("Two-factor authentication is not used in this app.", 400));
}

export function resumeMfa() {
  return Promise.resolve(null);
}

export function loadSignInOptions() {
  return Promise.resolve({
    name: "Sakina",
    auth_config: {
      mfa_policy: "off",
      enable_google_login: false,
      enable_microsoft_login: false,
      enable_facebook_login: false,
      enable_apple_login: false,
    },
  });
}

export async function signInWithProvider() {
  throw unavailable();
}

export function finishSignIn(accessToken, returnTo) {
  if (typeof window === "undefined") return;
  if (new URLSearchParams(window.location.search).get("popup") === "1" && window.opener) {
    window.opener.postMessage({ access_token: accessToken }, window.location.origin);
    window.close();
    return;
  }
  window.location.href = returnTo;
}
