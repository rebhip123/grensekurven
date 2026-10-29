import React, { useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail, ArrowLeft, Loader2 } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import { safeReturnTo, withReturnTo } from "@/lib/authReturnTo";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  // Returadressen skal overleve turen innom «glemt passord».
  const returnTo = safeReturnTo();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await base44.auth.resetPasswordRequest(email);
    } catch {
      // Vis alltid samme svar, uansett om adressen finnes.
    } finally {
      setLoading(false);
      setSent(true);
    }
  };

  return (
    <AuthLayout
      icon={Mail}
      title="Tilbakestill passord"
      subtitle="Vi sender deg en lenke for å lage et nytt passord"
      footer={
        <Link
          to={withReturnTo("/login", returnTo)}
          className="text-primary font-medium hover:underline"
        >
          <ArrowLeft className="w-3 h-3 inline mr-1" />
          Tilbake til innlogging
        </Link>
      }
    >
      {sent ? (
        <p className="text-sm text-foreground text-center">
          Hvis det finnes en konto med denne e-postadressen, får du en lenke for
          å tilbakestille passordet om kort tid.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">E-postadresse</Label>
            <div className="relative">
              <Mail
                className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="email"
                type="email"
                autoComplete="email"
                autoFocus
                placeholder="deg@eksempel.no"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-10 h-12"
                required
              />
            </div>
          </div>
          <Button
            type="submit"
            className="w-full h-12 font-medium"
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Sender …
              </>
            ) : (
              "Send lenke"
            )}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}