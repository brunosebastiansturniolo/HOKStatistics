import { Injectable } from '@angular/core';
import catalogRules from './data/catalog-rules.json';
import defaultArcanas from './data/arcanas.json';
import defaultCalculationProfiles from './data/calculation-profiles.json';
import defaultHeroes from './data/heroes.json';
import advancedItems from './data/items/advanced.json';
import basicItems from './data/items/basic.json';
import enchantedItems from './data/items/enchanted.json';
import intermediateItems from './data/items/intermediate.json';
import spanishMetadata from './data/languages/es/locale.json';
import spanishArcanas from './data/languages/es/arcanas.json';
import spanishMessages from './data/languages/es/ui.json';
import spanishHeroes from './data/languages/es/heroes.json';
import spanishBasicItems from './data/languages/es/items/basic.json';
import spanishIntermediateItems from './data/languages/es/items/intermediate.json';
import spanishAdvancedItems from './data/languages/es/items/advanced.json';
import spanishEnchantedItems from './data/languages/es/items/enchanted.json';
import chineseMetadata from './data/languages/zh-CN/locale.json';
import chineseArcanas from './data/languages/zh-CN/arcanas.json';
import chineseMessages from './data/languages/zh-CN/ui.json';
import chineseHeroes from './data/languages/zh-CN/heroes.json';
import chineseBasicItems from './data/languages/zh-CN/items/basic.json';
import chineseIntermediateItems from './data/languages/zh-CN/items/intermediate.json';
import chineseAdvancedItems from './data/languages/zh-CN/items/advanced.json';
import chineseEnchantedItems from './data/languages/zh-CN/items/enchanted.json';
import englishMetadata from './data/languages/en/locale.json';
import englishArcanas from './data/languages/en/arcanas.json';
import englishMessages from './data/languages/en/ui.json';
import englishHeroes from './data/languages/en/heroes.json';
import englishBasicItems from './data/languages/en/items/basic.json';
import englishIntermediateItems from './data/languages/en/items/intermediate.json';
import englishAdvancedItems from './data/languages/en/items/advanced.json';
import englishEnchantedItems from './data/languages/en/items/enchanted.json';

export type HeroStat = string;
export type HeroStats = Record<HeroStat, number>;

export interface ItemEffect {
  flat?: number;
  percent?: number;
}

export interface Hero {
  id: string;
  icon?: string;
  baseStats: HeroStats;
  provenance?: DataProvenance;
}

export interface DataProvenance {
  source?: string;
  iconSource?: string;
  wikiImage?: string;
  wikiSource?: string;
  note?: string;
  status?: string;
}

export type ItemCategory = string;
export type ItemTier = string;

export interface RuleOption {
  id: string;
  label: string;
  order: number;
}

export interface ItemTierDefinition extends RuleOption {
  allowsRecipe: boolean;
  recipeComponent: boolean;
}

export interface ArcanaCategoryDefinition extends RuleOption {
  slots: number;
  color: string;
}

export interface StatCalculationRule {
  percentBasis: 'base' | 'base-plus-flat';
  percentAggregation: 'additive' | 'multiplicative';
  rounding: 'none' | 'nearest' | 'floor' | 'ceil';
  minimum?: number;
  maximum?: number;
}

export interface CalculationProfile {
  id: string;
  label: string;
  stats: Partial<Record<HeroStat, StatCalculationRule>>;
}

export interface StatDefinition {
  key: HeroStat;
  label: string;
  shortLabel: string;
  unit: string;
}

export interface GameRules {
  schemaVersion: 1;
  metadata?: { game?: string; sourcePolicy?: string; dataRevision?: number };
  buildSlots: number;
  stats: StatDefinition[];
  categories: RuleOption[];
  tiers: ItemTierDefinition[];
  arcanaCategories: ArcanaCategoryDefinition[];
}

export interface EquipmentItem {
  id: string;
  category: ItemCategory;
  tier: ItemTier;
  cost: number;
  icon: string;
  effects: Partial<Record<HeroStat, ItemEffect>>;
  recipe: string[];
  provenance?: DataProvenance;
}

export interface Arcana {
  id: string;
  category: string;
  icon: string;
  effects: Partial<Record<HeroStat, ItemEffect>>;
  provenance?: DataProvenance;
}

export interface GameCatalog {
  schemaVersion: 1;
  metadata?: { game?: string; sourcePolicy?: string; dataRevision?: number };
  rules: GameRules;
  heroes: Hero[];
  items: EquipmentItem[];
  arcanas: Arcana[];
  calculationProfiles: CalculationProfile[];
  activeCalculationProfileId: string;
}

export interface LocalizedEntity {
  name: string;
  role?: string;
  description?: string;
  bonuses?: string;
  passives?: string[];
  note?: string;
}

export interface GameLocale {
  schemaVersion: 1;
  locale: string;
  languageName: string;
  direction: 'ltr' | 'rtl';
  messages: Record<string, string>;
  entities: {
    heroes: Record<string, LocalizedEntity>;
    items: Record<string, LocalizedEntity>;
    arcanas: Record<string, LocalizedEntity>;
  };
}

export interface BuildConfiguration {
  name: string;
  heroId: string;
  itemIds: string[];
  arcanaIds: string[];
}

