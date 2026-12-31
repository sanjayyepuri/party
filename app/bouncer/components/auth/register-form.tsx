"use client";

import { useState, useEffect } from "react";
import { passkey, signIn, emailOtp, updateUser } from "@/lib/auth-client";
import { useRouter } from "next/navigation";

type Step = "email" | "otp" | "passkey";

// Email validation regex - standard email format
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

function normalizePhone(phone: string): string {
  // Remove all non-digit characters except + for consistent formatting
  return phone.trim().replace(/[^\d+]/g, "");
}

function isValidPhone(phone: string): boolean {
  const trimmed = phone.trim();
  if (!trimmed) return false;

  // Remove all non-digit characters except + for validation
  const cleaned = normalizePhone(trimmed);

  // Must have at least 10 digits (US minimum) and at most 15 digits (E.164 max)
  // Allow + at the start for international format
  if (cleaned.startsWith("+")) {
    // International format: + followed by country code and number
    // Minimum: +1 + 10 digits = 11 characters, Maximum: + followed by up to 15 digits = 16 characters
    return cleaned.length >= 11 && cleaned.length <= 16;
  }

  // Domestic format: 10-15 digits
  return cleaned.length >= 10 && cleaned.length <= 15;
}

export function RegisterForm() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [isPasskeySupported, setIsPasskeySupported] = useState(true); // Default to true to avoid hydration mismatch

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // Validate name, email, and phone before proceeding
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName) {
      setError("Name is required");
      return;
    }
    if (!trimmedEmail) {
      setError("Email is required");
      return;
    }
    if (!isValidEmail(trimmedEmail)) {
      setError("Please enter a valid email address");
      return;
    }
    if (!trimmedPhone) {
      setError("Phone number is required");
      return;
    }
    if (!isValidPhone(trimmedPhone)) {
      setError("Please enter a valid phone number");
      return;
    }

    setLoading(true);

    try {
      // Step 1: Send OTP to email
      // Use "sign-in" type which will allow account creation if user doesn't exist
      const otpResult = await emailOtp.sendVerificationOtp({
        email: trimmedEmail,
        type: "sign-in",
      });

      if (otpResult.error) {
        // Display the error message from Better Auth
        const errorMessage =
          otpResult.error.message || "Failed to send verification code";
        setError(errorMessage);
        setLoading(false);
        return;
      }

      // Move to OTP verification step after the request is accepted
      setStep("otp");
      setLoading(false);
    } catch (err) {
      console.error("OTP send error:", err);
      // Extract error message if available
      const errorMessage =
        err instanceof Error
          ? err.message
          : "An unexpected error occurred. Please try again.";
      setError(errorMessage);
      setLoading(false);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!otp.trim()) {
      setError("Verification code is required");
      return;
    }

    setLoading(true);

    try {
      const trimmedEmail = email.trim();
      const trimmedName = name.trim();

      // Step 2: Verify OTP and sign in (creates account if doesn't exist)
      const signInResult = await signIn.emailOtp({
        email: trimmedEmail,
        otp: otp.trim(),
      });

      if (signInResult.error) {
        const errorMessage =
          signInResult.error.message || "Invalid verification code";
        if (
          errorMessage.includes("expired") ||
          errorMessage.includes("invalid")
        ) {
          setError(
            "Invalid or expired verification code. Please request a new one."
          );
        } else {
          setError(errorMessage);
        }
        setLoading(false);
        return;
      }

      // Step 3: Update user name and phone (since signIn doesn't set these)
      // Both name and phone are required
      // Normalize phone to store only digits and + (removes formatting like spaces, parentheses, dashes)
      const normalizedPhone = normalizePhone(phone);
      const updateData: { name: string; phone: string } = {
        name: trimmedName,
        phone: normalizedPhone,
      };

      const updateResult = await updateUser(updateData);
      if (updateResult.error) {
        console.error("Failed to update user:", updateResult.error);
        // Don't block the flow if update fails, but log it
      }

      // Step 4: Move to passkey creation step
      setStep("passkey");
      setLoading(false);
    } catch (err) {
      console.error("OTP verification error:", err);
      setError("An unexpected error occurred. Please try again.");
      setLoading(false);
    }
  };

  const handlePasskeyCreation = async () => {
    setError("");
    setLoading(true);

    try {
      const trimmedName = name.trim();

      // Step 5: Add passkey to the account
      const passkeyResult = await passkey.addPasskey({
        name: `${trimmedName}'s Passkey`,
      });

      if (passkeyResult.error) {
        const errorMessage =
          passkeyResult.error.message || "Failed to create passkey";

        // Provide user-friendly error messages
        if (
          errorMessage.includes("NotAllowedError") ||
          errorMessage.includes("cancelled")
        ) {
          setError("Passkey creation was cancelled. Please try again.");
        } else if (errorMessage.includes("NotSupportedError")) {
          setError(
            "Passkeys are not supported in this browser. Please use a modern browser that supports WebAuthn."
          );
        } else if (errorMessage.includes("InvalidStateError")) {
          setError("A passkey already exists for this account.");
        } else {
          setError(errorMessage);
        }
        setLoading(false);
        return;
      }

      // Success - redirect to invitations
      router.push("/invitations");
      router.refresh();
    } catch (err) {
      console.error("Passkey creation error:", err);
      setError("An unexpected error occurred. Please try again.");
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setError("");
    setLoading(true);

    try {
      const trimmedEmail = email.trim();
      const otpResult = await emailOtp.sendVerificationOtp({
        email: trimmedEmail,
        type: "sign-in",
      });

      if (otpResult.error) {
        // Display the error message from Better Auth
        const errorMessage =
          otpResult.error.message || "Failed to resend verification code";
        setError(errorMessage);
      } else {
        setError(""); // Clear any previous errors
        // Show success message (you could add a success state here)
      }
      setLoading(false);
    } catch (err) {
      console.error("OTP resend error:", err);
      // Extract error message if available
      const errorMessage =
        err instanceof Error
          ? err.message
          : "An unexpected error occurred. Please try again.";
      setError(errorMessage);
      setLoading(false);
    }
  };

  // Check if passkeys are supported (client-side only to avoid hydration mismatch)
  useEffect(() => {
    setIsPasskeySupported(
      typeof window !== "undefined" &&
        typeof window.PublicKeyCredential !== "undefined"
    );
  }, []);

  return (
    <div className="max-w-md mx-auto">
      <h2 className="text-2xl font-semibold mb-6">Create Account</h2>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded">
          {error}
        </div>
      )}

      {!isPasskeySupported && step === "passkey" && (
        <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 text-yellow-700 rounded">
          Your browser does not support passkeys. Please use a modern browser
          that supports WebAuthn.
        </div>
      )}

      {step === "email" && (
        <form onSubmit={handleEmailSubmit} className="space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm font-medium mb-1">
              Name
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium mb-1">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
            />
          </div>

          <div>
            <label htmlFor="phone" className="block text-sm font-medium mb-1">
              Phone Number
            </label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
              placeholder="+1 (555) 123-4567"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-black text-white py-3 px-4 rounded hover:bg-gray-800 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <span
                  className="h-4 w-4 rounded-full border border-white/40 border-t-white animate-spin"
                  aria-hidden="true"
                />
                <span>Sending verification code...</span>
              </>
            ) : (
              <>
                <span>📧</span>
                <span>Send Verification Code</span>
              </>
            )}
          </button>

          <p className="text-sm text-gray-600 text-center">
            Registration is invite-only. Use the email address you were invited with.
          </p>
        </form>
      )}

      {step === "otp" && (
        <form onSubmit={handleOtpSubmit} className="space-y-4">
          <div>
            <p className="text-sm text-gray-600 mb-4">
              If <strong>{email}</strong> is invited or already registered,
              you’ll receive a verification code. Enter it below.
            </p>
            <label htmlFor="otp" className="block text-sm font-medium mb-1">
              Verification Code
            </label>
            <input
              id="otp"
              type="text"
              value={otp}
              onChange={(e) =>
                setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              required
              maxLength={6}
              placeholder="000000"
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-center text-2xl tracking-widest"
              disabled={loading}
              autoFocus
            />
          </div>

          <button
            type="submit"
            disabled={loading || otp.length !== 6}
            className="w-full bg-black text-white py-3 px-4 rounded hover:bg-gray-800 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <span
                  className="h-4 w-4 rounded-full border border-white/40 border-t-white animate-spin"
                  aria-hidden="true"
                />
                <span>Verifying...</span>
              </>
            ) : (
              <>
                <span>✓</span>
                <span>Verify Code</span>
              </>
            )}
          </button>

          <div className="text-center">
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={loading}
              className="text-sm text-blue-600 hover:underline disabled:text-gray-400"
            >
              Resend code
            </button>
          </div>
        </form>
      )}

      {step === "passkey" && (
        <div className="space-y-4">
          <div className="p-4 bg-green-50 border border-green-200 text-green-700 rounded">
            <p className="font-medium">Email verified!</p>
            <p className="text-sm mt-1">
              Now let&apos;s create a passkey for secure authentication.
            </p>
          </div>

          <button
            type="button"
            onClick={handlePasskeyCreation}
            disabled={loading || !isPasskeySupported}
            className="w-full bg-black text-white py-3 px-4 rounded hover:bg-gray-800 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <span
                  className="h-4 w-4 rounded-full border border-white/40 border-t-white animate-spin"
                  aria-hidden="true"
                />
                <span>Creating passkey...</span>
              </>
            ) : (
              <>
                <span>🔐</span>
                <span>Create Passkey</span>
              </>
            )}
          </button>

          <p className="text-sm text-gray-600 text-center">
            You&apos;ll be prompted to create a passkey using your device&apos;s
            biometric authentication or security key.
          </p>
        </div>
      )}

      <div className="mt-6 text-center text-sm">
        Already have an account?{" "}
        <a href="/auth/login" className="text-blue-600 hover:underline">
          Sign in
        </a>
      </div>
    </div>
  );
}
