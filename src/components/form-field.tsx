import type { ReactNode } from 'react';
import styles from './form-field.module.css';

/** Attributes that tie a control to its label and error message. */
export interface FieldControlProps {
  id: string;
  name: string;
  className: string | undefined;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

interface FormFieldProps {
  name: string;
  label: string;
  error: string | undefined;
  children: (control: FieldControlProps) => ReactNode;
}

export function FormField({ name, label, error, children }: FormFieldProps) {
  const errorId = `${name}-error`;
  return (
    <div className={styles.field}>
      <label htmlFor={name}>{label}</label>
      {children({
        id: name,
        name,
        className: styles.control,
        'aria-invalid': Boolean(error),
        'aria-describedby': error ? errorId : undefined,
      })}
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
