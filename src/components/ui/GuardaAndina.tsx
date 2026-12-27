export function ChakanaMark({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M9 2H15V6H18V9H22V15H18V18H15V22H9V18H6V15H2V9H6V6H9V2Z"
        fill="currentColor"
      />
      <rect x="10" y="10" width="4" height="4" transform="rotate(45 12 12)" fill="#FAF6F0" />
    </svg>
  );
}

export function GuardaAndina({ className = '' }: { className?: string }) {
  return (
    <div className={`w-full overflow-hidden text-piedra-dark select-none ${className}`} aria-hidden="true">
      <svg
        viewBox="0 0 600 12"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-3 block"
        fill="none"
      >
        <pattern id="guarda-andina" x="0" y="0" width="40" height="12" patternUnits="userSpaceOnUse">
          <path d="M0 10H10V6H14V2H26V6H30V10H40" stroke="currentColor" strokeWidth="1.2" />
          <rect x="18.5" y="5.5" width="3" height="3" transform="rotate(45 20 7)" fill="#B84A39" fillOpacity="0.65" />
        </pattern>
        <rect width="600" height="12" fill="url(#guarda-andina)" />
      </svg>
    </div>
  );
}
