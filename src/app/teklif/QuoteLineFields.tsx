import {
  JOB_TITLES,
  REQUEST_TYPES,
  SCALYPSO_MODES,
  STUDENT_DEPARTMENTS,
  STUDENT_INVALID_DOCUMENTS,
  STUDENT_VALID_DOCUMENTS,
  hasExtra,
  isSingleProductLine,
  linesHaveExtra,
  type QuoteLine,
} from '@/lib/quote-catalog';
import { AluIcon } from '@/components/ui/AluIcon';
import type { QuoteErrors } from '@/lib/quote-validation';
import { ChoiceGroup, FieldError, TextField, errorId, fieldId } from './QuoteFields';
import type { QuoteFormState } from './QuoteForm';
import styles from './page.module.css';

interface QuoteLineFieldsProps {
  lines: readonly QuoteLine[];
  form: QuoteFormState;
  errors: QuoteErrors;
  onChange: (patch: Partial<QuoteFormState>) => void;
  onRemove: (lineId: string) => void;
}

type LineProps = Pick<QuoteLineFieldsProps, 'form' | 'errors' | 'onChange'> & { line: QuoteLine };
type LineExtrasProps = LineProps & { isOnlyLine: boolean };

const ownIds = (line: QuoteLine): string[] => line.products.map((product) => product.id);
/** A line with one product and no question of its own has nothing to ask in its block. */
const hasOwnQuestions = (line: QuoteLine): boolean =>
  !isSingleProductLine(line) || line.extras.some((extra) => extra !== 'requestType');

function LineProducts({ line, form, errors, onChange }: LineProps) {
  if (isSingleProductLine(line)) return null;
  const selected = form.products.filter((id) => ownIds(line).includes(id));
  return (
    <ChoiceGroup
      field={`products-${line.id}`}
      legend={line.productsLegend}
      options={line.products}
      selected={selected}
      multiple
      layout="columns"
      error={errors.products && selected.length === 0 ? `${line.label} için en az bir ürün seçin.` : undefined}
      onChange={(next) => onChange({ products: [...form.products.filter((id) => !ownIds(line).includes(id)), ...next] })}
    />
  );
}

