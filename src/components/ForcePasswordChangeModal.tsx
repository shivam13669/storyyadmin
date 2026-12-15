import { useState, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertCircle, Check, Eye, EyeOff, Lock, LogOut } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { forceChangeUserPassword } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

export function ForcePasswordChangeModal() {
  const { user, isAuthenticated, refreshUser, logout } = useAuth();
  const { toast } = useToast();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showRequirements, setShowRequirements] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const confirmPasswordRef = useRef<HTMLInputElement>(null);

  if (!isAuthenticated || !user?.mustChangePassword) {
    return null;
  }

  const passwordValidation = {
    length: newPassword.length >= 6,
    uppercase: /[A-Z]/.test(newPassword),
    lowercase: /[a-z]/.test(newPassword),
    number: /[0-9]/.test(newPassword),
    special: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPassword),
  };

  const isPasswordValid = Object.values(passwordValidation).every(Boolean);
  const doPasswordsMatch = newPassword === confirmPassword && newPassword.length > 0;
  const canSubmit = isPasswordValid && doPasswordsMatch && !isLoading;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!isPasswordValid) {
      setError("Password does not meet all security requirements");
      return;
    }

    if (!doPasswordsMatch) {
      setError("Passwords do not match");
      return;
    }

    setIsLoading(true);
    try {
      await forceChangeUserPassword(user.id, newPassword);
      await refreshUser();
      setNewPassword("");
      setConfirmPassword("");
      setShowRequirements(false);
      toast({
        title: "Password Updated",
        description: "Your new password has been saved. You can now use your account.",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to set new password");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={() => {}}>
      <DialogContent
        className="sm:max-w-[425px]"
        hideCloseButton
        onEscapeKeyDown={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-gray-900">
            <Lock className="h-5 w-5 text-blue-600" />
            Set Your New Password
          </DialogTitle>
          <DialogDescription>
            Your password was reset by an administrator. Please create a new password to continue using your account.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* New Password */}
          <div className="space-y-2">
            <Label htmlFor="force-new-password">New Password</Label>
            <div className="relative">
              <Input
                id="force-new-password"
                type={showNewPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (!showRequirements) setShowRequirements(true);
                }}
                onFocus={() => setShowRequirements(true)}
                onKeyDown={(e) => {
                  if (e.key === "Tab" && !e.shiftKey) {
                    e.preventDefault();
                    setShowRequirements(false);
                    confirmPasswordRef.current?.focus();
                  }
                }}
                placeholder="Enter your new password"
                className="pr-10"
                autoFocus
                required
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowNewPassword(!showNewPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                aria-label={showNewPassword ? "Hide password" : "Show password"}
              >
                {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {showRequirements && (
              <div className="mt-2 space-y-1.5 rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs">
                <p className="font-semibold text-gray-700">Password Requirements:</p>
                {[
                  { valid: passwordValidation.length, label: "At least 6 characters" },
                  { valid: passwordValidation.uppercase, label: "One uppercase letter (A-Z)" },
                  { valid: passwordValidation.lowercase, label: "One lowercase letter (a-z)" },
                  { valid: passwordValidation.number, label: "One number (0-9)" },
                  { valid: passwordValidation.special, label: "One special character (!@#$...)" },
                ].map((req) => (
                  <div
                    key={req.label}
                    className={`flex items-center gap-2 ${
                      req.valid ? "text-green-600" : "text-gray-500"
                    }`}
                  >
                    <Check className={`h-3.5 w-3.5 ${req.valid ? "opacity-100" : "opacity-30"}`} />
                    <span>{req.label}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Confirm New Password */}
          <div className="space-y-2">
            <Label htmlFor="force-confirm-password">Confirm New Password</Label>
            <div className="relative">
              <Input
                ref={confirmPasswordRef}
                id="force-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onFocus={() => setShowRequirements(false)}
                placeholder="Confirm your new password"
                className="pr-10"
                required
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {confirmPassword.length > 0 && !doPasswordsMatch && (
              <p className="text-xs text-red-600">Passwords do not match</p>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={logout}
              disabled={isLoading}
              className="gap-2"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </Button>
            <Button type="submit" disabled={!canSubmit} className="flex-1">
              {isLoading ? "Updating..." : "Set New Password"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
