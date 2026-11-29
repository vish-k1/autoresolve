import React, { useId } from 'react';

interface FieldProps {
  label?: React.ReactNode;
  hint?: React.ReactNode;
  error?: string;
  required?: boolean;
  className?: string;
  /** Renders the control. Receives the id and aria attributes to spread on it. */
  children: (props: { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }) => React.ReactNode;
  id?: string;
}

/** Label + control + hint/error, wired up for accessibility. */
export const Field: React.FC<FieldProps> = ({ label, hint, error, required, className = '', children, id }) => {
  const autoId = useId();
  const controlId = id || autoId;
  const messageId = `${controlId}-msg`;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={controlId} className="field-label">
          {label}
          {required && <span className="ml-0.5 text-danger" aria-hidden="true">*</span>}
        </label>
      )}
      {children({
        id: controlId,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error || hint ? messageId : undefined,
      })}
      {error ? (
        <p id={messageId} className="field-error" role="alert">{error}</p>
      ) : hint ? (
        <p id={messageId} className="field-hint">{hint}</p>
      ) : null}
    </div>
  );
};

type Common = { label?: React.ReactNode; hint?: React.ReactNode; error?: string; wrapperClassName?: string };

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement>, Common {
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, hint, error, wrapperClassName, leftIcon, rightSlot, className = '', id, required, ...props }, ref) => (
    <Field label={label} hint={hint} error={error} required={required} className={wrapperClassName} id={id}>
      {(a11y) => (
        <div className="relative">
          {leftIcon && (
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint [&>svg]:h-4 [&>svg]:w-4" aria-hidden="true">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            required={required}
            className={`control ${leftIcon ? 'pl-9' : ''} ${rightSlot ? 'pr-10' : ''} ${className}`}
            {...a11y}
            {...props}
          />
          {rightSlot && <span className="absolute right-1.5 top-1/2 -translate-y-1/2">{rightSlot}</span>}
        </div>
      )}
    </Field>
  )
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement>, Common {}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, hint, error, wrapperClassName, className = '', id, required, ...props }, ref) => (
    <Field label={label} hint={hint} error={error} required={required} className={wrapperClassName} id={id}>
      {(a11y) => <textarea ref={ref} required={required} className={`control resize-y ${className}`} {...a11y} {...props} />}
    </Field>
  )
);
Textarea.displayName = 'Textarea';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement>, Common {
  options: { value: string; label: string }[];
  placeholder?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, hint, error, wrapperClassName, options, placeholder, className = '', id, required, ...props }, ref) => (
    <Field label={label} hint={hint} error={error} required={required} className={wrapperClassName} id={id}>
      {(a11y) => (
        <select ref={ref} required={required} className={`control ${className}`} {...a11y} {...props}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      )}
    </Field>
  )
);
Select.displayName = 'Select';
