// Shared by the form (user feedback) and the server route (data integrity).
import {
  HEARD_FROM,
  JOB_TITLES,
  REQUEST_TYPES,
  SCALYPSO_MODES,
  STUDENT_DEPARTMENTS,
  STUDENT_WORK_AREA_ID,
  WORK_AREAS,
  findQuoteLine,
  findQuoteLines,
  isSingleProductLine,
  linesHaveExtra,
  type QuoteExtra,
  type QuoteLine,
  type QuoteOption,
} from './quote-catalog';

export interface QuoteRequest {
  lines: string[];
  products: string[];
  requestTypes: string[];
  jobTitle: string;
  scalypsoMode: string;
  customerNumber: string;
  department: string;
  documentAck: boolean;
  fullName: string;
  email: string;
  phone: string;
  company: string;
  city: string;
  workArea: string;
  heardFrom: string[];
  notes: string;
  consent: boolean;
}

export type QuoteField = keyof QuoteRequest | 'form';
export type QuoteErrors = Partial<Record<QuoteField, string>>;

export type QuoteValidationResult =
  | { ok: true; value: QuoteRequest }
  | { ok: false; errors: QuoteErrors };

const MAX_SHORT_TEXT = 120;
const MAX_NOTES = 2000;
const MIN_NAME_LENGTH = 2;
const MIN_PHONE_DIGITS = 10;
const MAX_PHONE_DIGITS = 15;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_ALLOWED_PATTERN = /^[\d\s()+-]+$/;

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const list = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
const isOption = (options: readonly QuoteOption[], id: string): boolean => options.some((option) => option.id === id);
const allOptions = (options: readonly QuoteOption[], ids: readonly string[]): boolean =>
  ids.every((id) => isOption(options, id));

function requiredText(value: string, label: string): string | undefined {
  if (value === '') return `${label} alanını doldurun.`;
  if (value.length > MAX_SHORT_TEXT) return `${label} en fazla ${MAX_SHORT_TEXT} karakter olabilir.`;
  return undefined;
}

const STUDENT_ONLY_MESSAGE = 'Öğrenci Sürümü başvurusu diğer ürünlerle birlikte gönderilemez. Yalnızca birini seçin.';

function resolveLines(selected: readonly string[]): { lines: QuoteLine[]; error?: string } {
  const lines = findQuoteLines(selected);
  if (lines.length === 0 || selected.some((id) => !findQuoteLine(id))) return { lines: [], error: 'En az bir ürün ailesi seçin.' };
  if (lines.length > 1 && linesHaveExtra(lines, 'student')) return { lines: [], error: STUDENT_ONLY_MESSAGE };
  return { lines };
}

function resolveProducts(lines: readonly QuoteLine[], selected: readonly string[]): { products: string[]; error?: string } {
  const known = lines.flatMap((line) => line.products.map((product) => product.id));
  if (selected.some((id) => !known.includes(id))) return { products: [], error: 'Seçilen ürün, seçtiğiniz ürün ailelerine ait değil.' };
  const perLine = lines.map((line) => ({
    line,
    ids: isSingleProductLine(line) ? [line.products[0].id] : line.products.map((product) => product.id).filter((id) => selected.includes(id)),
  }));
  const empty = perLine.filter((entry) => entry.ids.length === 0).map((entry) => entry.line.label);
  if (empty.length > 0) return { products: [], error: `${empty.join(', ')} için en az bir ürün seçin.` };
  return { products: perLine.flatMap((entry) => entry.ids) };
}

/** Whether the customer number must be filled: only when its line is the whole request. */
function isCustomerNumberRequired(lines: readonly QuoteLine[]): boolean {
  return lines.length === 1 && linesHaveExtra(lines, 'customerNumber');
}

// Asked together with other products, the requester may not be a customer yet, so it stays optional.
function customerNumberError(lines: readonly QuoteLine[], value: string): string | undefined {
  if (!linesHaveExtra(lines, 'customerNumber')) return undefined;
  if (isCustomerNumberRequired(lines)) return requiredText(value, 'Müşteri numarası');
  return value.length > MAX_SHORT_TEXT ? `Müşteri numarası en fazla ${MAX_SHORT_TEXT} karakter olabilir.` : undefined;
}

