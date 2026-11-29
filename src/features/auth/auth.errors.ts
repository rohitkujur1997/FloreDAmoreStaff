import { FirebaseError } from "firebase/app";

export function getAuthErrorMessage(error: unknown): string {
  if (!(error instanceof FirebaseError)) {
    return "Something went wrong. Please try again.";
  }

  switch (error.code) {
    case "auth/invalid-email":
      return "Please enter a valid email address.";

    case "auth/missing-password":
      return "Please enter your password.";

    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Incorrect email address or password.";

    case "auth/user-disabled":
      return "This account has been disabled. Contact the owner.";

    case "auth/too-many-requests":
      return "Too many attempts. Please wait and try again.";

    case "auth/network-request-failed":
      return "Unable to connect. Check your internet connection.";

    case "auth/email-already-in-use":
      return "An account already exists with this email address. Sign in or reset your password.";

    case "auth/weak-password":
      return "The password is too weak.";

    case "auth/operation-not-allowed":
      return "Email/password sign-in is not enabled for this Firebase project.";

    case "auth/user-not-found":
      return "No account was found for this email address.";

    case "auth/invalid-continue-uri":
    case "auth/unauthorized-continue-uri":
      return "Password reset links are not configured for this app yet.";

    default:
      return `Authentication failed (${error.code}). Please try again.`;
  }
}
