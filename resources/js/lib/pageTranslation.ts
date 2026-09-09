const LANGUAGE_KEY = 'gso.user_language';

export const PAGE_LANGUAGES = {
  es: 'Español',
  en: 'English',
} as const;

export type PageLanguage = keyof typeof PAGE_LANGUAGES;

type ChromeTranslator = {
  translate: (text: string) => Promise<string>;
  close?: () => void;
};

type TranslatorApi = {
  create: (options: {
    sourceLanguage: string;
    targetLanguage: string;
  }) => Promise<ChromeTranslator>;
};

const sourceByTextNode = new WeakMap<Text, string>();
const sourceByAttr = new WeakMap<Element, Record<string, string>>();
const ATTRS = ['aria-label', 'title', 'placeholder', 'alt'] as const;

function translatorApi(): TranslatorApi | null {
  const api = (window as Window & { Translator?: TranslatorApi }).Translator;
  return api ?? null;
}

export function isPageLanguage(value: string): value is PageLanguage {
  return value in PAGE_LANGUAGES;
}

export function loadPageLanguage(): PageLanguage {
  const saved = localStorage.getItem(LANGUAGE_KEY);
  if (saved !== null && isPageLanguage(saved)) {
    return saved;
  }

  return 'es';
}

export function savePageLanguage(lang: PageLanguage): void {
  localStorage.setItem(LANGUAGE_KEY, lang);
}

export async function translationAvailability(lang: PageLanguage): Promise<{ ok: boolean; reason: string }> {
  if (lang === 'es') {
    return { ok: true, reason: 'Idioma predeterminado: Español' };
  }

  if (translatorApi() === null) {
    return {
      ok: false,
      reason: 'La traducción automática requiere Chrome 138 o superior (IA local).',
    };
  }

  return { ok: true, reason: `Traducción a ${PAGE_LANGUAGES[lang]} disponible. Se aplicará al guardar.` };
}

function lettersOf(value: string): string {
  return value.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, '');
}

function titleCaseWords(value: string): string {
  return value
    .split(/\s+/)
    .map((word) => (word === '' ? word : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()))
    .join(' ');
}

function preserveCasing(source: string, translated: string): string {
  const src = source.trim();
  let dst = translated.trim();
  if (src === '' || dst === '') {
    return translated;
  }

  const srcLetters = lettersOf(src);
  const allUpper = srcLetters.length > 1 && srcLetters === srcLetters.toUpperCase();
  const allLower = srcLetters.length > 1 && srcLetters === srcLetters.toLowerCase();

  if (allUpper) {
    return dst.toUpperCase();
  }
  if (allLower) {
    return dst.toLowerCase();
  }

  if (dst === dst.toUpperCase() && dst !== dst.toLowerCase()) {
    dst = dst.toLowerCase();
  }

  const words = src.split(/\s+/).filter((word) => lettersOf(word).length > 0);
  const titleLike = words.length > 0 && words.every((word) => /^[A-ZÁÉÍÓÚÜÑ]/.test(word));
  if (titleLike) {
    return titleCaseWords(dst);
  }

  return dst.charAt(0).toUpperCase() + dst.slice(1);
}

function sourceText(node: Text): string {
  const current = (node.textContent ?? '').trim();
  const stored = sourceByTextNode.get(node);
  if (stored != null) {
    return stored;
  }
  sourceByTextNode.set(node, current);
  return current;
}

function sourceAttr(el: Element, name: string, current: string): string {
  const bag = sourceByAttr.get(el) ?? {};
  if (bag[name] != null) {
    return bag[name];
  }
  bag[name] = current;
  sourceByAttr.set(el, bag);
  return current;
}

function collectTextNodes(root: ParentNode): Text[] {
  const nodes: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (parent == null) {
        return NodeFilter.FILTER_REJECT;
      }
      const tag = parent.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA') {
        return NodeFilter.FILTER_REJECT;
      }
      if (parent.closest('[data-no-translate]') != null) {
        return NodeFilter.FILTER_REJECT;
      }
      if ((node.textContent ?? '').trim() === '') {
        return NodeFilter.FILTER_REJECT;
      }

      return NodeFilter.FILTER_ACCEPT;
    },
  });

  let current = walker.nextNode();
  while (current != null) {
    nodes.push(current as Text);
    current = walker.nextNode();
  }

  return nodes;
}

async function translateTextNodes(translator: ChromeTranslator): Promise<void> {
  const nodes = collectTextNodes(document.body);

  for (let i = 0; i < nodes.length; i += 8) {
    const batch = nodes.slice(i, i + 8);
    await Promise.all(
      batch.map(async (node) => {
        const original = node.textContent ?? '';
        const spanish = sourceText(node);
        if (spanish === '') {
          return;
        }
        const translated = preserveCasing(spanish, await translator.translate(spanish));
        node.textContent = original.replace(original.trim(), translated);
      }),
    );
  }
}

async function translateAttributes(translator: ChromeTranslator): Promise<void> {
  const elements = Array.from(document.body.querySelectorAll(ATTRS.map((name) => `[${name}]`).join(',')));

  for (const el of elements) {
    for (const name of ATTRS) {
      const current = el.getAttribute(name);
      if (current == null || current.trim() === '') {
        continue;
      }
      if (el.closest('[data-no-translate]') != null) {
        continue;
      }
      const spanish = sourceAttr(el, name, current.trim());
      const translated = preserveCasing(spanish, await translator.translate(spanish));
      el.setAttribute(name, translated);
    }
  }
}

async function translatePage(target: PageLanguage): Promise<void> {
  const api = translatorApi();
  if (api === null) {
    return;
  }

  const translator = await api.create({ sourceLanguage: 'es', targetLanguage: target });
  try {
    await translateTextNodes(translator);
    await translateAttributes(translator);
  } finally {
    translator.close?.();
  }
}

export async function applyStoredPageLanguage(): Promise<void> {
  const lang = loadPageLanguage();
  if (lang === 'es' || translatorApi() === null) {
    return;
  }

  try {
    await translatePage(lang);
  } catch {
    /* Chrome puede no tener el modelo descargado */
  }
}