export const DEFAULT_GAME_RULES = catalogRules as GameRules;
export const HERO_STATS = DEFAULT_GAME_RULES.stats;
const defaultProfilesDocument = defaultCalculationProfiles as {
  activeProfileId: string;
  profiles: CalculationProfile[];
};
const DEFAULT_STAT_CALCULATION_RULE: StatCalculationRule = {
  percentBasis: 'base-plus-flat',
  percentAggregation: 'additive',
  rounding: 'none',
};
export const DEFAULT_CALCULATION_PROFILE = defaultProfilesDocument.profiles.find(
  (profile) => profile.id === defaultProfilesDocument.activeProfileId,
) ?? defaultProfilesDocument.profiles[0];

const defaultCatalog: GameCatalog = {
  schemaVersion: 1,
  metadata: DEFAULT_GAME_RULES.metadata,
  rules: DEFAULT_GAME_RULES,
  heroes: defaultHeroes as Hero[],
  arcanas: defaultArcanas as Arcana[],
  calculationProfiles: defaultProfilesDocument.profiles,
  activeCalculationProfileId: defaultProfilesDocument.activeProfileId,
  items: [
    ...(advancedItems as EquipmentItem[]),
    ...(basicItems as EquipmentItem[]),
    ...(intermediateItems as EquipmentItem[]),
    ...(enchantedItems as EquipmentItem[]),
  ],
};

function createLocale(
  metadata: { schemaVersion: 1; locale: string; languageName: string; direction: 'ltr' | 'rtl' },
  messages: Record<string, string>,
  heroes: Record<string, LocalizedEntity>,
  arcanas: Record<string, LocalizedEntity>,
  ...itemGroups: Record<string, LocalizedEntity>[]
): GameLocale {
  return {
    ...metadata,
    messages,
    entities: { heroes, arcanas, items: Object.assign({}, ...itemGroups) },
  };
}

export const DEFAULT_LOCALES = [
  createLocale(
    spanishMetadata as unknown as Pick<GameLocale, 'schemaVersion' | 'locale' | 'languageName' | 'direction'>,
    spanishMessages as Record<string, string>,
    spanishHeroes as Record<string, LocalizedEntity>,
    spanishArcanas as Record<string, LocalizedEntity>,
    spanishBasicItems as Record<string, LocalizedEntity>,
    spanishIntermediateItems as Record<string, LocalizedEntity>,
    spanishAdvancedItems as Record<string, LocalizedEntity>,
    spanishEnchantedItems as Record<string, LocalizedEntity>,
  ),
  createLocale(
    englishMetadata as unknown as Pick<GameLocale, 'schemaVersion' | 'locale' | 'languageName' | 'direction'>,
    englishMessages as Record<string, string>,
    englishHeroes as Record<string, LocalizedEntity>,
    englishArcanas as Record<string, LocalizedEntity>,
    englishBasicItems as Record<string, LocalizedEntity>,
    englishIntermediateItems as Record<string, LocalizedEntity>,
    englishAdvancedItems as Record<string, LocalizedEntity>,
    englishEnchantedItems as Record<string, LocalizedEntity>,
  ),
  createLocale(
    chineseMetadata as unknown as Pick<GameLocale, 'schemaVersion' | 'locale' | 'languageName' | 'direction'>,
    { ...(englishMessages as Record<string, string>), ...(chineseMessages as Record<string, string>) },
    { ...(englishHeroes as Record<string, LocalizedEntity>), ...(chineseHeroes as Record<string, LocalizedEntity>) },
    { ...(englishArcanas as Record<string, LocalizedEntity>), ...(chineseArcanas as Record<string, LocalizedEntity>) },
    englishBasicItems as Record<string, LocalizedEntity>,
    englishIntermediateItems as Record<string, LocalizedEntity>,
    englishAdvancedItems as Record<string, LocalizedEntity>,
    englishEnchantedItems as Record<string, LocalizedEntity>,
    chineseBasicItems as Record<string, LocalizedEntity>,
    chineseIntermediateItems as Record<string, LocalizedEntity>,
    chineseAdvancedItems as Record<string, LocalizedEntity>,
    chineseEnchantedItems as Record<string, LocalizedEntity>,
  ),
];

const CATALOG_STORAGE_KEY = 'honor-of-kings.catalog.v3';
const LOCALES_STORAGE_KEY = 'honor-of-kings.languages.v1';
const LEGACY_CATALOG_KEYS = ['honor-of-kings.catalog.v2', 'honor-of-kings.catalog.v1'];
const BUILD_STORAGE_KEY = 'honor-of-kings.build.v1';
const CURRENT_DATA_REVISION = defaultCatalog.metadata?.dataRevision ?? 1;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function hasUniqueIds(values: unknown[]): boolean {
  const ids = values.map((value) => (isRecord(value) ? value['id'] : undefined));
  return ids.every((id) => typeof id === 'string' && id.length > 0) && new Set(ids).size === ids.length;
}

