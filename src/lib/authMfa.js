import { account } from "@/lib/account";

export async function loginWithMfa(email, password) {
  return account.auth.login(email, password);
}

export async function loginWithSocial() {
  throw new Error("Social sign-in is not available. Use email and password.");
}

export function loginWithGoogle() {
  return loginWithSocial();
}
