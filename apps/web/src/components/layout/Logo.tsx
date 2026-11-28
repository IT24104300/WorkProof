import Link from 'next/link';

export function Logo({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 font-semibold tracking-tight">
      <img src="/icons/icon.svg" alt="" width={28} height={28} className="rounded-md" />
      <span>WorkProof</span>
    </Link>
  );
}
