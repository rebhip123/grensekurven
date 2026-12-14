import { referenceCredit } from "@/lib/imageAttribution";
export default function ReferenceCredit({ reference }) {
  const credit = referenceCredit(reference);
  if (!credit) return null;
  const entries = [
    credit.sourceLabel && {text:credit.sourceLabel,url:credit.sourceUrl},
    credit.credit && {text:credit.credit},
    credit.license && {text:credit.license,url:credit.licenseUrl},
  ].filter(Boolean);
  return <>{entries.map((entry,i)=><span key={i}>{i>0?" · ":""}{entry.url?<a href={entry.url} target="_blank" rel="noreferrer noopener" className="underline">{entry.text}</a>:entry.text}</span>)}</>;
}
