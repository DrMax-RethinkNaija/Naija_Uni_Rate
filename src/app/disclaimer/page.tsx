import Link from "next/link";

const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export const metadata = {
  title: "Disclaimer & Terms - RateMyNaijaLecturer",
};

export default function DisclaimerPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-2xl font-bold text-white mb-8">
        Disclaimer & Terms of Use
      </h1>

      <div className="space-y-8 text-gray-300 text-sm leading-relaxed">
        <section>
          <h2 className="text-lg font-semibold text-white mb-3">
            1. Purpose of This Platform
          </h2>
          <p>
            RateMyNaijaLecturer is a platform designed to empower Nigerian
            university students by providing a safe, anonymous space to share
            their genuine experiences with lecturers. The goal is to promote
            transparency, accountability, and safety within Nigerian higher
            education institutions.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-white mb-3">
            2. Anonymity and Privacy
          </h2>
          <p>
            No account, name, email or phone number is needed to post a review,
            and reviews are never linked to their author. To stop spam and vote
            manipulation, we keep a one-way hash of your connection&apos;s IP
            address mixed with a secret that changes daily. It cannot be turned
            back into your IP address, cannot link your activity across days, and
            is deleted after two days. Raw IP addresses are not stored in our
            database, although our hosting provider may keep short-term technical
            logs. Do not put your name, matric number, or details that could
            identify you or other students in a review.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-white mb-3">
            3. Truthfulness & No False Accusations
          </h2>
          <p>
            By submitting a review, you confirm that your review is based on
            your genuine personal experience. <strong>False accusations are
            strictly prohibited and will not be tolerated.</strong> This platform
            exists to protect students, not to defame individuals. Reviews that
            are determined to be fabricated, malicious, or defamatory may be
            removed without notice.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-white mb-3">
            4. User-Submitted Content
          </h2>
          <p>
            All reviews represent the personal opinions and experiences of
            individual users. RateMyNaijaLecturer does not verify, endorse, or
            guarantee the accuracy of any review. The presence of a review does
            not constitute a statement of fact by this platform.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-white mb-3">
            5. Moderation
          </h2>
          <p>
            Reviews that report abuse (sexual harassment, extortion,
            intimidation, grade manipulation or verbal abuse), and reviews of
            lecturers not yet listed, are read by a moderator before they appear.
            These are marked &ldquo;Moderator checked&rdquo;. Other reviews appear
            immediately and are marked &ldquo;Not moderated&rdquo;. A moderator
            check means the review was judged to meet these terms. It does not
            mean the claims in it have been investigated or proven.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-white mb-3">
            6. Limitation of Liability
          </h2>
          <p>
            RateMyNaijaLecturer is provided &ldquo;as is&rdquo; without
            warranties of any kind. We are not responsible for any decisions made
            based on information found on this platform. Users should exercise
            their own judgment and seek additional sources of information when
            making educational decisions.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-white mb-3">
            7. Content Removal
          </h2>
          <p>
            We remove reviews that break these terms, including false
            accusations, hate speech, threats, information that identifies
            reviewers or other students, and content not based on a genuine
            educational experience. Anyone can use the &ldquo;Report&rdquo; link
            on a review. If you are the person named in a review, or represent
            them, and believe it is false or unlawful, write to{" "}
            {CONTACT ? (
              <a href={`mailto:${CONTACT}`} className="text-naija-green hover:underline">{CONTACT}</a>
            ) : (
              "the contact address listed on this page"
            )}{" "}
            with a link to the review and your reasons. We aim to respond within
            7 days and may take the review down while we look into it.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-white mb-3">
            8. Prohibited Use
          </h2>
          <ul className="list-disc list-inside space-y-1">
            <li>Submitting false or fabricated reviews</li>
            <li>Using the platform to conduct personal vendettas</li>
            <li>Submitting reviews for lecturers you have not interacted with</li>
            <li>Spamming or submitting duplicate reviews</li>
            <li>Attempting to identify anonymous reviewers</li>
            <li>
              Using information from this platform to harass or threaten any
              individual
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-white mb-3">
            9. Reporting Abuse
          </h2>
          <p>
            If you are a student experiencing abuse from a lecturer, we
            encourage you to also report to your university&apos;s student
            affairs office, anti-sexual harassment committee, or relevant
            authorities. This platform is a tool for awareness, not a substitute
            for formal reporting channels.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-white mb-3">
            10. Changes to Terms
          </h2>
          <p>
            We may update these terms at any time. Continued use of the platform
            after changes constitutes acceptance of the updated terms.
          </p>
        </section>
      </div>

      <div className="mt-12 pt-8 border-t border-dark-700 text-center">
        <Link
          href="/review/new"
          className="inline-block bg-naija-green hover:bg-naija-green-dark text-white px-6 py-2.5 rounded-lg text-sm font-medium transition-colors"
        >
          Submit a Review
        </Link>
      </div>
    </div>
  );
}
