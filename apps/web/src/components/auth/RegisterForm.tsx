"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { FormAlert } from "@/components/ui/FormAlert";
import type { AccountType } from "@/lib/auth/types";
import { ROLE_HOME } from "@/lib/auth/types";
import { compact, emailError, fromApiError, passwordError, phoneError, type FieldErrors } from "@/lib/auth/validation";

import { useAuth } from "./AuthProvider";

const ACCOUNT_TYPES: { value: AccountType; label: string; description: string }[] = [
  { value: "CUSTOMER", label: "I want to book tables", description: "Find restaurants and manage your reservations." },
  { value: "RESTAURANT_OWNER", label: "I own a restaurant", description: "List your restaurant after platform review." },
];

export function RegisterForm() {
  const { register } = useAuth();
  const router = useRouter();
  const initialType: AccountType = useSearchParams().get("type") === "owner" ? "RESTAURANT_OWNER" : "CUSTOMER";
  const [accountType, setAccountType] = useState<AccountType>(initialType);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const found = compact({
      displayName: displayName.trim() ? undefined : "Enter your name.",
      email: emailError(email),
      password: passwordError(password),
      phone: phoneError(phone),
    });
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      const user = await register({
        accountType,
        displayName: displayName.trim(),
        email: email.trim(),
        password,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
      });
      router.replace(ROLE_HOME[user.role]);
    } catch (err) {
      const { fields, form } = fromApiError(err);
      setErrors(fields);
      setFormError(form);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FormAlert message={formError} />
      <fieldset>
        <legend className="text-sm font-medium text-stone-800">Account type</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {ACCOUNT_TYPES.map((t) => (
            <label
              key={t.value}
              className="flex cursor-pointer gap-3 rounded-lg border border-stone-300 p-3 has-[:checked]:border-amber-700 has-[:checked]:bg-amber-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-amber-700/30"
            >
              <input
                type="radio"
                name="accountType"
                value={t.value}
                checked={accountType === t.value}
                onChange={() => setAccountType(t.value)}
                className="mt-1 accent-amber-800"
              />
              <span>
                <span className="block text-sm font-semibold text-stone-900">{t.label}</span>
                <span className="block text-sm text-stone-600">{t.description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Full name" autoComplete="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} error={errors.displayName} />
      <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
      <Field
        label="Password"
        type="password"
        autoComplete="new-password"
        hint="10 to 72 characters. A short phrase is easy to remember."
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={errors.password}
      />
      <Field
        label="Phone (optional)"
        type="tel"
        autoComplete="tel"
        hint="Restaurants use it to reach you about a booking."
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        error={errors.phone}
      />
      <Button type="submit" busy={busy} className="w-full">
        {busy ? "Creating account…" : "Create account"}
      </Button>
      <p className="text-center text-sm text-stone-600">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-amber-800 underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
