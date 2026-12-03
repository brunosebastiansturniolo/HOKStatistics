import { Arcana, CalculationProfile, calculateItemProgression, calculateStat, DEFAULT_GAME_RULES, DEFAULT_LOCALES, EquipmentItem, GameDataStore, normalizeBuild, validateCatalog, validateLocale } from './game-data';

describe('game data and stat calculation', () => {
  const catalog = new GameDataStore().loadCatalog();
  const hero = catalog.heroes[0];
  const boots: EquipmentItem = {
    id: 'test-boots',
    category: 'movement',
    tier: 'basic',
    cost: 300,
    icon: 'assets/items/test.svg',
    effects: { movementSpeed: { flat: 30 } },
    recipe: [],
  };
  const feather: EquipmentItem = {
    id: 'test-feather',
    category: 'movement',
    tier: 'basic',
    cost: 300,
    icon: 'assets/items/test.svg',
    effects: { movementSpeed: { percent: 0.05 } },
    recipe: [],
  };

  it('loads the normalized catalog with stable IDs, icon references, and localized entity files', () => {
    const finishedItems = catalog.items.filter((item) => item.tier !== 'basic');
    expect(catalog.items).toHaveLength(114);
    expect(finishedItems).toHaveLength(69);
    expect(catalog.rules.tiers.map((tier) => tier.id)).toEqual(['advanced', 'basic']);
    expect(finishedItems.every((item) => item.tier === 'advanced')).toBe(true);
    expect(finishedItems.every((item) => typeof item.icon === 'string' && Array.isArray(item.recipe))).toBe(true);
    const downloadedIcons = catalog.items.filter((item) => item.provenance?.iconSource);
    expect(downloadedIcons).toHaveLength(98);
    expect(downloadedIcons.every((item) => item.icon.startsWith('assets/items/') && /^https:\/\//.test(item.provenance?.iconSource ?? ''))).toBe(true);
    expect(catalog.items.every((item) => !('name' in item) && !('names' in item))).toBe(true);
    for (const locale of DEFAULT_LOCALES) {
      expect(locale.entities.items['shadow-ripper']?.name).toBeTruthy();
      expect(locale.entities.heroes['devara']?.name).toBe(locale.locale === 'zh-CN' ? '德瓦拉' : 'Devara');
      expect(catalog.items.every((item) => Boolean(locale.entities.items[item.id]?.name))).toBe(true);
      expect(catalog.arcanas.every((arcana) => Boolean(locale.entities.arcanas[arcana.id]?.name))).toBe(true);
    }
    expect(catalog.items.some((item) => item.category === 'roaming')).toBe(true);
    expect(catalog.rules).toEqual(DEFAULT_GAME_RULES);
    expect(catalog.rules.categories.map((category) => category.id)).toContain('roaming');
    expect(catalog.rules.arcanaCategories.map((category) => category.id)).toEqual(['red', 'green', 'blue']);
    expect(catalog.arcanas).toHaveLength(30);
    expect(catalog.arcanas.filter((arcana) => arcana.category === 'red')).toHaveLength(10);
    expect(catalog.arcanas.filter((arcana) => arcana.category === 'blue')).toHaveLength(10);
    expect(catalog.arcanas.filter((arcana) => arcana.category === 'green')).toHaveLength(10);
    expect(catalog.arcanas.every((arcana) => arcana.provenance?.status === 'unverified')).toBe(true);
    expect(catalog.arcanas.find((arcana) => arcana.id === 'mutation')?.effects).toEqual({
      physicalAttack: { flat: 2 },
      physicalPierce: { flat: 3.6 },
    });
    expect(calculateStat(hero, [], 'physicalPierce', [catalog.arcanas.find((arcana) => arcana.id === 'mutation')!])).toBe(3.6);
    expect(catalog.items.find((item) => item.id === 'shadow-ripper')?.icon).toBe('assets/items/shadow-ripper.png');
    expect(DEFAULT_LOCALES.find((locale) => locale.locale === 'en')?.entities.items['runic-blade']?.passives?.[0]).toContain('60% of Physical Attack');
  });

  it('uses configurable stats, categories, tiers and build slots while keeping one generic calculation', () => {
    const rules = structuredClone(catalog.rules);
    rules.buildSlots = 4;
    rules.stats.push({ key: 'shield', label: 'Shield', shortLabel: 'Shield', unit: '' });
    rules.categories.push({ id: 'custom-category', label: 'Custom', order: 20 });
    rules.tiers.push({ id: 'custom-tier', label: 'Custom tier', order: 20, allowsRecipe: true, recipeComponent: true });
    const heroWithShield = {
      ...hero,
      baseStats: { ...hero.baseStats, shield: 100 },
    };
    const customItem: EquipmentItem = {
      id: 'configurable-test-item',
      category: 'custom-category',
      tier: 'custom-tier',
      cost: 50,
      icon: '',
      effects: { shield: { flat: 50 } },
      recipe: [],
    };
    const configurableCatalog = validateCatalog({
      ...catalog,
      rules,
      heroes: [heroWithShield],
      items: [...catalog.items, customItem],
    });

    expect(configurableCatalog.rules.categories.some((category) => category.id === 'custom-category')).toBe(true);
    expect(configurableCatalog.rules.tiers.some((tier) => tier.id === 'custom-tier')).toBe(true);
    expect(configurableCatalog.rules.tiers.find((tier) => tier.id === 'custom-tier')).toMatchObject({ allowsRecipe: true, recipeComponent: true });
    expect(calculateStat(configurableCatalog.heroes[0], [customItem], 'shield')).toBe(150);
    expect(calculateItemProgression(configurableCatalog.heroes[0], [customItem], rules.stats)[0].changes[0].key).toBe('shield');
    expect(normalizeBuild({ heroId: hero.id, itemIds: catalog.items.slice(0, 6).map((item) => item.id) }, configurableCatalog).itemIds)
      .toHaveLength(4);
  });

  it('stores recipes as component IDs and leaves unverified stats out of calculations', () => {
    const basicItems = catalog.items.filter((item) => item.tier === 'basic');
    const doomsday = catalog.items.find((item) => item.id === 'doomsday')!;
    const ironbrand = catalog.items.find((item) => item.id === 'ironbrand')!;

    expect(basicItems).toHaveLength(45);
    expect(doomsday.recipe).toEqual(['ironbrand', 'bloodsoul']);
    expect(ironbrand.provenance?.source).toContain('hokstats.gg');
    expect(ironbrand.provenance?.note).toContain('pendientes de verificar');
    expect(calculateStat(hero, [ironbrand], 'physicalAttack')).toBe(hero.baseStats['physicalAttack']);
  });

  it('uses the screenshot-updated Shadow Ripper stats and records a data revision', () => {
    const shadowRipper = catalog.items.find((item) => item.id === 'shadow-ripper')!;

    expect(shadowRipper.cost).toBe(2040);
    expect(shadowRipper.effects).toEqual({
      physicalAttack: { flat: 45 },
      attackSpeed: { flat: 35 },
      criticalRate: { flat: 20 },
      movementSpeed: { percent: 0.075 },
    });
    expect(catalog.metadata?.dataRevision).toBe(9);
    expect(DEFAULT_LOCALES.find((locale) => locale.locale === 'es')?.entities.items['shadow-ripper']?.passives?.[0])
      .toContain('Golpe de Tormenta');
  });

  it('refreshes unchanged sample stats in an older saved catalog and preserves customized values', () => {
    const savedCatalog = structuredClone(catalog);
    savedCatalog.metadata = { ...savedCatalog.metadata, dataRevision: 8 };
    savedCatalog.arcanas = [];
    savedCatalog.rules.stats = savedCatalog.rules.stats.filter((stat) =>
      !['physicalPierce', 'magicPierce', 'criticalDamage'].includes(stat.key),
    );
    const shadowRipper = savedCatalog.items.find((item) => item.id === 'shadow-ripper')!;
    shadowRipper.cost = 1950;
    shadowRipper.effects = {
      attackSpeed: { flat: 35 },
      criticalRate: { flat: 25 },
      movementSpeed: { percent: 0.05 },
    };
    savedCatalog.items.find((item) => item.id === 'dagger')!.cost = 333;
    savedCatalog.items.find((item) => item.id === 'doomsday')!.icon = 'https://hokstats.gg/items/1126.png';
    savedCatalog.items.find((item) => item.id === 'dagger')!.icon = 'assets/items/custom-dagger.webp';
    localStorage.setItem('honor-of-kings.catalog.v3', JSON.stringify(savedCatalog));
    const savedLocales = structuredClone(new GameDataStore().loadLocales());
    const spanish = savedLocales.find((locale) => locale.locale === 'es')!;
    spanish.entities.arcanas = {};
    localStorage.setItem('honor-of-kings.languages.v1', JSON.stringify(savedLocales));

    const store = new GameDataStore();
    const refreshedCatalog = store.loadCatalog();
    const refreshedSpanish = store.loadLocales().find((locale) => locale.locale === 'es')!;

    expect(refreshedCatalog.items.find((item) => item.id === 'shadow-ripper')?.cost).toBe(2040);
    expect(refreshedCatalog.items.find((item) => item.id === 'shadow-ripper')?.effects['physicalAttack']?.flat).toBe(45);
    expect(refreshedCatalog.items.find((item) => item.id === 'dagger')?.cost).toBe(333);
    expect(refreshedCatalog.items.find((item) => item.id === 'doomsday')?.icon).toBe('assets/items/doomsday.png');
    expect(refreshedCatalog.items.find((item) => item.id === 'dagger')?.icon).toBe('assets/items/custom-dagger.webp');
    expect(refreshedCatalog.metadata?.dataRevision).toBe(9);
    expect(refreshedCatalog.arcanas).toHaveLength(30);
    expect(refreshedCatalog.rules.stats.map((stat) => stat.key)).toEqual(expect.arrayContaining(['physicalPierce', 'magicPierce', 'criticalDamage']));
    expect(refreshedSpanish.entities.arcanas['eagle-eye']?.name).toBe('Ojo de águila');
    localStorage.removeItem('honor-of-kings.catalog.v3');
    localStorage.removeItem('honor-of-kings.languages.v1');
  });

  it('migrates the removed sample sections and preserves their items in the advanced section', () => {
    const savedCatalog = structuredClone(catalog);
    savedCatalog.metadata = { ...savedCatalog.metadata, dataRevision: 4 };
    savedCatalog.rules.tiers.push(
      { id: 'intermediate', label: 'Intermediate', order: 3, allowsRecipe: true, recipeComponent: true },
      { id: 'enchanted', label: 'Enchanted', order: 4, allowsRecipe: true, recipeComponent: false },
    );
    savedCatalog.items.find((item) => item.id === 'destiny')!.tier = 'intermediate';
    savedCatalog.items.find((item) => item.id === 'stormchaser-redemption')!.tier = 'enchanted';
    localStorage.setItem('honor-of-kings.catalog.v3', JSON.stringify(savedCatalog));

    const migratedCatalog = new GameDataStore().loadCatalog();

    expect(migratedCatalog.rules.tiers.map((tier) => tier.id)).toEqual(['advanced', 'basic']);
    expect(migratedCatalog.items.find((item) => item.id === 'destiny')?.tier).toBe('advanced');
    expect(migratedCatalog.items.find((item) => item.id === 'stormchaser-redemption')?.tier).toBe('advanced');
    expect(migratedCatalog.metadata?.dataRevision).toBe(9);
    localStorage.removeItem('honor-of-kings.catalog.v3');
  });

  it('includes screenshot-confirmed sample names, basic items, and prices as provisional data', () => {
    const itemById = new Map(catalog.items.map((item) => [item.id, item]));
    const capturedPrices: Record<string, number> = {
      daybreaker: 2570,
      destiny: 2060,
      starbreaker: 2080,
      'deepfrost-siege': 2040,
      doomsday: 2060,
      'pure-sky': 2140,
      sunpool: 3320,
      'sky-dome': 3280,
      'dreamforged-skypiercer': 2040,
      'savant-s-wrath': 2140,
      'mask-of-agony': 2080,
      'void-staff': 2040,
      'insatiable-tome': 2060,
      'holy-grail': 2020,
      'staves-of-sorcery': 2080,
      'ardent-dominator': 2040,
      'breakthrough-robe': 2120,
      'venomous-staff': 2040,
      dawnlight: 2040,
      'ominous-premonition': 2020,
      'succubus-cloak': 2020,
      guardian: 850,
      'crimson-shadow': 850,
      'stormchaser-redemption': 2080,
      'stormchaser-starspring': 2080,
      'stormchaser-howl': 2080,
      'stormchaser-radiance': 2080,
    };

    for (const [id, cost] of Object.entries(capturedPrices)) {
      expect(itemById.get(id)?.cost, id).toBe(cost);
    }
    expect(itemById.get('enchantment-feather')?.effects['movementSpeed']?.percent).toBe(0.05);
    expect(itemById.get('enchantment-feather')?.cost).toBe(300);
    expect(itemById.get('iron-sword')?.cost).toBe(275);
    expect(itemById.get('iron-sword')?.effects).toEqual({});
  });

  it('models percent max-health modifiers separately from flat health bonuses', () => {
    const blazingCape = catalog.items.find((item) => item.id === 'blazing-cape')!;

    expect(blazingCape.effects['maxHealth']?.percent).toBe(0.011);
    expect(calculateStat(hero, [blazingCape], 'maxHealth')).toBeCloseTo(3437.4);
  });

  it('calculates a percentage from the hero base plus flat equipment bonuses', () => {
    expect(calculateStat(hero, [boots, feather], 'movementSpeed')).toBe(420);
  });

  it('calculates arcana effects with the same generic formula and enforces configurable color slots', () => {
    const arcana: Arcana = {
      id: 'test-red-arcana',
      category: 'red',
      icon: '',
      effects: { movementSpeed: { flat: 10, percent: 0.05 } },
    };
    const rules = {
      ...catalog.rules,
      arcanaCategories: catalog.rules.arcanaCategories.map((category) => category.id === 'red' ? { ...category, slots: 2 } : category),
    };
    const arcanaCatalog = validateCatalog({ ...catalog, rules, arcanas: [arcana] });
    const build = normalizeBuild({
      heroId: hero.id,
      itemIds: [],
      arcanaIds: [arcana.id, arcana.id, arcana.id, 'missing-arcana'],
    }, arcanaCatalog);

    expect(build.arcanaIds).toEqual([arcana.id, arcana.id]);
    expect(calculateStat(hero, [boots], 'movementSpeed', [arcana])).toBe(430.5);
    expect(calculateItemProgression(hero, [boots], catalog.rules.stats, [arcana])[0].changes[0].delta).toBeCloseTo(31.5);
  });

  it('switches named calculation profiles for percent bases and stacking strategies', () => {
    const baseOnly: CalculationProfile = {
      id: 'base-only',
      label: 'Base-only experiment',
      stats: { movementSpeed: { percentBasis: 'base', percentAggregation: 'additive', rounding: 'none' } },
    };
    const multiplicative: CalculationProfile = {
      id: 'multiplicative',
      label: 'Multiplicative experiment',
      stats: { movementSpeed: { percentBasis: 'base-plus-flat', percentAggregation: 'multiplicative', rounding: 'none' } },
    };
    const profileCatalog = validateCatalog({
      ...catalog,
      calculationProfiles: [...catalog.calculationProfiles, baseOnly, multiplicative],
      activeCalculationProfileId: baseOnly.id,
    });
    const selectedBaseOnly = profileCatalog.calculationProfiles.find((profile) => profile.id === profileCatalog.activeCalculationProfileId)!;
    const selectedMultiplicative = profileCatalog.calculationProfiles.find((profile) => profile.id === multiplicative.id)!;

    expect(calculateStat(hero, [boots, feather], 'movementSpeed', [], selectedBaseOnly)).toBe(418.5);
    expect(calculateStat(hero, [boots, feather, feather], 'movementSpeed', [], selectedMultiplicative)).toBe(441);
  });

  it('recalculates the contribution when the editable base stat changes', () => {
    const updatedHero = { ...hero, baseStats: { ...hero.baseStats, movementSpeed: 400 } };

    expect(calculateStat(updatedHero, [boots, feather], 'movementSpeed')).toBe(451.5);
  });

  it('calculates each item contribution according to its position in the build', () => {
    const bootsFirst = calculateItemProgression(hero, [boots, feather]);
    const featherFirst = calculateItemProgression(hero, [feather, boots]);

    expect(bootsFirst.map((step) => step.changes[0].delta)).toEqual([30, 20]);
    expect(featherFirst.map((step) => step.changes[0].delta)).toEqual([18.5, 31.5]);
    expect(bootsFirst[1].changes[0].total).toBe(featherFirst[1].changes[0].total);
  });

  it('rejects imported catalogs with incomplete hero attributes', () => {
    const invalidCatalog = {
      ...catalog,
      heroes: [{ ...catalog.heroes[0], baseStats: { movementSpeed: -1 } }],
    };

    expect(() => validateCatalog(invalidCatalog)).toThrow('atributos base');
  });

  it('drops unknown items from imported build data', () => {
    const build = normalizeBuild({ name: 'Mi build', heroId: hero.id, itemIds: ['axe-of-torment', 'missing-item'] }, catalog);

    expect(build).toEqual({ name: 'Mi build', heroId: hero.id, itemIds: ['axe-of-torment'], arcanaIds: [] });
  });

  it('migrates a version 1 local catalog into the separated schema and preserves hero edits', () => {
    const legacyItem = {
      id: 'light-boots',
      name: 'Botas antiguas',
      category: 'Movimiento',
      level: 'Basic',
      cost: 300,
      symbol: 'test.svg',
      effects: { movementSpeed: { flat: 30 } },
      passives: [],
      recipe: null,
    };
    const customItem = { ...legacyItem, id: 'custom-item', name: 'Custom Item' };
    localStorage.setItem('honor-of-kings.catalog.v1', JSON.stringify({
      version: 1,
      heroes: [{ id: hero.id, name: 'Devara', role: 'Fighter', baseStats: { ...hero.baseStats, movementSpeed: 400 } }],
      items: [legacyItem, customItem],
    }));

    const migratedCatalog = new GameDataStore().loadCatalog();

    expect(migratedCatalog.schemaVersion).toBe(1);
    expect(migratedCatalog.heroes[0].baseStats['movementSpeed']).toBe(400);
    expect(migratedCatalog.heroes[0].baseStats['cooldownReduction']).toBe(0);
    expect(migratedCatalog.items).toHaveLength(115);
    expect(migratedCatalog.items.some((item) => item.id === 'light-boots')).toBe(false);
    expect(migratedCatalog.items.some((item) => item.id === 'custom-item')).toBe(true);
    expect(JSON.parse(localStorage.getItem('honor-of-kings.catalog.v3') ?? '{}').schemaVersion).toBe(1);
  });

  it('rejects recipes that point to an item ID that does not exist', () => {
    const invalidCatalog = {
      ...catalog,
      items: catalog.items.map((item) => item.id === 'doomsday' ? { ...item, recipe: ['unknown-component'] } : item),
    };

    expect(() => validateCatalog(invalidCatalog)).toThrow('ID inexistente');
  });

  it('rejects cyclic recipe graphs across item groups', () => {
    const cyclicCatalog = structuredClone(catalog);
    cyclicCatalog.items.find((item) => item.id === 'twinblades-of-destruction')!.recipe = ['shadow-ripper'];

    expect(() => validateCatalog(cyclicCatalog)).toThrow('forma un ciclo');
  });

  it('validates independently importable locale documents', () => {
    const locale = DEFAULT_LOCALES[0];
    expect(validateLocale(locale)).toEqual(locale);
    const { arcanas: _arcanas, ...oldEntities } = locale.entities;
    expect(validateLocale({ ...locale, entities: oldEntities }).entities.arcanas).toEqual({});
    expect(() => validateLocale({ ...locale, locale: '' })).toThrow('archivo de idioma');
  });
});