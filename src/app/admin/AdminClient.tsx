"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function AdminLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (res.ok) router.refresh();
    else setError((await res.json().catch(() => ({}))).error || "Sign-in failed");
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete="current-password"
        className="w-full bg-dark-800 border border-dark-700 rounded-lg px-4 py-2 text-white"
        placeholder="Password"
      />
      {error && <p className="text-danger text-sm">{error}</p>}
      <button className="w-full bg-naija-green text-white py-2 rounded-lg">Sign in</button>
    </form>
  );
}

export function AdminLogout() {
  const router = useRouter();
  return (
    <button
      onClick={async () => {
        await fetch("/api/admin/logout", { method: "POST" });
        router.refresh();
      }}
      className="text-sm text-gray-400 hover:text-white"
    >
      Sign out
    </button>
  );
}

export function ModerateButtons({ id, mode }: { id: string; mode: "pending" | "reported" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const act = async (action: string) => {
    if (action === "remove" && !confirm("Take this review down from the site?")) return;
    setBusy(true);
    await fetch("/api/admin/moderate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    router.refresh();
    setBusy(false);
  };
  const btn = "px-3 py-1 rounded text-xs font-medium disabled:opacity-50";
  return mode === "pending" ? (
    <div className="flex gap-2">
      <button disabled={busy} onClick={() => act("approve")} className={`${btn} bg-naija-green text-white`}>Approve &amp; publish</button>
      <button disabled={busy} onClick={() => act("reject")} className={`${btn} bg-dark-700 text-gray-200`}>Reject</button>
    </div>
  ) : (
    <div className="flex gap-2">
      <button disabled={busy} onClick={() => act("remove")} className={`${btn} bg-danger/80 text-white`}>Take down</button>
      <button disabled={busy} onClick={() => act("keep")} className={`${btn} bg-dark-700 text-gray-200`}>Keep (dismiss reports)</button>
    </div>
  );
}
