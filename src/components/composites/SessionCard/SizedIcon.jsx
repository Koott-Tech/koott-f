import { Icon } from '@/components/primitives/Icon';

/**
 * An icon of the set at the size the 31 Dec frames draw it (15, 17, 18, 19), between the
 * three sizes Icon allows. It takes the colour of the words around it.
 */
export function SizedIcon({ name, size, ...rest }) {
  return <Icon name={name} size={size <= 16 ? 16 : 20} tone="current" style={{ width: size, height: size }} {...rest} />;
}

export default SizedIcon;
