import it from './it.js';
import en from './en.js';

export const TEXTS = { it, en };

/** Picks the texts for a language tag such as "it-IT"; English when it is not available. */
export const textsFor = (tag = '') => TEXTS[tag.slice(0, 2).toLowerCase()] ?? en;

export const formatDate = (date, texts) =>
  date ? new Intl.DateTimeFormat(texts.code, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(date)) : '';
