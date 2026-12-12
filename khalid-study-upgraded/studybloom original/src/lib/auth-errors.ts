// Map provider errors to short, safe messages. Never echo raw provider text to the page:
// it can reveal whether an account exists or leak internals.
export function friendlyAuthError(error: { code?: string; message?: string; status?: number }): string {
  switch (error.code) {
    case "invalid_credentials":
      return "Incorrect email or password.";
    case "email_not_confirmed":
      return "Please confirm your email address first. Check your inbox for the link.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "weak_password":
      return "That password is too weak. Try a longer one with letters and numbers.";
    case "user_already_exists":
    case "email_exists":
      return "An account with this email may already exist. Try logging in or resetting your password.";
    case "same_password":
      return "Choose a password you have not used for this account before.";
    default:
      return error.status === 429
        ? "Too many attempts. Please wait a few minutes and try again."
        : "Something went wrong. Please try again.";
  }
}
