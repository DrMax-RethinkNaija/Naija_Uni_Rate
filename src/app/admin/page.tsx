import { isAdmin } from "@/lib/security";
import { getModerationQueue } from "@/lib/data";
import { ABUSE_TAG_LABELS } from "@/lib/constants";
import { REPORT_REASONS, ReportReason } from "@/lib/types";
import { AdminLogin, AdminLogout, ModerateButtons } from "./AdminClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "Moderation", robots: { index: false, follow: false } };

export default async function AdminPage() {
  if (!(await isAdmin())) {
    return (
      <div className="max-w-sm mx-auto px-4 py-16">
        <h1 className="text-xl font-bold text-white mb-4">Moderator sign-in</h1>
        <AdminLogin />
      </div>
    );
  }
  const { pending, reported } = await getModerationQueue();
  const Section = ({ title, items, mode }: { title: string; items: typeof pending; mode: "pending" | "reported" }) => (
    <section className="mb-10">
      <h2 className="text-lg font-bold text-white mb-3">{title} ({items.length})</h2>
      {items.length === 0 && <p className="text-gray-500 text-sm">Nothing waiting.</p>}
      <div className="space-y-4">
        {items.map((r) => (
          <div key={r.id} className="bg-dark-800 border border-dark-700 rounded-xl p-4 text-sm">
            <div className="flex flex-wrap justify-between gap-2 mb-2">
              <p className="text-white font-medium">
                {r.lecturerName} · {r.department} · {r.universityName}
              </p>
              <p className="text-gray-500 text-xs">{new Date(r.createdAt).toLocaleString()}</p>
            </div>
            {r.suggestion && (
              <p className="text-warning text-xs mb-2">
                NEW LECTURER SUGGESTED: &ldquo;{r.suggestion.name}&rdquo;. Check the name on the
                department&apos;s staff page before approving; approving adds them to the site.
              </p>
            )}
            <p className="text-gray-400 text-xs mb-2">
              Teaching {r.teachingRating}/5 · Safety {r.safetyRating}/5 · {r.yearInfo}
              {r.courseCode && ` · ${r.courseCode}`}
            </p>
            {r.abuseTags.length > 0 && (
              <p className="text-red-300 text-xs mb-2">
                Tags: {r.abuseTags.map((t) => ABUSE_TAG_LABELS[t]).join(", ")}
              </p>
            )}
            <p className="text-gray-200 whitespace-pre-line break-words mb-3">{r.reviewText}</p>
            {r.reports.length > 0 && (
              <ul className="mb-3 text-xs text-orange-300 list-disc pl-5">
                {r.reports.map((p) => (
                  <li key={p.id}>
                    {REPORT_REASONS[p.reason as ReportReason] ?? p.reason}
                    {p.details && <>: <span className="text-gray-300">{p.details}</span></>}
                  </li>
                ))}
              </ul>
            )}
            <ModerateButtons id={r.id} mode={mode} />
          </div>
        ))}
      </div>
    </section>
  );
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-white">Moderation</h1>
        <AdminLogout />
      </div>
      <div className="text-xs text-gray-500 mb-8 space-y-1">
        <p>Approve only if the review describes the writer&apos;s own experience, names no students, contains no threats or hate speech, and targets the right lecturer.</p>
        <p>Approving does not mean the claims are true. When in doubt, reject: the review can be resubmitted.</p>
      </div>
      <Section title="Waiting for approval" items={pending} mode="pending" />
      <Section title="Published reviews with open reports" items={reported} mode="reported" />
    </div>
  );
}
