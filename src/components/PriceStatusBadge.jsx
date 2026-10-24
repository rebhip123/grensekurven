const TONES = {
  green: "bg-[#E7F2EC] text-[#165D39]",
  amber: "bg-amber-100 text-amber-800",
  slate: "bg-slate-100 text-slate-500",
};

export default function PriceStatusBadge({ status }) {
  if (!status) return null;
  return (
    <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${TONES[status.tone] || TONES.slate}`}>
      {status.label}
    </span>
  );
}