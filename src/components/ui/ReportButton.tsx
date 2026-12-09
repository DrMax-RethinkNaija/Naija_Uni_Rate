"use client";

import { useCallback, useState } from "react";
import { REPORT_REASONS, ReportReason } from "@/lib/types";
import Turnstile from "./Turnstile";

export default function ReportButton({ reviewId }: { reviewId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | "">("");
  const [details, setDetails] = useState("");
  const [token, setToken] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  const onToken = useCallback((t: string) => setToken(t), []);

  if (state === "done") {
    return <p className="text-xs text-gray-500">Thanks. A moderator will look at this review.</p>;
  }
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="text-xs text-gray-500 hover:text-danger underline">
        Report
      </button>
    );
  }
  const submit = async () => {
    if (!reason) return setMsg("Choose a reason");
    setState("sending");
    const res = await fetch(`/api/reviews/${reviewId}/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason, details, turnstileToken: token }),
    });
    if (res.ok) return setState("done");
    setState("error");
    setMsg((await res.json().catch(() => ({}))).error || "Could not send the report");
  };
  return (
    <div className="mt-3 p-3 bg-dark-900 border border-dark-700 rounded-lg space-y-2 w-full">
      <p className="text-xs text-gray-400">Why should a moderator look at this review?</p>
      {(Object.entries(REPORT_REASONS) as [ReportReason, string][]).map(([k, label]) => (
        <label key={k} className="flex items-center gap-2 text-xs text-gray-300">
          <input type="radio" name={`reason-${reviewId}`} checked={reason === k} onChange={() => setReason(k)} />
          {label}
        </label>
      ))}
      <textarea
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        maxLength={2000}
        rows={2}
        placeholder="Details (optional). If you are the lecturer named, say so; you can also use the takedown contact on the Disclaimer page."
        className="w-full bg-dark-800 border border-dark-700 rounded px-2 py-1 text-xs text-white"
      />
      <Turnstile onToken={onToken} />
      {msg && <p className="text-xs text-danger">{msg}</p>}
      <div className="flex gap-3">
        <button onClick={submit} disabled={state === "sending"} className="text-xs bg-danger/80 text-white px-3 py-1 rounded disabled:opacity-50">
          Send report
        </button>
        <button onClick={() => setOpen(false)} className="text-xs text-gray-500">Cancel</button>
      </div>
    </div>
  );
}