/** The questions only this line asks; everything here comes from the catalog. */
function LineExtras({ line, form, errors, onChange, isOnlyLine }: LineExtrasProps) {
  return (
    <>
      {hasExtra(line, 'scalypsoMode') && (
        <ChoiceGroup field="scalypsoMode" legend="Scalypso için talebiniz" options={SCALYPSO_MODES} selected={form.scalypsoMode ? [form.scalypsoMode] : []} multiple={false} error={errors.scalypsoMode} onChange={([scalypsoMode]) => onChange({ scalypsoMode })} />
      )}

      {hasExtra(line, 'jobTitle') && (
        <div className="alu-field" data-field="jobTitle">
          <label className="alu-label" htmlFor={fieldId('jobTitle')}>
            İş tanımınız
          </label>
          <select
            className="alu-select"
            id={fieldId('jobTitle')}
            name="jobTitle"
            value={form.jobTitle}
            aria-invalid={errors.jobTitle ? 'true' : 'false'}
            aria-describedby={errors.jobTitle ? errorId('jobTitle') : undefined}
            onChange={(event) => onChange({ jobTitle: event.target.value })}
          >
            <option value="">Seçiniz (isteğe bağlı)</option>
            {JOB_TITLES.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
          <FieldError field="jobTitle" message={errors.jobTitle} />
        </div>
      )}

      {hasExtra(line, 'customerNumber') && (
        <TextField field="customerNumber" label="Müşteri numaranız" value={form.customerNumber} error={errors.customerNumber} required={isOnlyLine} isIdentifier autoComplete="off" hint={`${isOnlyLine ? '' : 'Mevcut müşteriyseniz yazın. '}Allmenu > Bilgi > Müşteri Numarası. Örnek: C300 000 000 0`} onChange={(customerNumber) => onChange({ customerNumber })} />
      )}

      {hasExtra(line, 'student') && (
        <>
          <div className={styles.documents}>
            <div className={styles.documentsValid}>
              <p className={styles.documentsTitle}>
                <AluIcon name="circle-check" size="sm" />
                Geçerli öğrenci belgesi
              </p>
              <ul>
                {STUDENT_VALID_DOCUMENTS.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className={styles.documentsInvalid}>
              <p className={styles.documentsTitle}>
                <AluIcon name="circle-x" size="sm" />
                Bu belgeler kabul edilmez
              </p>
              <ul>
                {STUDENT_INVALID_DOCUMENTS.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <p className={styles.documentsNote}>Bu belgelerle yapılan başvurular onaylanmaz.</p>
            </div>
          </div>
          <div className={styles.consent} data-field="documentAck">
            <label className={styles.choice}>
              <input type="checkbox" name="documentAck" checked={form.documentAck} required aria-invalid={errors.documentAck ? 'true' : 'false'} aria-describedby={errors.documentAck ? errorId('documentAck') : undefined} onChange={(event) => onChange({ documentAck: event.target.checked })} />
              <span>
                Güncel tarihli, aktif öğrenci durumunu gösteren YÖK e-Devlet öğrenci belgem var.
                <span className="alu-label__req" aria-hidden="true">
                  *
                </span>
              </span>
            </label>
            <FieldError field="documentAck" message={errors.documentAck} />
          </div>
          <ChoiceGroup field="department" legend="Bölümünüz" options={STUDENT_DEPARTMENTS} selected={form.department ? [form.department] : []} multiple={false} error={errors.department} onChange={([department]) => onChange({ department })} />
        </>
      )}
    </>
  );
}

/** One block per chosen product line, so a request for several lines stays readable. */
export function QuoteLineFields({ lines, form, errors, onChange, onRemove }: QuoteLineFieldsProps) {
  const requestType = linesHaveExtra(lines, 'requestType') && (
    <ChoiceGroup field="requestTypes" legend="Talep türü" options={REQUEST_TYPES} selected={form.requestTypes} multiple error={errors.requestTypes} onChange={(requestTypes) => onChange({ requestTypes })} />
  );

  if (lines.length === 1) {
    const [line] = lines;
    return (
      <>
        <LineProducts line={line} form={form} errors={errors} onChange={onChange} />
        {requestType}
        <LineExtras line={line} form={form} errors={errors} onChange={onChange} isOnlyLine />
      </>
    );
  }

  return (
    <>
      {lines.map((line) => (
        <section className={styles.lineBlock} key={line.id} aria-labelledby={`quote-line-${line.id}`}>
          <div className={styles.lineBlockHeader}>
            <h4 className={styles.lineBlockTitle} id={`quote-line-${line.id}`}>
              {line.label}
              <span className={styles.lineBlockHint}>{line.hint}</span>
            </h4>
            <button type="button" className="alu-btn alu-btn--ghost alu-btn--sm" onClick={() => onRemove(line.id)} aria-label={`${line.label} seçimini kaldır`}>
              <AluIcon name="x" size="sm" />
              Kaldır
            </button>
          </div>
          {hasOwnQuestions(line) ? (
            <>
              <LineProducts line={line} form={form} errors={errors} onChange={onChange} />
              <LineExtras line={line} form={form} errors={errors} onChange={onChange} isOnlyLine={false} />
            </>
          ) : (
            <p className={styles.lineBlockNote}>Bu ürün için ek seçim gerekmiyor.</p>
          )}
        </section>
      ))}
      {requestType && (
        <section className={styles.lineBlockShared}>
          {requestType}
          <p className={styles.lineBlockNote}>Seçtiğiniz tüm ürünler için geçerlidir.</p>
        </section>
      )}
    </>
  );
}
