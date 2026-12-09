interface BadgeProps {
  moderated: boolean;
}

// "Moderator checked" means the review was read and approved for compliance
// with the terms. It does NOT mean its claims were verified as true.
export default function Badge({ moderated }: BadgeProps) {
  return (
    <span
      title={moderated ? "Read and approved by a moderator. Claims are not independently verified." : "Published without moderation (no abuse reported)"}
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
        moderated
          ? "bg-naija-green/20 text-naija-green-light border border-naija-green/30"
          : "bg-dark-700 text-gray-400 border border-dark-600"
      }`}
    >
      {moderated ? "Moderator checked" : "Not moderated"}
    </span>
  );
}
