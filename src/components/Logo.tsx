/** AmmaGPT's logo: Amma with flowers in front of a purple lotus. */
export default function Logo({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny static SVG, no optimisation needed
    <img src="/logo.svg" alt="" width={size} height={size} className={`inline-block shrink-0 ${className}`} />
  );
}
