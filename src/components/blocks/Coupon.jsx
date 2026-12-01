import './blocks.css'

/**
 * A redeemable ticket.
 *
 * <Coupon title="..." label="Movie night pass" headline="You pick the movie" valid="any night before Dec 23">
 *   Fine print goes here.
 * </Coupon>
 */
export default function Coupon({
  title,
  label,
  headline,
  valid,
  hint = 'Screenshot this and send it to me to redeem.',
  children,
}) {
  return (
    <>
      <h2 className="sheet__title" id="sheet-title">{title}</h2>
      <div className="coupon">
        <span className="coupon__label">{label}</span>
        <b className="coupon__headline">{headline}</b>
        {children && <p>{children}</p>}
        {valid && <span className="coupon__label">Valid {valid}</span>}
      </div>
      {hint && <p className="block-hint">{hint}</p>}
    </>
  )
}