export function validateRules(value: unknown): GameRules {
  if (!isRecord(value) || value['schemaVersion'] !== 1 || !Number.isInteger(value['buildSlots']) ||
    (value['buildSlots'] as number) < 1 || (value['buildSlots'] as number) > 12 ||
    !Array.isArray(value['stats']) || !Array.isArray(value['categories']) || !Array.isArray(value['tiers']) ||
    value['stats'].length === 0 || value['categories'].length === 0 || value['tiers'].length === 0) {
    throw new Error('Las reglas deben definir atributos, categorías, niveles y una cantidad válida de espacios.');
  }
  const stats = value['stats'];
  const categories = value['categories'];
  const tiers = value['tiers'];
  const arcanaCategories = value['arcanaCategories'] ?? DEFAULT_GAME_RULES.arcanaCategories;
  if (!Array.isArray(arcanaCategories) || arcanaCategories.length === 0) {
    throw new Error('Las reglas deben definir al menos una categoría de arcana.');
  }
  if (!stats.every((stat) => isRecord(stat) && typeof stat['key'] === 'string' && stat['key'].trim() &&
    typeof stat['label'] === 'string' && stat['label'].trim() && typeof stat['shortLabel'] === 'string' &&
    stat['shortLabel'].trim() && typeof stat['unit'] === 'string') ||
    new Set(stats.map((stat) => isRecord(stat) ? stat['key'] : undefined)).size !== stats.length) {
    throw new Error('Cada atributo debe tener una clave única, etiquetas y unidad.');
  }
  for (const [label, entries] of [['categorías', categories], ['niveles', tiers]] as const) {
    if (!hasUniqueIds(entries) || !entries.every((entry) => isRecord(entry) && typeof entry['label'] === 'string' &&
      entry['label'].trim() && Number.isInteger(entry['order']))) {
      throw new Error(`Las ${label} deben tener IDs únicos, etiquetas y orden numérico.`);
    }
  }
  if (!tiers.every((entry) => isRecord(entry) &&
    ['allowsRecipe', 'recipeComponent'].every((key) => entry[key] === undefined || typeof entry[key] === 'boolean'))) {
    throw new Error('Los valores allowsRecipe y recipeComponent de cada nivel deben ser booleanos si están definidos.');
  }
  if (!hasUniqueIds(arcanaCategories) || !arcanaCategories.every((entry) => isRecord(entry) &&
    typeof entry['label'] === 'string' && entry['label'].trim() && Number.isInteger(entry['order']) &&
    Number.isInteger(entry['slots']) && (entry['slots'] as number) >= 0 && (entry['slots'] as number) <= 100 &&
    typeof entry['color'] === 'string' && /^#[\da-f]{6}$/i.test(entry['color']))) {
    throw new Error('Cada categoría de arcana debe tener ID único, etiqueta, orden, espacios y color hexadecimal.');
  }
  const normalizedTiers = tiers.map((entry) => {
    const defaultTier = DEFAULT_GAME_RULES.tiers.find((tier) => tier.id === entry['id']);
    return {
      ...entry,
      allowsRecipe: typeof entry['allowsRecipe'] === 'boolean' ? entry['allowsRecipe'] : defaultTier?.allowsRecipe ?? false,
      recipeComponent: typeof entry['recipeComponent'] === 'boolean' ? entry['recipeComponent'] : defaultTier?.recipeComponent ?? false,
    };
  });
  const rawMetadata = isRecord(value['metadata']) ? value['metadata'] : undefined;
  const metadata = rawMetadata ? {
    game: typeof rawMetadata['game'] === 'string' ? rawMetadata['game'] : undefined,
    sourcePolicy: typeof rawMetadata['sourcePolicy'] === 'string' ? rawMetadata['sourcePolicy'] : undefined,
    dataRevision: isFiniteNumber(rawMetadata['dataRevision']) ? rawMetadata['dataRevision'] : undefined,
  } : undefined;
  return {
    schemaVersion: 1,
    metadata,
    buildSlots: value['buildSlots'] as number,
    stats: stats as StatDefinition[],
    categories: categories as RuleOption[],
    tiers: normalizedTiers as ItemTierDefinition[],
    arcanaCategories: arcanaCategories as ArcanaCategoryDefinition[],
  };
}

export function validateCatalog(value: unknown): GameCatalog {
  if (!isRecord(value) || value['schemaVersion'] !== 1) {
    throw new Error('El catálogo debe usar schemaVersion 1.');
  }
  const rules = value['rules'] === undefined ? DEFAULT_GAME_RULES : validateRules(value['rules']);
  const statKeys = rules.stats.map(({ key }) => key);
  const categoryIds = new Set(rules.categories.map(({ id }) => id));
  const tierIds = new Set(rules.tiers.map(({ id }) => id));
  const arcanaCategoryIds = new Set(rules.arcanaCategories.map(({ id }) => id));
  const heroes = value['heroes'];
  const items = value['items'];
  const arcanas = value['arcanas'] ?? [];
  if (!Array.isArray(heroes) || heroes.length === 0 || !Array.isArray(items) || !Array.isArray(arcanas)) {
    throw new Error('El catálogo debe incluir al menos un héroe y listas válidas de objetos y arcanas.');
  }
  if (!hasUniqueIds(heroes) || !hasUniqueIds(items) || !hasUniqueIds(arcanas)) {
    throw new Error('Los identificadores de héroes, objetos y arcanas deben ser únicos.');
  }

  const normalizedHeroes = heroes.map((candidate) => {
    if (!isRecord(candidate) || typeof candidate['id'] !== 'string' || !isRecord(candidate['baseStats'])) {
      throw new Error('Hay un héroe con datos incompletos.');
    }
    const stats = candidate['baseStats'];
    const baseStats = Object.fromEntries(statKeys.map((key) => {
      const statValue = stats[key] ?? 0;
      if (!isFiniteNumber(statValue) || statValue < 0) {
        throw new Error(`Los atributos base de ${candidate['id']} no son válidos.`);
      }
      return [key, statValue];
    })) as HeroStats;
    if (candidate['icon'] !== undefined && typeof candidate['icon'] !== 'string') {
      throw new Error(`El icono de ${candidate['id']} debe ser una ruta o una imagen data URL.`);
    }
    return { ...candidate, baseStats } as unknown as Hero;
  });

  const normalizedItems = items.map((candidate) => {
    if (
      !isRecord(candidate) ||
      typeof candidate['id'] !== 'string' ||
      typeof candidate['category'] !== 'string' || !categoryIds.has(candidate['category']) ||
      typeof candidate['tier'] !== 'string' || !tierIds.has(candidate['tier']) ||
      typeof candidate['icon'] !== 'string' ||
      !isFiniteNumber(candidate['cost']) || candidate['cost'] < 0 ||
      !Array.isArray(candidate['recipe']) || !candidate['recipe'].every((id) => typeof id === 'string')
    ) {
      throw new Error('Hay un objeto con datos incompletos o una categoría/nivel desconocido.');
    }
    const effects = candidate['effects'];
    if (!isRecord(effects)) throw new Error(`Los efectos de ${candidate['id']} deben ser un objeto.`);
    for (const [stat, rawEffect] of Object.entries(effects)) {
      if (!statKeys.includes(stat) || !isRecord(rawEffect)) {
        throw new Error(`El efecto de ${candidate['id']} contiene un atributo desconocido.`);
      }
      const effectValues = [rawEffect['flat'], rawEffect['percent']].filter((entry) => entry !== undefined);
      if (effectValues.length === 0 || !effectValues.every(isFiniteNumber)) {
        throw new Error(`El efecto de ${candidate['id']} debe tener valores numéricos.`);
      }
    }
    return { ...candidate, recipe: [...candidate['recipe']] } as unknown as EquipmentItem;
  });

  const itemIds = new Set(normalizedItems.map((item) => item.id));
  for (const item of normalizedItems) {
    if (item.recipe.some((componentId) => componentId === item.id || !itemIds.has(componentId))) {
      throw new Error(`La receta de ${item.id} contiene un ID inexistente o una referencia a sí mismo.`);
    }
  }
  const itemById = new Map(normalizedItems.map((item) => [item.id, item]));
  const resolvedRecipes = new Set<string>();
  const activeRecipes = new Set<string>();
  const visitRecipe = (itemId: string): void => {
    if (activeRecipes.has(itemId)) throw new Error(`La receta de ${itemId} forma un ciclo.`);
    if (resolvedRecipes.has(itemId)) return;
    activeRecipes.add(itemId);
    itemById.get(itemId)?.recipe.forEach(visitRecipe);
    activeRecipes.delete(itemId);
    resolvedRecipes.add(itemId);
  };
  normalizedItems.forEach((item) => visitRecipe(item.id));
  const normalizedArcanas = arcanas.map((candidate) => {
    if (!isRecord(candidate) || typeof candidate['id'] !== 'string' ||
      typeof candidate['category'] !== 'string' || !arcanaCategoryIds.has(candidate['category']) ||
      typeof candidate['icon'] !== 'string' || !isRecord(candidate['effects'])) {
      throw new Error('Hay una arcana con datos incompletos o una categoría desconocida.');
    }
    for (const [stat, rawEffect] of Object.entries(candidate['effects'])) {
      if (!statKeys.includes(stat) || !isRecord(rawEffect)) {
        throw new Error(`El efecto de la arcana ${candidate['id']} contiene un atributo desconocido.`);
      }
      const effectValues = [rawEffect['flat'], rawEffect['percent']].filter((entry) => entry !== undefined);
      if (effectValues.length === 0 || !effectValues.every(isFiniteNumber)) {
        throw new Error(`El efecto de la arcana ${candidate['id']} debe tener valores numéricos.`);
      }
    }
    return { ...candidate, effects: { ...candidate['effects'] } } as unknown as Arcana;
  });
  const rawProfiles = value['calculationProfiles'] ?? defaultProfilesDocument.profiles;
  const activeCalculationProfileId = value['activeCalculationProfileId'] ?? defaultProfilesDocument.activeProfileId;
  if (!Array.isArray(rawProfiles) || rawProfiles.length === 0 || !hasUniqueIds(rawProfiles) ||
    typeof activeCalculationProfileId !== 'string') {
    throw new Error('El catálogo debe incluir perfiles de cálculo con IDs únicos y un perfil activo.');
  }
  const calculationProfiles = rawProfiles.map((candidate) => {
    if (!isRecord(candidate) || typeof candidate['id'] !== 'string' || typeof candidate['label'] !== 'string' ||
      !candidate['label'].trim() || !isRecord(candidate['stats'])) {
      throw new Error('Cada perfil de cálculo debe tener ID, nombre y reglas por atributo.');
    }
    const stats: Partial<Record<HeroStat, StatCalculationRule>> = {};
    for (const [stat, rawRule] of Object.entries(candidate['stats'])) {
      if (!statKeys.includes(stat) || !isRecord(rawRule) ||
        !['base', 'base-plus-flat'].includes(rawRule['percentBasis'] as string) ||
        !['additive', 'multiplicative'].includes(rawRule['percentAggregation'] as string) ||
        !['none', 'nearest', 'floor', 'ceil'].includes(rawRule['rounding'] as string) ||
        (rawRule['minimum'] !== undefined && !isFiniteNumber(rawRule['minimum'])) ||
        (rawRule['maximum'] !== undefined && !isFiniteNumber(rawRule['maximum'])) ||
        (isFiniteNumber(rawRule['minimum']) && isFiniteNumber(rawRule['maximum']) && rawRule['minimum'] > rawRule['maximum'])) {
        throw new Error(`La regla del atributo ${stat} en el perfil ${candidate['id']} no es válida.`);
      }
      stats[stat] = { ...rawRule } as unknown as StatCalculationRule;
    }
    return { id: candidate['id'], label: candidate['label'], stats };
  });
  if (!calculationProfiles.some((profile) => profile.id === activeCalculationProfileId)) {
    throw new Error('El perfil de cálculo activo debe existir en la lista de perfiles.');
  }
  const rawMetadata = isRecord(value['metadata']) ? value['metadata'] : undefined;
  const metadata = rawMetadata ? {
    game: typeof rawMetadata['game'] === 'string' ? rawMetadata['game'] : undefined,
    sourcePolicy: typeof rawMetadata['sourcePolicy'] === 'string' ? rawMetadata['sourcePolicy'] : undefined,
    dataRevision: isFiniteNumber(rawMetadata['dataRevision']) ? rawMetadata['dataRevision'] : undefined,
  } : undefined;
  return {
    schemaVersion: 1,
    metadata: metadata ?? rules.metadata,
    rules,
    heroes: normalizedHeroes,
    items: normalizedItems,
    arcanas: normalizedArcanas,
    calculationProfiles,
    activeCalculationProfileId,
  };
}

export function validateLocale(value: unknown): GameLocale {
  if (!isRecord(value) || value['schemaVersion'] !== 1 || typeof value['locale'] !== 'string' ||
    !/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/i.test(value['locale']) ||
    typeof value['languageName'] !== 'string' || !value['languageName'].trim() ||
    !['ltr', 'rtl'].includes(value['direction'] as string) || !isRecord(value['messages']) || !isRecord(value['entities'])) {
    throw new Error('El archivo de idioma debe incluir schemaVersion, locale, languageName, direction, messages y entities.');
  }
  if (!Object.values(value['messages']).every((message) => typeof message === 'string')) {
    throw new Error('Todos los mensajes del idioma deben ser textos.');
  }
  const entities = value['entities'];
  if (!isRecord(entities['heroes']) || !isRecord(entities['items']) ||
    (entities['arcanas'] !== undefined && !isRecord(entities['arcanas']))) {
    throw new Error('El idioma debe incluir entities.heroes, entities.items y entities.arcanas si hay arcanas traducidas.');
  }
  const arcanas = isRecord(entities['arcanas']) ? entities['arcanas'] : {};
  for (const group of [entities['heroes'], entities['items'], arcanas]) {
    for (const [id, rawEntity] of Object.entries(group)) {
      if (!isRecord(rawEntity) || typeof rawEntity['name'] !== 'string' || !rawEntity['name'].trim() ||
        Object.entries(rawEntity).some(([key, field]) =>
          (key === 'passives' ? !Array.isArray(field) || !field.every((text) => typeof text === 'string') :
            key !== 'passives' && field !== undefined && typeof field !== 'string'),
        )) {
        throw new Error(`La traducción de ${id} debe tener un nombre y textos válidos.`);
      }
    }
  }
  return { ...value, entities: { ...entities, arcanas } } as unknown as GameLocale;
}

function categoryFromLegacy(value: unknown): ItemCategory {
  const categories: Record<string, ItemCategory> = {
    'Físico': 'physical', Physical: 'physical', 'Mágico': 'magical', Magical: 'magical',
    Defensa: 'defense', Defense: 'defense', Movimiento: 'movement', Movement: 'movement',
    Caza: 'jungling', Jungling: 'jungling', Roaming: 'roaming', Merodeo: 'roaming',
  };
  const category = typeof value === 'string' ? categories[value] : undefined;
  if (!category) throw new Error(`La categoría heredada ${String(value)} no es válida.`);
  return category;
}

function migrateLegacyCatalog(value: unknown): GameCatalog {
  if (!isRecord(value) || (value['version'] !== 1 && value['version'] !== 2) ||
    !Array.isArray(value['heroes']) || !Array.isArray(value['items'])) {
    throw new Error('El respaldo anterior no tiene un formato compatible.');
  }
  const legacyItems = value['items'].filter((item): item is Record<string, unknown> =>
    isRecord(item) && item['id'] !== 'light-boots',
  );
  const idByName = new Map<string, string>();
  const englishItems = DEFAULT_LOCALES.find((locale) => locale.locale === 'en')?.entities.items ?? {};
  for (const item of defaultCatalog.items) {
    const englishName = englishItems[item.id]?.name;
    if (englishName) idByName.set(englishName.toLocaleLowerCase(), item.id);
  }
  for (const item of legacyItems) {
    const id = item['id'];
    const name = item['name'];
    if (typeof id === 'string' && typeof name === 'string') idByName.set(name.toLocaleLowerCase(), id);
  }
  const heroes = value['heroes'].map((hero) => {
    if (!isRecord(hero) || typeof hero['id'] !== 'string' || !isRecord(hero['baseStats'])) throw new Error('El héroe heredado no es válido.');
    return { id: hero['id'], icon: hero['icon'] ?? `assets/heroes/${hero['id']}.webp`, baseStats: hero['baseStats'] };
  });
  const items = legacyItems.map((item) => {
    if (typeof item['id'] !== 'string') throw new Error('Hay un objeto heredado sin ID.');
    const level = typeof item['level'] === 'string' ? item['level'].toLocaleLowerCase() : 'basic';
    const tier = (DEFAULT_GAME_RULES.tiers.some((entry) => entry.id === level) ? level : 'advanced') as ItemTier;
    const recipeText = typeof item['recipe'] === 'string' ? item['recipe'] : '';
    const recipe = recipeText ? recipeText.split(' + ').map((name) => idByName.get(name.trim().toLocaleLowerCase()) ?? '') : [];
    if (recipe.some((id) => !id)) throw new Error(`No se pudo migrar la receta de ${item['id']}.`);
    const sourceInfo = {
      source: typeof item['source'] === 'string' ? item['source'] : '',
      wikiImage: typeof item['wikiImage'] === 'string' ? item['wikiImage'] : '',
      wikiSource: typeof item['wikiSource'] === 'string' ? item['wikiSource'] : '',
      note: typeof item['wikiNote'] === 'string' ? item['wikiNote'] : '',
      status: 'migrated',
    };
    return {
      id: item['id'], category: categoryFromLegacy(item['category']), tier,
      cost: item['cost'], icon: typeof item['symbol'] === 'string' ? item['symbol'] : '',
      effects: isRecord(item['effects']) ? item['effects'] : {}, recipe, provenance: sourceInfo,
    };
  });
  return validateCatalog({ schemaVersion: 1, heroes, items, arcanas: [] });
}

function mergeCatalogWithDefaults(savedCatalog: GameCatalog): GameCatalog {
  const heroesById = new Map(savedCatalog.heroes.map((hero) => [hero.id, hero]));
  const itemsById = new Map(savedCatalog.items.map((item) => [item.id, item]));
  const arcanasById = new Map(savedCatalog.arcanas.map((arcana) => [arcana.id, arcana]));
  const profilesById = new Map(savedCatalog.calculationProfiles.map((profile) => [profile.id, profile]));
  const heroes = defaultCatalog.heroes.map((hero) => ({ ...hero, ...heroesById.get(hero.id) }));
  const items = defaultCatalog.items.map((item) => ({ ...item, ...itemsById.get(item.id) }));
  const arcanas = defaultCatalog.arcanas.map((arcana) => ({ ...arcana, ...arcanasById.get(arcana.id) }));
  const calculationProfiles = defaultCatalog.calculationProfiles.map((profile) => ({ ...profile, ...profilesById.get(profile.id) }));
  const savedStatsByKey = new Map(savedCatalog.rules.stats.map((stat) => [stat.key, stat]));
  const stats = defaultCatalog.rules.stats.map((stat) => ({ ...stat, ...savedStatsByKey.get(stat.key) }));
  stats.push(...savedCatalog.rules.stats.filter((stat) => !defaultCatalog.rules.stats.some((entry) => entry.key === stat.key)));
  heroes.push(...savedCatalog.heroes.filter((hero) => !defaultCatalog.heroes.some((entry) => entry.id === hero.id)));
  items.push(...savedCatalog.items.filter((item) => !defaultCatalog.items.some((entry) => entry.id === item.id)));
  arcanas.push(...savedCatalog.arcanas.filter((arcana) => !defaultCatalog.arcanas.some((entry) => entry.id === arcana.id)));
  calculationProfiles.push(...savedCatalog.calculationProfiles.filter((profile) => !defaultCatalog.calculationProfiles.some((entry) => entry.id === profile.id)));
  return {
    schemaVersion: 1,
    metadata: { ...defaultCatalog.metadata, ...savedCatalog.metadata },
    rules: {
      ...defaultCatalog.rules,
      ...savedCatalog.rules,
      metadata: { ...defaultCatalog.rules.metadata, ...savedCatalog.rules.metadata, dataRevision: CURRENT_DATA_REVISION },
      stats,
    },
    heroes,
    items,
    arcanas,
    calculationProfiles,
    activeCalculationProfileId: savedCatalog.activeCalculationProfileId,
  };
}

function hasPreviousShadowRipperStats(item: EquipmentItem): boolean {
  const previousEffects: EquipmentItem['effects'] = {
    attackSpeed: { flat: 35 },
    criticalRate: { flat: 25 },
    movementSpeed: { percent: 0.05 },
  };
  return item.cost === 1950 && Object.keys(item.effects).length === Object.keys(previousEffects).length &&
    Object.entries(previousEffects).every(([stat, effect]) =>
      JSON.stringify(item.effects[stat as HeroStat]) === JSON.stringify(effect),
    );
}

function refreshSavedCatalog(savedCatalog: GameCatalog): GameCatalog {
  if ((savedCatalog.metadata?.dataRevision ?? 1) >= CURRENT_DATA_REVISION) return savedCatalog;

  const refreshed = mergeCatalogWithDefaults(savedCatalog);
  const savedItemsById = new Map(savedCatalog.items.map((item) => [item.id, item]));
  const defaultItemsById = new Map(defaultCatalog.items.map((item) => [item.id, item]));
  refreshed.items = refreshed.items.map((item) => {
    const savedItem = savedItemsById.get(item.id);
    const defaultItem = defaultItemsById.get(item.id);
    const previousIconSource = defaultItem?.provenance?.iconSource;
    if (!savedItem || !defaultItem || !previousIconSource || savedItem.icon !== previousIconSource || !defaultItem.icon.startsWith('assets/')) {
      return item;
    }
    return {
      ...item,
      icon: defaultItem.icon,
      provenance: { ...item.provenance, iconSource: previousIconSource },
    };
  });
  const removedSampleTierIds = new Set(['intermediate', 'enchanted']);
  refreshed.rules = {
    ...refreshed.rules,
    tiers: refreshed.rules.tiers.filter((tier) => !removedSampleTierIds.has(tier.id)),
  };
  refreshed.items = refreshed.items.map((item) => removedSampleTierIds.has(item.tier)
    ? { ...item, tier: 'advanced' }
    : item,
  );
  const previousShadowRipper = savedCatalog.items.find((item) => item.id === 'shadow-ripper');
  const currentShadowRipper = defaultCatalog.items.find((item) => item.id === 'shadow-ripper');
  if (previousShadowRipper && currentShadowRipper && hasPreviousShadowRipperStats(previousShadowRipper)) {
    refreshed.items = refreshed.items.map((item) => item.id === 'shadow-ripper'
      ? {
          ...item,
          cost: currentShadowRipper.cost,
          effects: currentShadowRipper.effects,
          provenance: currentShadowRipper.provenance,
        }
      : item,
    );
  }
  refreshed.metadata = { ...refreshed.metadata, dataRevision: CURRENT_DATA_REVISION };
  return validateCatalog(refreshed);
}

function mergeLocaleWithDefaults(defaultLocale: GameLocale, savedLocale: GameLocale): GameLocale {
  const mergeEntities = (defaults: Record<string, LocalizedEntity>, saved: Record<string, LocalizedEntity>) => {
    const entities = { ...defaults };
    for (const [id, entity] of Object.entries(saved)) {
      entities[id] = { ...defaults[id], ...entity };
    }
    return entities;
  };

  return {
    ...defaultLocale,
    ...savedLocale,
    messages: { ...defaultLocale.messages, ...savedLocale.messages },
    entities: {
      heroes: mergeEntities(defaultLocale.entities.heroes, savedLocale.entities.heroes),
      items: mergeEntities(defaultLocale.entities.items, savedLocale.entities.items),
      arcanas: mergeEntities(defaultLocale.entities.arcanas, savedLocale.entities.arcanas),
    },
  };
}

export function normalizeBuild(value: unknown, catalog: GameCatalog): BuildConfiguration {
  const fallback: BuildConfiguration = {
    name: 'Build de Devara',
    heroId: catalog.heroes[0].id,
    itemIds: [],
    arcanaIds: [],
  };
  if (!isRecord(value)) return fallback;

  const heroId = catalog.heroes.some((hero) => hero.id === value['heroId']) ? (value['heroId'] as string) : fallback.heroId;
  const validItemIds = new Set(catalog.items.map((item) => item.id));
  const itemIds = Array.isArray(value['itemIds'])
    ? [...new Set(value['itemIds'].filter((id): id is string => typeof id === 'string' && validItemIds.has(id)))].slice(0, catalog.rules.buildSlots)
    : fallback.itemIds;
  const arcanasById = new Map(catalog.arcanas.map((arcana) => [arcana.id, arcana]));
  const slotsByCategory = new Map(catalog.rules.arcanaCategories.map((category) => [category.id, category.slots]));
  const selectedByCategory = new Map<string, number>();
  const arcanaIds = Array.isArray(value['arcanaIds'])
    ? value['arcanaIds'].filter((id): id is string => {
        if (typeof id !== 'string') return false;
        const arcana = arcanasById.get(id);
        if (!arcana) return false;
        const selected = selectedByCategory.get(arcana.category) ?? 0;
        if (selected >= (slotsByCategory.get(arcana.category) ?? 0)) return false;
        selectedByCategory.set(arcana.category, selected + 1);
        return true;
      })
    : fallback.arcanaIds;

  return {
    name: typeof value['name'] === 'string' && value['name'].trim() ? value['name'].trim() : fallback.name,
    heroId,
    itemIds,
    arcanaIds,
  };
}

export function calculateStat(
  hero: Hero,
  items: EquipmentItem[],
  stat: HeroStat,
  arcanas: Arcana[] = [],
  profile: CalculationProfile = DEFAULT_CALCULATION_PROFILE,
): number {
  let flatBonus = 0;
  let additivePercentBonus = 0;
  let multiplicativePercentBonus = 1;
  const strategy = profile.stats[stat] ?? DEFAULT_STAT_CALCULATION_RULE;
  for (const source of [...items, ...arcanas]) {
    const effect = source.effects[stat];
    if (effect) {
      flatBonus += effect.flat ?? 0;
      if (strategy.percentAggregation === 'multiplicative') multiplicativePercentBonus *= 1 + (effect.percent ?? 0);
      else additivePercentBonus += effect.percent ?? 0;
    }
  }
  const percentFactor = strategy.percentAggregation === 'multiplicative' ? multiplicativePercentBonus : 1 + additivePercentBonus;
  const percentageBase = strategy.percentBasis === 'base' ? hero.baseStats[stat] : hero.baseStats[stat] + flatBonus;
  let result = strategy.percentBasis === 'base'
    ? percentageBase * percentFactor + flatBonus
    : percentageBase * percentFactor;
  if (strategy.rounding === 'nearest') result = Math.round(result);
  else if (strategy.rounding === 'floor') result = Math.floor(result);
  else if (strategy.rounding === 'ceil') result = Math.ceil(result);
  if (strategy.minimum !== undefined) result = Math.max(strategy.minimum, result);
  if (strategy.maximum !== undefined) result = Math.min(strategy.maximum, result);
  return result;
}

export function calculateItemProgression(
  hero: Hero,
  items: EquipmentItem[],
  stats: StatDefinition[] = HERO_STATS,
  arcanas: Arcana[] = [],
  profile: CalculationProfile = DEFAULT_CALCULATION_PROFILE,
) {
  const accumulatedItems: EquipmentItem[] = [];

  return items.map((item, index) => {
    const changes = stats.filter(({ key }) => item.effects[key]).map((stat) => {
      const before = calculateStat(hero, accumulatedItems, stat.key, arcanas, profile);
      const after = calculateStat(hero, [...accumulatedItems, item], stat.key, arcanas, profile);
      return { ...stat, before, total: after, delta: after - before };
    });
    accumulatedItems.push(item);

    return { position: index + 1, item, changes };
  });
}

@Injectable({ providedIn: 'root' })
export class GameDataStore {
  refreshCatalog(catalog: GameCatalog): GameCatalog {
    return refreshSavedCatalog(catalog);
  }

  loadCatalog(): GameCatalog {
    const stored = this.read(CATALOG_STORAGE_KEY);
    if (stored) {
      try {
        const savedCatalog = validateCatalog(JSON.parse(stored) as unknown);
        const refreshedCatalog = refreshSavedCatalog(savedCatalog);
        if (refreshedCatalog !== savedCatalog) this.saveCatalog(refreshedCatalog);
        return refreshedCatalog;
      } catch {
        // A damaged saved catalog should not prevent the app from starting.
      }
    }
    for (const key of LEGACY_CATALOG_KEYS) {
      const legacy = this.read(key);
      if (!legacy) continue;
      try {
        const legacyCatalog = migrateLegacyCatalog(JSON.parse(legacy) as unknown);
        const migrated = refreshSavedCatalog({
          ...legacyCatalog,
          metadata: { ...legacyCatalog.metadata, dataRevision: 1 },
        });
        this.saveCatalog(migrated);
        return migrated;
      } catch {
        // An incompatible legacy catalog should not prevent the app from starting.
      }
    }
    return structuredClone(validateCatalog(defaultCatalog));
  }

  saveCatalog(catalog: GameCatalog): void {
    this.write(CATALOG_STORAGE_KEY, JSON.stringify(catalog));
  }

  loadLocales(): GameLocale[] {
    const locales = [...DEFAULT_LOCALES];
    const stored = this.read(LOCALES_STORAGE_KEY);
    if (!stored) return structuredClone(locales);
    try {
      const imported = JSON.parse(stored) as unknown;
      if (!Array.isArray(imported)) return structuredClone(locales);
      for (const candidate of imported) {
        try {
          const locale = validateLocale(candidate);
          const existingIndex = locales.findIndex((entry) => entry.locale.toLowerCase() === locale.locale.toLowerCase());
          if (existingIndex >= 0) locales[existingIndex] = mergeLocaleWithDefaults(locales[existingIndex], locale);
          else locales.push(locale);
        } catch {
          // Ignore a malformed locale without losing other saved languages.
        }
      }
    } catch {
      return structuredClone(locales);
    }
    return locales;
  }

  saveLocales(locales: GameLocale[]): void {
    this.write(LOCALES_STORAGE_KEY, JSON.stringify(locales));
  }

  loadBuild(catalog: GameCatalog): BuildConfiguration {
    const stored = this.read(BUILD_STORAGE_KEY);
    if (!stored) return normalizeBuild(undefined, catalog);
    try {
      return normalizeBuild(JSON.parse(stored) as unknown, catalog);
    } catch {
      return normalizeBuild(undefined, catalog);
    }
  }

  saveBuild(build: BuildConfiguration): void {
    this.write(BUILD_STORAGE_KEY, JSON.stringify(build));
  }

  private read(key: string): string | null {
    try {
      return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): void {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
    } catch {
      // The app remains usable when browser storage is unavailable.
    }
  }
}