function validateLineFields(lines: readonly QuoteLine[], input: Record<string, unknown>): { errors: QuoteErrors; fields: Partial<QuoteRequest> } {
  const has = (extra: QuoteExtra): boolean => linesHaveExtra(lines, extra);
  const selection = resolveProducts(lines, list(input.products));
  const requestTypes = has('requestType') ? list(input.requestTypes) : [];
  const jobTitle = has('jobTitle') ? text(input.jobTitle) : '';
  const scalypsoMode = has('scalypsoMode') ? text(input.scalypsoMode) : '';
  const customerNumber = has('customerNumber') ? text(input.customerNumber) : '';
  const isStudent = has('student');
  const department = isStudent ? text(input.department) : '';
  const documentAck = isStudent && input.documentAck === true;

  const errors: QuoteErrors = {
    ...(selection.error ? { products: selection.error } : {}),
    ...(has('requestType') && (requestTypes.length === 0 || !allOptions(REQUEST_TYPES, requestTypes))
      ? { requestTypes: 'Talep türünü seçin.' }
      : {}),
    ...(jobTitle !== '' && !isOption(JOB_TITLES, jobTitle) ? { jobTitle: 'Listeden bir iş tanımı seçin.' } : {}),
    ...(has('scalypsoMode') && !isOption(SCALYPSO_MODES, scalypsoMode)
      ? { scalypsoMode: 'Deneme veya teklif seçeneklerinden birini seçin.' }
      : {}),
    ...(customerNumberError(lines, customerNumber) ? { customerNumber: customerNumberError(lines, customerNumber) } : {}),
    ...(isStudent && !isOption(STUDENT_DEPARTMENTS, department) ? { department: 'Bölümünüzü seçin.' } : {}),
    ...(isStudent && !documentAck ? { documentAck: 'Geçerli öğrenci belgeniz olduğunu onaylayın.' } : {}),
  };

  return {
    errors,
    fields: { products: selection.products, requestTypes: [...new Set(requestTypes)], jobTitle, scalypsoMode, customerNumber, department, documentAck },
  };
}

function validateContact(input: Record<string, unknown>, isStudent: boolean): { errors: QuoteErrors; fields: Partial<QuoteRequest> } {
  const fullName = text(input.fullName);
  const email = text(input.email);
  const rawPhone = text(input.phone);
  const phone = rawPhone.replace(/\D/g, '');
  const company = text(input.company);
  const city = text(input.city);
  const workArea = isStudent ? STUDENT_WORK_AREA_ID : text(input.workArea);
  const heardFrom = list(input.heardFrom);
  const notes = text(input.notes);
  const consent = input.consent === true;
  const companyLabel = isStudent ? 'Üniversite' : 'Firma';
  const phoneIsValid =
    PHONE_ALLOWED_PATTERN.test(rawPhone) && phone.length >= MIN_PHONE_DIGITS && phone.length <= MAX_PHONE_DIGITS;

  const errors: QuoteErrors = {
    ...(fullName.length < MIN_NAME_LENGTH || fullName.length > MAX_SHORT_TEXT ? { fullName: 'Adınızı ve soyadınızı yazın.' } : {}),
    ...(!EMAIL_PATTERN.test(email) || email.length > MAX_SHORT_TEXT
      ? { email: 'Geçerli bir e-posta adresi yazın. Örnek: ad@firma.com' }
      : {}),
    ...(!phoneIsValid ? { phone: 'Telefon numaranızı rakamlarla yazın. Örnek: 0532 000 00 00' } : {}),
    ...(requiredText(company, companyLabel) ? { company: requiredText(company, companyLabel) } : {}),
    ...(requiredText(city, 'Şehir') ? { city: requiredText(city, 'Şehir') } : {}),
    ...(!isOption(WORK_AREAS, workArea) ? { workArea: 'Çalışma alanınızı seçin.' } : {}),
    ...(heardFrom.length === 0 || !allOptions(HEARD_FROM, heardFrom)
      ? { heardFrom: 'Bizi nereden duyduğunuzu seçin.' }
      : {}),
    ...(notes.length > MAX_NOTES ? { notes: `Notlar en fazla ${MAX_NOTES} karakter olabilir.` } : {}),
    ...(!consent ? { consent: 'Devam etmek için aydınlatma metnini onaylayın.' } : {}),
  };

  return { errors, fields: { fullName, email, phone, company, city, workArea, heardFrom: [...new Set(heardFrom)], notes, consent } };
}

export function validateQuoteRequest(raw: unknown): QuoteValidationResult {
  const input: Record<string, unknown> = raw !== null && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

  // The honeypot is invisible to people; a filled value means an automated submission.
  if (text(input.website) !== '') return { ok: false, errors: { form: 'spam' } };

  const { lines, error: linesError } = resolveLines(list(input.lines));
  const lineResult = linesError ? { errors: { lines: linesError } as QuoteErrors, fields: {} } : validateLineFields(lines, input);
  const contactResult = validateContact(input, linesHaveExtra(lines, 'student'));
  const errors: QuoteErrors = { ...lineResult.errors, ...contactResult.errors };

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { lines: lines.map((line) => line.id), ...lineResult.fields, ...contactResult.fields } as QuoteRequest };
}
