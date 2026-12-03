import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { formatValue } from '../../lib/format';

/** A backend value, formatted for its unit, that eases to its new value when it changes. */
export function AnimatedValue({ value, unit, signed, className }) {
  const shown = useAnimatedNumber(value);
  return <span className={className}>{formatValue(shown, unit, { signed })}</span>;
}
