import { useState, type ComponentProps } from 'react';
import { Button } from './Button';

type IconButtonProps = Omit<ComponentProps<typeof Button>, 'variant' | 'aria-label'> & {
  label: string;
};

export function IconButton({
  label,
  children,
  className = '',
  onKeyDown,
  ...props
}: IconButtonProps) {
  const [dismissed, setDismissed] = useState(false);

  return (
    <span className="icon-control" onPointerEnter={() => setDismissed(false)}>
      <Button
        {...props}
        variant="quiet"
        className={`icon-button ${className}`}
        aria-label={label}
        onFocus={(event) => {
          setDismissed(false);
          props.onFocus?.(event);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setDismissed(true);
          onKeyDown?.(event);
        }}
      >
        <span aria-hidden="true">{children}</span>
      </Button>
      <span className="icon-tooltip" aria-hidden="true" hidden={dismissed || props.disabled}>
        {label}
      </span>
    </span>
  );
}
