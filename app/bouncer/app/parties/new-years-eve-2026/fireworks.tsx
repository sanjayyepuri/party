import styles from "./invitation.module.css";

const burst = String.raw`     *    .    +
 .     '  |  '     .
   +  \   |   /  *
 *   . \  :  / .   +
   - .  \ | /  . -
. --- : - * - : --- .
   - '  / | \  ' -
 +   ' /  :  \ '   *
   *  /   |   \  +
 .     .  |  .     '
     +    '    *`;

export function Fireworks() {
  return (
    <div className={styles.fireworks} aria-hidden="true">
      <pre>{burst}</pre>
      <pre>{burst}</pre>
      <pre>{burst}</pre>
    </div>
  );
}
